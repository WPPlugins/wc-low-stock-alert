<?php
/**
 * The store's current stock position, one row per stock-managed product.
 *
 * Every row is judged by Alert_Engine::describe(), so the dashboard and the
 * alerts can never disagree about what "low" means: per-product override, then
 * the matched rule, then the global threshold.
 *
 * Working that out means loading each product, so the result is cached and
 * dropped whenever something that could change it is saved.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Domain\Stock;

use LSAW\Domain\Alerts\Alert_Engine;
use LSAW\Support\Cache;
use LSAW\Support\Product_Query;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Stock_Snapshot {

	const GROUP = 'stock';

	const CHUNK = 200;

	/** @var Alert_Engine */
	private $engine;

	/** @var bool Whether this request has already invalidated the cache. */
	private $dirty = false;

	public function __construct( Alert_Engine $engine ) {
		$this->engine = $engine;
	}

	public function register() {
		$hooks = array(
			'woocommerce_product_set_stock',
			'woocommerce_variation_set_stock',
			'woocommerce_product_set_stock_status',
			'woocommerce_variation_set_stock_status',
			'woocommerce_new_product',
			'woocommerce_update_product',
			'woocommerce_new_product_variation',
			'woocommerce_update_product_variation',
			'trashed_post',
			'untrashed_post',
			'deleted_post',
			'update_option_lsaw_settings',
			'add_option_lsaw_settings',
			'update_option_stock_threshold',
			'add_option_stock_threshold',
		);

		foreach ( $hooks as $hook ) {
			add_action( $hook, array( $this, 'invalidate' ), 10, 0 );
		}
	}

	/**
	 * One option write per request is enough, however many products an import
	 * touches.
	 */
	public function invalidate() {
		if ( $this->dirty ) {
			return;
		}

		$this->dirty = true;
		Cache::bump( self::GROUP );
	}

	/**
	 * @return array<int,array{id:int,name:string,sku:string,stock:int,threshold:int,state:string}>
	 *         Worst first: out of stock, backorder, low, in stock; then by quantity.
	 */
	public function rows(): array {
		$cached = Cache::get( self::GROUP, 'rows' );

		if ( is_array( $cached ) ) {
			return $cached;
		}

		$rows = $this->build();

		Cache::set( self::GROUP, 'rows', $rows );
		$this->dirty = false;

		return $rows;
	}

	/**
	 * @return array{total:int,in_stock:int,low_stock:int,out_of_stock:int,on_backorder:int}
	 */
	public function counts(): array {
		$counts = array(
			'total'                        => 0,
			State_Classifier::IN_STOCK     => 0,
			State_Classifier::LOW_STOCK    => 0,
			State_Classifier::OUT_OF_STOCK => 0,
			State_Classifier::ON_BACKORDER => 0,
		);

		foreach ( $this->rows() as $row ) {
			++$counts['total'];
			++$counts[ $row['state'] ];
		}

		return $counts;
	}

	private function build(): array {
		if ( ! function_exists( 'wc_get_products' ) ) {
			return array();
		}

		/*
		 * Stock-managed products only: Stock_Watcher ignores the rest, so they
		 * can never alert. `type` is what brings variations in.
		 */
		$ids = (array) wc_get_products(
			array(
				'limit'        => -1,
				'return'       => 'ids',
				'status'       => 'publish',
				'type'         => Product_Query::stock_types(),
				'manage_stock' => true,
			)
		);

		$rows = array();

		foreach ( array_chunk( $ids, self::CHUNK ) as $chunk ) {
			// Two queries per chunk for posts and meta, rather than two per product.
			_prime_post_caches( $chunk, true, true );

			foreach ( $chunk as $id ) {
				$product = wc_get_product( $id );

				if ( ! $product ) {
					continue;
				}

				$context = $this->engine->describe( $product, 'dashboard' );

				$rows[] = array(
					'id'        => (int) $id,
					'name'      => wp_strip_all_tags( $product->get_name() ),
					'sku'       => (string) $product->get_sku(),
					'stock'     => (int) $context->stock(),
					'threshold' => (int) $context->threshold(),
					'state'     => (string) $context->state(),
				);
			}
		}

		$weight = array(
			State_Classifier::OUT_OF_STOCK => 0,
			State_Classifier::ON_BACKORDER => 1,
			State_Classifier::LOW_STOCK    => 2,
			State_Classifier::IN_STOCK     => 3,
		);

		usort(
			$rows,
			static function ( array $a, array $b ) use ( $weight ) {
				return array( $weight[ $a['state'] ], $a['stock'], $a['name'] )
					<=> array( $weight[ $b['state'] ], $b['stock'], $b['name'] );
			}
		);

		return $rows;
	}
}
