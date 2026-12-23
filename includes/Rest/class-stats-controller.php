<?php
/**
 * /stats — dashboard cards, chart series, stock position and inventory list.
 *
 * Everything here is DERIVED. There is no rollup table: the log figures are
 * GROUP BY queries over a composite index and the stock figures come from
 * Stock_Snapshot, both cached for fifteen minutes and invalidated on write. Add a rollup only if a real install proves the query is slow, and
 * record that evidence when you do.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Rest;

use LSAW\Domain\Stock\State_Classifier;
use LSAW\Domain\Stock\Stock_Snapshot;
use LSAW\Logging\Log_Repository;
use LSAW\Support\Options;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Stats_Controller extends Rest_Controller {

	/** @var Log_Repository */
	private $logs;

	/** @var Stock_Snapshot */
	private $snapshot;

	/** How many products the "needs attention" list shows. */
	const ATTENTION_LIMIT = 5;

	public function __construct( Log_Repository $logs, Stock_Snapshot $snapshot ) {
		parent::__construct();
		$this->logs     = $logs;
		$this->snapshot = $snapshot;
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

		register_rest_route(
			$this->namespace,
			'/stats/inventory',
			array(
				array(
					'methods'             => \WP_REST_Server::READABLE,
					'callback'            => array( $this, 'inventory' ),
					'permission_callback' => array( $this, 'permission_check' ),
					'args'                => array_merge(
						$this->pagination_args(),
						array(
							'status' => array(
								'type'    => 'string',
								'default' => '',
								'enum'    => array(
									'',
									State_Classifier::IN_STOCK,
									State_Classifier::LOW_STOCK,
									State_Classifier::OUT_OF_STOCK,
									State_Classifier::ON_BACKORDER,
								),
							),
							'q'      => array(
								'type'              => 'string',
								'default'           => '',
								'sanitize_callback' => 'sanitize_text_field',
							),
						)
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

		$trend  = $this->logs->trend( $range );
		$series = $this->bucket( $stats['rows'], $trend['sent_by_day'], $range );
		$counts = $this->snapshot->counts();

		/*
		 * A comparison is only honest when the log still holds the whole of the
		 * earlier window; retention would otherwise make every period look like
		 * growth.
		 */
		$retention = (int) Options::get( 'advanced.log_retention_days', 30 );
		$previous  = ( $retention > 0 && $retention < 2 * $range ) ? null : $trend['previous'];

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
				'previous'     => $previous,
				'stock'        => $counts,
				'attention'    => $this->attention(),
				'series'       => $series,
				'top_products' => $stats['top_products'],
			)
		);
	}

	/**
	 * The inventory table: filtered and paginated here, never in the browser.
	 *
	 * @param \WP_REST_Request $request Incoming request.
	 * @return \WP_REST_Response
	 */
	public function inventory( $request ) {
		$status   = (string) $request->get_param( 'status' );
		$q        = (string) $request->get_param( 'q' );
		$page     = (int) $request->get_param( 'page' );
		$per_page = (int) $request->get_param( 'per_page' );

		$rows = array_filter(
			$this->snapshot->rows(),
			static function ( array $row ) use ( $status, $q ) {
				if ( '' !== $status && $row['state'] !== $status ) {
					return false;
				}

				return '' === $q
					|| false !== stripos( $row['name'], $q )
					|| false !== stripos( $row['sku'], $q );
			}
		);

		$items = array_map(
			array( $this, 'present' ),
			array_slice( array_values( $rows ), ( $page - 1 ) * $per_page, $per_page )
		);

		return $this->paginate(
			rest_ensure_response(
				array(
					'items'  => $items,
					'counts' => $this->snapshot->counts(),
				)
			),
			count( $rows ),
			$per_page
		);
	}

	/**
	 * Products that are not healthy, worst first.
	 */
	private function attention(): array {
		$rows = array_filter(
			$this->snapshot->rows(),
			static function ( array $row ) {
				return State_Classifier::IN_STOCK !== $row['state'];
			}
		);

		return array_map( array( $this, 'present' ), array_slice( array_values( $rows ), 0, self::ATTENTION_LIMIT ) );
	}

	/**
	 * Add what only the rows actually on screen need.
	 *
	 * @param array $row Snapshot row.
	 */
	private function present( array $row ): array {
		$product = wc_get_product( $row['id'] );
		$parent  = $product && $product->get_parent_id() ? $product->get_parent_id() : $row['id'];
		$terms   = get_the_terms( $parent, 'product_cat' );
		$image   = $product ? wp_get_attachment_image_url( (int) $product->get_image_id(), 'thumbnail' ) : '';

		$row['image']    = $image ? $image : ( function_exists( 'wc_placeholder_img_src' ) ? wc_placeholder_img_src( 'thumbnail' ) : '' );
		$row['category'] = is_array( $terms ) ? implode( ', ', wp_list_pluck( $terms, 'name' ) ) : '';
		$row['category'] = wp_specialchars_decode( $row['category'], ENT_QUOTES );
		// A variation is edited on its parent's screen.
		$row['edit_url'] = (string) get_edit_post_link( $parent, 'raw' );

		return $row;
	}

	/**
	 * Bucket daily counts into what each range's chart draws: 7 days is daily,
	 * 30 days is 5-day blocks, 90 days is half-month blocks.
	 *
	 * @param array              $rows  Daily GROUP BY output.
	 * @param array<string,int>  $sent  Successful deliveries keyed by day.
	 * @param int                $range Range in days.
	 * @return array<int,array{label:string,low:int,out:int,back:int,sent:int}>
	 */
	private function bucket( array $rows, array $sent, int $range ): array {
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
				'sent' => 0,
			);

			for ( $i = 0; $i < $size; $i++ ) {
				$day = gmdate( 'Y-m-d', strtotime( '+' . $i . ' days', $start ) );

				$totals['sent'] += $sent[ $day ] ?? 0;

				if ( isset( $by_day[ $day ] ) ) {
					$totals['low']  += $by_day[ $day ]['low'];
					$totals['out']  += $by_day[ $day ]['out'];
					$totals['back'] += $by_day[ $day ]['back'];
				}
			}

			$buckets[] = array_merge(
				array( 'label' => date_i18n( 1 === $size ? 'D' : 'M j', $start ) ),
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
}
