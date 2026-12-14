<?php
/**
 * Classifies a product's current stock into an alert state.
 *
 * Pure function of (product, stock, threshold) — no options read, no side
 * effects, so it is testable with a product stub alone.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Domain\Stock;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class State_Classifier {

	const IN_STOCK      = 'in_stock';
	const LOW_STOCK     = 'low_stock';
	const OUT_OF_STOCK  = 'out_of_stock';
	const ON_BACKORDER  = 'on_backorder';
	const BACK_IN_STOCK = 'back_in_stock';

	/**
	 * @param \WC_Product $product   Product under evaluation.
	 * @param int|null    $stock     Current stock quantity.
	 * @param int         $threshold Effective threshold.
	 * @return string One of the class constants.
	 */
	public function classify( \WC_Product $product, $stock, int $threshold ): string {
		if ( $product->is_on_backorder( 1 ) ) {
			return self::ON_BACKORDER;
		}

		// Not managing stock at this instance level — nothing to say about it.
		if ( null === $stock ) {
			return self::IN_STOCK;
		}

		if ( $stock <= 0 ) {
			return self::OUT_OF_STOCK;
		}

		if ( $stock <= $threshold ) {
			return self::LOW_STOCK;
		}

		return self::IN_STOCK;
	}

	/**
	 * A recovery is a product returning to healthy stock from a state that had
	 * alerted. It is reported as `back_in_stock` rather than `in_stock` so the
	 * log and the dashboard chart can show restocks as their own series.
	 *
	 * @param string $state      Newly classified state.
	 * @param string $prev_state Previously recorded state.
	 * @return bool
	 */
	public function is_recovery( string $state, string $prev_state ): bool {
		return self::IN_STOCK === $state
			&& in_array( $prev_state, array( self::LOW_STOCK, self::OUT_OF_STOCK, self::ON_BACKORDER ), true );
	}
}
