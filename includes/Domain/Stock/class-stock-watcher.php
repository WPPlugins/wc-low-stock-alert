<?php
/**
 * Native stock-hook detection.
 *
 * Listens to WooCommerce's own stock hooks so a change from ANY source — a
 * manual product edit, a CSV import, a POS, an external API, or a completed
 * order — reaches the alert pipeline, not only the legacy order-status path.
 *
 * Instantiate exactly once. Double registration means every one of these hooks
 * fires its callback twice, and dedup will hide the symptom rather than the
 * cause.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Domain\Stock;

use LSAW\Domain\Alerts\Alert_Engine;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Stock_Watcher {

	/** @var Alert_Engine */
	private $engine;

	public function __construct( Alert_Engine $engine ) {
		$this->engine = $engine;
	}

	public function register() {
		add_action( 'woocommerce_product_set_stock', array( $this, 'on_simple_stock_set' ), 10, 1 );
		add_action( 'woocommerce_variation_set_stock', array( $this, 'on_variation_stock_set' ), 10, 1 );
		add_action( 'woocommerce_low_stock', array( $this, 'on_low_stock' ), 10, 1 );
		add_action( 'woocommerce_no_stock', array( $this, 'on_no_stock' ), 10, 1 );
		add_action( 'woocommerce_product_on_backorder', array( $this, 'on_backorder' ), 10, 1 );

		// Kept as a redundant fallback only: some third-party checkout flows do
		// not fire the native stock hooks reliably. Dedup makes the double
		// detection harmless — a repeat of the same state never re-alerts.
		add_action( 'woocommerce_order_status_changed', array( $this, 'on_order_status_changed' ), 10, 4 );
	}

	/**
	 * @param \WC_Product $product Product whose stock was set.
	 */
	public function on_simple_stock_set( $product ) {
		$this->evaluate( $product, 'stock_set' );
	}

	/**
	 * @param \WC_Product $variation Variation whose stock was set.
	 */
	public function on_variation_stock_set( $variation ) {
		$this->evaluate( $variation, 'stock_set' );
	}

	/**
	 * @param \WC_Product $product Product WooCommerce considers low.
	 */
	public function on_low_stock( $product ) {
		$this->evaluate( $product, 'wc_low_stock_hook' );
	}

	/**
	 * @param \WC_Product $product Product WooCommerce considers out of stock.
	 */
	public function on_no_stock( $product ) {
		$this->evaluate( $product, 'wc_no_stock_hook' );
	}

	/**
	 * @param array|\WC_Product $args WooCommerce passes
	 *                                [ 'product' => WC_Product, 'order_id' => int, 'quantity' => int ].
	 */
	public function on_backorder( $args ) {
		if ( is_array( $args ) && isset( $args['product'] ) ) {
			$this->evaluate( $args['product'], 'backorder' );
			return;
		}

		if ( $args instanceof \WC_Product ) {
			$this->evaluate( $args, 'backorder' );
		}
	}

	/**
	 * @param int       $order_id   Order id.
	 * @param string    $old_status Previous status.
	 * @param string    $new_status New status.
	 * @param \WC_Order $order      Order object.
	 */
	public function on_order_status_changed( $order_id, $old_status, $new_status, $order ) {
		if ( ! in_array( $new_status, array( 'processing', 'completed' ), true ) ) {
			return;
		}

		if ( ! $order instanceof \WC_Order ) {
			return;
		}

		foreach ( $order->get_items() as $item ) {
			$product = $item->get_product();

			if ( $product && $product->managing_stock() ) {
				$this->evaluate( $product, 'order_status_changed' );
			}
		}
	}

	/**
	 * @param mixed  $product Expected WC_Product; guarded below.
	 * @param string $source  Detection source.
	 */
	private function evaluate( $product, string $source ) {
		if ( ! $product instanceof \WC_Product || ! $product->managing_stock() ) {
			return;
		}

		// WooCommerce's stock hooks do not reliably pass the previous value;
		// the engine derives "changed" from stored state, not from this.
		$old_stock = null;
		$new_stock = $product->get_stock_quantity();

		/**
		 * Fires whenever a stock change is detected, before any alert decision.
		 *
		 * @param \WC_Product $product
		 * @param int|null    $old_stock
		 * @param int|null    $new_stock
		 * @param string      $source
		 */
		do_action( 'lsaw_stock_change_detected', $product, $old_stock, $new_stock, $source );

		$this->engine->maybe_alert( $product, $source );
	}
}
