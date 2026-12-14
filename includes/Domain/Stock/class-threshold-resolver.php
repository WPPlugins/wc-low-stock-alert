<?php
/**
 * Resolves the effective low-stock threshold for a product.
 *
 * Precedence, highest first:
 *   1. WooCommerce core's own per-product override, `_low_stock_amount`,
 *      exposed as $product->get_low_stock_amount(). We never invent a
 *      `_lsaw_threshold` meta key — core already owns this field, and it is
 *      what the "Low stock threshold" input on the product edit screen writes.
 *   2. The matched rule's `stock_quantity` condition.
 *   3. The global fallback option.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Domain\Stock;

use LSAW\Domain\Rules\Rule;
use LSAW\Support\Options;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Threshold_Resolver {

	/**
	 * @param \WC_Product $product Product under evaluation.
	 * @param Rule|null   $rule    Matched rule, when one applies.
	 * @return int
	 */
	public function resolve( \WC_Product $product, ?Rule $rule = null ): int {
		$product_threshold = $product->get_low_stock_amount(); // '' when unset.

		if ( '' !== $product_threshold && null !== $product_threshold ) {
			$threshold = (int) $product_threshold;
		} else {
			$from_rule = $rule ? $this->from_rule( $rule ) : null;
			$threshold = null !== $from_rule ? $from_rule : Options::global_threshold();
		}

		/**
		 * Filter the resolved threshold for a product. The Pro plugin's
		 * category, tag and per-warehouse threshold rules hook in here.
		 *
		 * @param int         $threshold
		 * @param \WC_Product $product
		 */
		return (int) apply_filters( 'lsaw_stock_threshold', $threshold, $product );
	}

	/**
	 * Read a threshold out of a rule's stock-quantity condition.
	 *
	 * `stock < 2` and `stock <= 5` mean different boundaries; `lt` is converted
	 * so the engine's `stock <= threshold` test stays a single comparison.
	 *
	 * @param Rule $rule Matched rule.
	 * @return int|null Threshold, or null when the rule sets no stock condition.
	 */
	private function from_rule( Rule $rule ): ?int {
		foreach ( (array) ( $rule->conditions()['items'] ?? array() ) as $item ) {
			if ( 'stock_quantity' !== ( $item['field'] ?? '' ) ) {
				continue;
			}

			$value = (int) ( $item['value'] ?? 0 );

			switch ( $item['operator'] ?? '' ) {
				case 'lt':
					return max( 0, $value - 1 );
				case 'lte':
				case 'eq':
					return $value;
			}
		}

		return null;
	}
}
