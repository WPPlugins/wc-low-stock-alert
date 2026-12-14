<?php
/**
 * Evaluates the rule editor's visual condition builder against a product.
 *
 * The field and operator lists here are the contract the UI is written to. A
 * UI offering an operator this class does not implement produces a rule that
 * silently never fires, so both sides read Sanitizer::CONDITION_* .
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Domain\Rules;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Condition_Evaluator {

	/**
	 * @param Rule        $rule    Rule whose conditions to test.
	 * @param \WC_Product $product Product under evaluation.
	 * @return bool
	 */
	public function passes( Rule $rule, \WC_Product $product ): bool {
		$conditions = $rule->conditions();
		$items      = (array) ( $conditions['items'] ?? array() );

		// A rule with no conditions matches everything in its scope. That is
		// what "All products / stock below the global threshold" means.
		if ( ! $items ) {
			return true;
		}

		$join    = 'OR' === ( $conditions['join'] ?? 'AND' ) ? 'OR' : 'AND';
		$results = array();

		foreach ( $items as $item ) {
			$results[] = $this->test( $item, $product );
		}

		return 'OR' === $join
			? in_array( true, $results, true )
			: ! in_array( false, $results, true );
	}

	/**
	 * @param array       $item    Single condition row.
	 * @param \WC_Product $product Product under evaluation.
	 * @return bool
	 */
	private function test( array $item, \WC_Product $product ): bool {
		$field    = (string) ( $item['field'] ?? '' );
		$operator = (string) ( $item['operator'] ?? '' );
		$value    = (string) ( $item['value'] ?? '' );

		switch ( $field ) {
			case 'stock_quantity':
				return $this->compare_number( (float) $product->get_stock_quantity(), $operator, (float) $value );

			case 'price':
				return $this->compare_number( (float) $product->get_price(), $operator, (float) $value );

			case 'stock_status':
				return $this->compare_string( (string) $product->get_stock_status(), $operator, $value );

			case 'product_category':
				return $this->compare_terms( $product, 'product_cat', $operator, $value );

			case 'product_tag':
				return $this->compare_terms( $product, 'product_tag', $operator, $value );
		}

		// An unknown field is a mistake, not a wildcard. Failing closed means a
		// typo produces a rule that never fires, which is visible; failing open
		// would produce one that fires on everything, which is far worse.
		$this->debug( sprintf( 'Unknown condition field "%s" — condition evaluated false.', $field ) );

		return false;
	}

	/**
	 * @param float  $left     Product value.
	 * @param string $operator Comparison operator.
	 * @param float  $right    Condition value.
	 * @return bool
	 */
	private function compare_number( float $left, string $operator, float $right ): bool {
		switch ( $operator ) {
			case 'lt':
				return $left < $right;
			case 'lte':
				return $left <= $right;
			case 'gt':
				return $left > $right;
			case 'gte':
				return $left >= $right;
			case 'eq':
				return abs( $left - $right ) < 0.00001;
		}

		$this->debug( sprintf( 'Unknown numeric operator "%s" — condition evaluated false.', $operator ) );

		return false;
	}

	/**
	 * @param string $left     Product value.
	 * @param string $operator Comparison operator.
	 * @param string $right    Condition value.
	 * @return bool
	 */
	private function compare_string( string $left, string $operator, string $right ): bool {
		switch ( $operator ) {
			case 'is':
			case 'eq':
				return $left === $right;
			case 'is_not':
				return $left !== $right;
		}

		$this->debug( sprintf( 'Unknown string operator "%s" — condition evaluated false.', $operator ) );

		return false;
	}

	/**
	 * @param \WC_Product $product  Product under evaluation.
	 * @param string      $taxonomy Taxonomy to read.
	 * @param string      $operator Comparison operator.
	 * @param string      $value    Term id or slug.
	 * @return bool
	 */
	private function compare_terms( \WC_Product $product, string $taxonomy, string $operator, string $value ): bool {
		// Variations carry no terms of their own — read the parent's.
		$id    = $product->is_type( 'variation' ) ? $product->get_parent_id() : $product->get_id();
		$terms = wp_get_post_terms( $id, $taxonomy, array( 'fields' => 'all' ) );

		if ( is_wp_error( $terms ) ) {
			return false;
		}

		$haystack = array();
		foreach ( $terms as $term ) {
			$haystack[] = (string) $term->term_id;
			$haystack[] = $term->slug;
		}

		$found = in_array( $value, $haystack, true );

		switch ( $operator ) {
			case 'is':
			case 'eq':
				return $found;
			case 'is_not':
				return ! $found;
		}

		$this->debug( sprintf( 'Unknown taxonomy operator "%s" — condition evaluated false.', $operator ) );

		return false;
	}

	/**
	 * @param string $message Diagnostic message.
	 */
	private function debug( string $message ) {
		if ( defined( 'WP_DEBUG' ) && WP_DEBUG ) {
			// phpcs:ignore WordPress.PHP.DevelopmentFunctions.error_log_error_log -- Guarded by WP_DEBUG; this is the documented diagnostic path.
			error_log( '[wc-low-stock-alert] ' . $message );
		}
	}
}
