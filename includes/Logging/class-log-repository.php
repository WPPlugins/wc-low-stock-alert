<?php
/**
 * The ONLY class allowed to name the alert log table.
 *
 * WHY A CUSTOM TABLE EXISTS AT ALL
 * --------------------------------
 * Every other entity in this plugin is stored WordPress-natively — settings in
 * options, rules in a custom post type, per-product thresholds in WooCommerce's
 * own `_low_stock_amount`, cooldowns in transients. The notification log is the
 * single exception, because native storage fails it on five counts:
 *
 *  1. Write volume. A busy store logs thousands of notifications a month. As a
 *     CPT each row is 1 wp_posts row plus ~12 wp_postmeta rows — 10k logs is
 *     ~120k meta rows, which slows every meta query on the whole site.
 *  2. Query shape. The Logs screen filters by date range + status + channel +
 *     rule + free text, sorted and paginated. On post meta that is a multi-join
 *     meta_query that cannot be indexed usefully; here it is one WHERE over
 *     composite indexes.
 *  3. Aggregation. The dashboard needs GROUP BY DATE(created_at), alert_type.
 *     Over postmeta that is a self-join per series.
 *  4. Retention. Pruning is DELETE ... LIMIT 1000. With posts it is
 *     wp_delete_post() per row, firing hooks and invalidating caches.
 *  5. Snapshot semantics. A row must keep the product name, SKU, threshold and
 *     rule name as they were at send time — columnar immutable data, not a
 *     live relation.
 *
 * wp_comments with a custom comment_type was considered and rejected: it
 * distorts wp_count_comments(), moderation queries and the comments REST route,
 * the column set does not fit, and it is already one of the hottest tables on a
 * WooCommerce site.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Logging;

use LSAW\Support\Cache;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Log_Repository {

	const TABLE_SUFFIX = 'lsaw_alert_logs';

	/**
	 * Fully-qualified table name.
	 *
	 * Table identifiers cannot be bound by $wpdb->prepare() — %s would quote
	 * the name as a string literal and the statement would be invalid. The
	 * prefix comes from $wpdb and the suffix is a class constant, so nothing
	 * user-supplied ever reaches the interpolation.
	 *
	 * @return string
	 */
	public function table(): string {
		global $wpdb;

		return $wpdb->prefix . self::TABLE_SUFFIX;
	}

	/**
	 * @param Log_Entry $entry Row to write.
	 * @return int Inserted id, or 0 on failure.
	 */
	public function insert( Log_Entry $entry ): int {
		global $wpdb;

		$data = $entry->to_array();
		unset( $data['id'] );

		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Custom plugin table; no core API covers it.
		$ok = $wpdb->insert(
			$this->table(),
			$data,
			array( '%s', '%d', '%s', '%s', '%d', '%d', '%d', '%s', '%s', '%s', '%s', '%s', '%s', '%s', '%s' )
		);

		if ( ! $ok ) {
			return 0;
		}

		Cache::bump( 'stats' );

		$id = (int) $wpdb->insert_id;

		/**
		 * Fires after a notification attempt has been recorded.
		 *
		 * @param Log_Entry $entry
		 * @param int       $id
		 */
		do_action( 'lsaw_alert_logged', $entry, $id );

		return $id;
	}

	/**
	 * Build the shared WHERE clause for query() and count().
	 *
	 * @param array $filters Filter set.
	 * @return array{0:string,1:array} SQL fragment and its bind values.
	 */
	private function where( array $filters ): array {
		$clauses = array( '1=1' );
		$values  = array();

		if ( ! empty( $filters['status'] ) ) {
			$clauses[] = 'status = %s';
			$values[]  = $filters['status'];
		}

		if ( ! empty( $filters['channel'] ) ) {
			$clauses[] = 'channel = %s';
			$values[]  = $filters['channel'];
		}

		if ( ! empty( $filters['alert_type'] ) ) {
			$clauses[] = 'alert_type = %s';
			$values[]  = $filters['alert_type'];
		}

		if ( ! empty( $filters['rule_id'] ) ) {
			$clauses[] = 'rule_id = %d';
			$values[]  = (int) $filters['rule_id'];
		}

		if ( ! empty( $filters['product_id'] ) ) {
			$clauses[] = 'product_id = %d';
			$values[]  = (int) $filters['product_id'];
		}

		if ( ! empty( $filters['from'] ) ) {
			$clauses[] = 'created_at >= %s';
			$values[]  = $filters['from'];
		}

		if ( ! empty( $filters['to'] ) ) {
			$clauses[] = 'created_at <= %s';
			$values[]  = $filters['to'];
		}

		if ( ! empty( $filters['q'] ) ) {
			global $wpdb;
			$like      = '%' . $wpdb->esc_like( (string) $filters['q'] ) . '%';
			$clauses[] = '( product_name LIKE %s OR sku LIKE %s OR rule_name LIKE %s OR recipient LIKE %s )';
			array_push( $values, $like, $like, $like, $like );
		}

		return array( implode( ' AND ', $clauses ), $values );
	}

	/**
	 * Paginated, filtered rows — newest first.
	 *
	 * Filtering happens here, in SQL, never in the browser. A store with 40,000
	 * log rows has to behave exactly like one with 12.
	 *
	 * @param array $filters q, status, channel, alert_type, rule_id, from, to, page, per_page.
	 * @return Log_Entry[]
	 */
	public function query( array $filters = array() ): array {
		global $wpdb;

		$per_page = max( 1, min( 100, (int) ( $filters['per_page'] ?? 20 ) ) );
		$page     = max( 1, (int) ( $filters['page'] ?? 1 ) );
		$offset   = ( $page - 1 ) * $per_page;

		list( $where, $values ) = $this->where( $filters );

		$sql = "SELECT * FROM {$this->table()} WHERE {$where} ORDER BY created_at DESC, id DESC LIMIT %d OFFSET %d";
		array_push( $values, $per_page, $offset );

		// phpcs:ignore WordPress.DB.PreparedSQL.NotPrepared, WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- $where is built from literals above; every value is bound.
		$rows = $wpdb->get_results( $wpdb->prepare( $sql, $values ), ARRAY_A );

		return array_map(
			static function ( $row ) {
				return new Log_Entry( $row );
			},
			(array) $rows
		);
	}

	/**
	 * @param array $filters Same filter set as query().
	 * @return int
	 */
	public function count( array $filters = array() ): int {
		global $wpdb;

		list( $where, $values ) = $this->where( $filters );

		$sql = "SELECT COUNT(*) FROM {$this->table()} WHERE {$where}";

		// phpcs:ignore WordPress.DB.PreparedSQL.NotPrepared, WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- As above.
		return (int) $wpdb->get_var( $values ? $wpdb->prepare( $sql, $values ) : $sql );
	}

	/**
	 * @param int $id Row id.
	 * @return Log_Entry|null
	 */
	public function find( int $id ): ?Log_Entry {
		global $wpdb;

		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Custom plugin table.
		$row = $wpdb->get_row(
			// phpcs:disable WordPress.DB.PreparedSQL.InterpolatedNotPrepared -- Table name and SQL fragments are built here, never from input.
			$wpdb->prepare( "SELECT * FROM {$this->table()} WHERE id = %d", $id ),
			ARRAY_A
		);
			// phpcs:enable WordPress.DB.PreparedSQL.InterpolatedNotPrepared

		return $row ? new Log_Entry( $row ) : null;
	}

	/**
	 * Aggregations for the dashboard: one GROUP BY per range, cached.
	 *
	 * Deliberately NOT stored in a rollup table — the query is cheap over the
	 * composite index and a rollup is a second source of truth to keep correct.
	 *
	 * @param int $days Range in days (7, 30 or 90).
	 * @return array{series:array,totals:array,top_products:array}
	 */
	public function stats( int $days ): array {
		global $wpdb;

		$cached = Cache::get( 'stats', (string) $days );
		if ( false !== $cached ) {
			return $cached;
		}

		$since = gmdate( 'Y-m-d H:i:s', strtotime( '-' . $days . ' days', ( time() + (int) ( (float) get_option( 'gmt_offset' ) * HOUR_IN_SECONDS ) ) ) );

		/*
		 * One alert is one product crossing, however many channels and people
		 * it was sent to, so alerts are counted by product, type and minute
		 * rather than by row. Test sends (`manual`) are not alerts at all.
		 */
		$alerts = "COUNT(DISTINCT product_id, alert_type, DATE_FORMAT(created_at, '%%Y-%%m-%%d %%H:%%i'))";

		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Custom plugin table.
		$rows = $wpdb->get_results(
			// phpcs:disable WordPress.DB.PreparedSQL.InterpolatedNotPrepared -- Table name and SQL fragments are built here, never from input.
			$wpdb->prepare(
				"SELECT DATE(created_at) AS d, alert_type, {$alerts} AS c
                 FROM {$this->table()}
                 WHERE created_at >= %s AND trigger_source <> 'manual'
                 GROUP BY d, alert_type",
				$since
			),
			ARRAY_A
		);
			// phpcs:enable WordPress.DB.PreparedSQL.InterpolatedNotPrepared

		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Custom plugin table.
		$totals = $wpdb->get_results(
			// phpcs:disable WordPress.DB.PreparedSQL.InterpolatedNotPrepared -- Table name and SQL fragments are built here, never from input.
			$wpdb->prepare(
				"SELECT status, COUNT(*) AS c FROM {$this->table()} WHERE created_at >= %s AND trigger_source <> 'manual' GROUP BY status",
				$since
			),
			ARRAY_A
		);
			// phpcs:enable WordPress.DB.PreparedSQL.InterpolatedNotPrepared

		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Custom plugin table.
		$top = $wpdb->get_results(
			// phpcs:disable WordPress.DB.PreparedSQL.InterpolatedNotPrepared -- Table name and SQL fragments are built here, never from input.
			$wpdb->prepare(
				"SELECT product_id, product_name, {$alerts} AS c
                 FROM {$this->table()}
                 WHERE created_at >= %s AND product_name <> '' AND trigger_source <> 'manual'
                 GROUP BY product_id, product_name
                 ORDER BY c DESC
                 LIMIT 5",
				$since
			),
			ARRAY_A
		);
			// phpcs:enable WordPress.DB.PreparedSQL.InterpolatedNotPrepared

		$result = array(
			'rows'         => (array) $rows,
			'totals'       => (array) $totals,
			'top_products' => array_map(
				static function ( $row ) {
					return array(
						'product_id' => (int) $row['product_id'],
						'name'       => (string) $row['product_name'],
						'count'      => (int) $row['c'],
					);
				},
				(array) $top
			),
		);

		Cache::set( 'stats', (string) $days, $result, 15 * MINUTE_IN_SECONDS );

		return $result;
	}

	/**
	 * Deliveries per day, and the totals of the equally long window before the
	 * current one, for the dashboard's sparklines and trend figures.
	 *
	 * @param int $days Range in days.
	 * @return array{sent_by_day:array<string,int>,previous:array{alerts:int,sent:int}}
	 */
	public function trend( int $days ): array {
		global $wpdb;

		$cached = Cache::get( 'stats', 'trend_' . $days );
		if ( false !== $cached ) {
			return $cached;
		}

		$now   = time() + (int) ( (float) get_option( 'gmt_offset' ) * HOUR_IN_SECONDS );
		$since = gmdate( 'Y-m-d H:i:s', strtotime( '-' . $days . ' days', $now ) );
		$prior = gmdate( 'Y-m-d H:i:s', strtotime( '-' . ( 2 * $days ) . ' days', $now ) );

		// phpcs:disable WordPress.DB.PreparedSQL.InterpolatedNotPrepared, WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Custom plugin table; the name is built here, never from input.
		$daily = $wpdb->get_results(
			$wpdb->prepare(
				"SELECT DATE(created_at) AS d, COUNT(*) AS c FROM {$this->table()}
				 WHERE created_at >= %s AND status = 'sent' AND trigger_source <> 'manual'
				 GROUP BY d",
				$since
			),
			ARRAY_A
		);

		$previous = $wpdb->get_row(
			$wpdb->prepare(
				"SELECT COUNT(DISTINCT product_id, alert_type, DATE_FORMAT(created_at, '%%Y-%%m-%%d %%H:%%i')) AS alerts,
				        SUM(status = 'sent') AS sent
				 FROM {$this->table()}
				 WHERE created_at >= %s AND created_at < %s AND trigger_source <> 'manual'",
				$prior,
				$since
			),
			ARRAY_A
		);
		// phpcs:enable

		$result = array(
			'sent_by_day' => array_map( 'intval', wp_list_pluck( (array) $daily, 'c', 'd' ) ),
			'previous'    => array(
				'alerts' => (int) ( $previous['alerts'] ?? 0 ),
				'sent'   => (int) ( $previous['sent'] ?? 0 ),
			),
		);

		Cache::set( 'stats', 'trend_' . $days, $result, 15 * MINUTE_IN_SECONDS );

		return $result;
	}

	/**
	 * Delete rows older than $days, in one bounded batch.
	 *
	 * @param int $days  Retention window.
	 * @param int $limit Maximum rows per call.
	 * @return int Rows deleted.
	 */
	public function prune( int $days, int $limit = 1000 ): int {
		global $wpdb;

		if ( $days < 1 ) {
			return 0;
		}

		$cutoff = gmdate( 'Y-m-d H:i:s', strtotime( '-' . $days . ' days', ( time() + (int) ( (float) get_option( 'gmt_offset' ) * HOUR_IN_SECONDS ) ) ) );

		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Custom plugin table.
		$deleted = (int) $wpdb->query(
			// phpcs:disable WordPress.DB.PreparedSQL.InterpolatedNotPrepared -- Table name and SQL fragments are built here, never from input.
			$wpdb->prepare(
				"DELETE FROM {$this->table()} WHERE created_at < %s LIMIT %d",
				$cutoff,
				$limit
			)
		);
			// phpcs:enable WordPress.DB.PreparedSQL.InterpolatedNotPrepared

		if ( $deleted > 0 ) {
			Cache::bump( 'stats' );
		}

		return $deleted;
	}
}
