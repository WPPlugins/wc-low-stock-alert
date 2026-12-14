<?php
/**
 * Shared pieces of the product queries this plugin runs.
 *
 * Exists because the same omission produced the same bug twice: wc_get_products()
 * silently drops variations unless `type` names them, and every screen that
 * counts or lists stock-managed products needs that same list. One definition,
 * so a third caller cannot get it wrong.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Support;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Product_Query {

	/**
	 * Every product type a stock query should look at, variations included.
	 *
	 * Built from wc_get_product_types() rather than a hardcoded list so a type
	 * registered by another extension is not quietly excluded.
	 *
	 * @return string[]
	 */
	public static function stock_types(): array {
		if ( ! function_exists( 'wc_get_product_types' ) ) {
			return array( 'simple', 'variable', 'variation' );
		}

		return array_merge( array_keys( wc_get_product_types() ), array( 'variation' ) );
	}
}
