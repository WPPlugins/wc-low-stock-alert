<?php
/**
 * /stats — dashboard cards, chart series and top products.
 *
 * Everything here is DERIVED. There is no rollup table: the aggregation is one
 * GROUP BY over a composite index, cached for fifteen minutes and invalidated
 * on write. Add a rollup only if a real install proves the query is slow, and
 * record that evidence when you do.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Rest;

use LSAW\Logging\Log_Repository;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Stats_Controller extends Rest_Controller {

	/** @var Log_Repository */
	private $logs;

	public function __construct( Log_Repository $logs ) {
		parent::__construct();
		$this->logs = $logs;
	}

	public function register_routes() {
		register_rest_route(
			$this->namespace,
			'/stats',
			array(
				array(
					'methods'             => \WP_REST_Server::READABLE,
					'callback'            => array( $this, 'index' ),
					'permission_callback' => array( $this, 'permission_check' ),
					'args'                => array(
						'range' => array(
							'type'    => 'integer',
							'default' => 7,
							'enum'    => array( 7, 30, 90 ),
						),
					),
				),
			)
		);
	}

	/**
	 * @param \WP_REST_Request $request Incoming request.
	 * @return \WP_REST_Response
	 */
	public function index( $request ) {
		$range = (int) $request->get_param( 'range' );
		$stats = $this->logs->stats( $range );

		$totals = array(
			'sent'    => 0,
			'failed'  => 0,
			'pending' => 0,
		);
		foreach ( $stats['totals'] as $row ) {
			$totals[ $row['status'] ] = (int) $row['c'];
		}

		$series = $this->bucket( $stats['rows'], $range );
		$counts = $this->live_stock_counts();

		$alerts = 0;
		foreach ( $series as $bucket ) {
			$alerts += $bucket['low'] + $bucket['out'] + $bucket['back'];
		}

		return rest_ensure_response(
			array(
				'range'        => $range,
				'cards'        => array(
					'low_stock'    => $counts['low_stock'],
					'out_of_stock' => $counts['out_of_stock'],
					'alerts'       => $alerts,
					'sent'         => $totals['sent'],
					'failed'       => $totals['failed'],
					'pending'      => $totals['pending'],
				),
				'series'       => $series,
				'top_products' => $stats['top_products'],
			)
		);
	}

	/**
	 * Bucket daily counts into what each range's chart draws: 7 days is daily,
	 * 30 days is 5-day blocks, 90 days is half-month blocks.
	 *
	 * @param array $rows  Daily GROUP BY output.
	 * @param int   $range Range in days.
	 * @return array<int,array{label:string,low:int,out:int,back:int}>
	 */
	private function bucket( array $rows, int $range ): array {
		$by_day = array();

		foreach ( $rows as $row ) {
			$day = (string) $row['d'];

			if ( ! isset( $by_day[ $day ] ) ) {
				$by_day[ $day ] = array(
					'low'  => 0,
					'out'  => 0,
					'back' => 0,
				);
			}

			$key = $this->series_key( (string) $row['alert_type'] );

			if ( $key ) {
				$by_day[ $day ][ $key ] += (int) $row['c'];
			}
		}

		$size    = 7 === $range ? 1 : ( 30 === $range ? 5 : 15 );
		$buckets = array();
		$now     = ( time() + (int) ( (float) get_option( 'gmt_offset' ) * HOUR_IN_SECONDS ) );

		for ( $offset = $range - 1; $offset >= 0; $offset -= $size ) {
			$start  = strtotime( '-' . $offset . ' days', $now );
			$totals = array(
				'low'  => 0,
				'out'  => 0,
				'back' => 0,
			);

			for ( $i = 0; $i < $size; $i++ ) {
				$day = gmdate( 'Y-m-d', strtotime( '+' . $i . ' days', $start ) );

				if ( isset( $by_day[ $day ] ) ) {
					$totals['low']  += $by_day[ $day ]['low'];
					$totals['out']  += $by_day[ $day ]['out'];
					$totals['back'] += $by_day[ $day ]['back'];
				}
			}

			$buckets[] = array_merge(
				array( 'label' => 1 === $size ? gmdate( 'D', $start ) : gmdate( 'M j', $start ) ),
				$totals
			);
		}

		return $buckets;
	}

	/**
	 * @param string $alert_type Stored alert type.
	 * @return string|null Chart series key.
	 */
	private function series_key( string $alert_type ): ?string {
		switch ( $alert_type ) {
			case 'low_stock':
				return 'low';
			case 'out_of_stock':
				return 'out';
			case 'back_in_stock':
				return 'back';
			case 'on_backorder':
				return 'out';
		}

		return null;
	}

	/**
	 * The two stock cards describe the store's CURRENT state, so they are live
	 * counts rather than log aggregates — a store that fixed its stock this
	 * morning should not still read as having 18 low products.
	 *
	 * @return array{low_stock:int,out_of_stock:int}
	 */
	private function live_stock_counts(): array {
		if ( ! function_exists( 'wc_get_products' ) ) {
			return array(
				'low_stock'    => 0,
				'out_of_stock' => 0,
			);
		}

		$types = \LSAW\Support\Product_Query::stock_types();

		/*
		 * Both cards are filtered to stock-managed products on purpose. Stock_Watcher
		 * refuses to evaluate anything that is not managing stock, so a product
		 * outside that set can never produce an alert — counting it here made the
		 * dashboard claim stock problems the rest of the plugin was blind to.
		 *
		 * `type` matters just as much: without it wc_get_products() returns no
		 * variations at all, which is what made the low-stock card read 0 on a
		 * store whose stock is managed per variation.
		 */
		$out = wc_get_products(
			array(
				'limit'        => -1,
				'return'       => 'ids',
				'status'       => 'publish',
				'type'         => $types,
				'manage_stock' => true,
				'stock_status' => 'outofstock',
			)
		);

		$managed = wc_get_products(
			array(
				'limit'        => -1,
				'return'       => 'ids',
				'status'       => 'publish',
				'type'         => $types,
				'manage_stock' => true,
				'stock_status' => 'instock',
			)
		);

		$threshold = \LSAW\Support\Options::global_threshold();
		$low       = 0;

		foreach ( (array) $managed as $id ) {
			$product = wc_get_product( $id );

			if ( ! $product ) {
				continue;
			}

			$stock     = $product->get_stock_quantity();
			$override  = $product->get_low_stock_amount();
			$effective = ( '' === $override || null === $override ) ? $threshold : (int) $override;

			if ( null !== $stock && $stock > 0 && $stock <= $effective ) {
				++$low;
			}
		}

		return array(
			'low_stock'    => $low,
			'out_of_stock' => count( (array) $out ),
		);
	}
}
