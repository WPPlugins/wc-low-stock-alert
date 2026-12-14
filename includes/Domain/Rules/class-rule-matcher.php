<?php
/**
 * Picks the rule that governs a product: first match wins, top to bottom by
 * priority — exactly what the Rules screen promises the user.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Domain\Rules;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Rule_Matcher {

	/** @var Rule_Repository */
	private $rules;

	/** @var Condition_Evaluator */
	private $evaluator;

	public function __construct( Rule_Repository $rules, Condition_Evaluator $evaluator ) {
		$this->rules     = $rules;
		$this->evaluator = $evaluator;
	}

	/**
	 * @param \WC_Product $product Product under evaluation.
	 * @return Rule|null The governing rule, or null when none matches.
	 */
	public function match( \WC_Product $product ): ?Rule {
		foreach ( $this->rules->all( true ) as $rule ) {
			if ( $this->in_scope( $rule, $product ) && $this->evaluator->passes( $rule, $product ) ) {
				/**
				 * Fires when a rule is selected for a product.
				 *
				 * @param Rule        $rule
				 * @param \WC_Product $product
				 */
				do_action( 'lsaw_rule_matched', $rule, $product );

				return $rule;
			}
		}

		return null;
	}

	/**
	 * Scope check, cheapest test first: `all` costs nothing, ids are an
	 * in_array, and only the taxonomy cases touch terms.
	 *
	 * @param Rule        $rule    Rule to test.
	 * @param \WC_Product $product Product under evaluation.
	 * @return bool
	 */
	public function in_scope( Rule $rule, \WC_Product $product ): bool {
		$ids = $rule->scope_ids();

		switch ( $rule->scope_type() ) {
			case 'all':
				return true;

			case 'products':
				$parent = $product->is_type( 'variation' ) ? $product->get_parent_id() : 0;

				return in_array( $product->get_id(), $ids, true )
					|| ( $parent && in_array( $parent, $ids, true ) );

			case 'categories':
				return $this->has_term( $product, 'product_cat', $ids );

		}

		/**
		 * Filter scope matching for types the free plugin does not handle.
		 *
		 * @param bool        $in_scope False unless an extension says otherwise.
		 * @param Rule        $rule
		 * @param \WC_Product $product
		 */
		return (bool) apply_filters( 'lsaw_rule_in_scope', false, $rule, $product );
	}

	/**
	 * @param \WC_Product $product  Product under evaluation.
	 * @param string      $taxonomy Taxonomy to read.
	 * @param int[]       $ids      Term ids the rule is scoped to.
	 * @return bool
	 */
	private function has_term( \WC_Product $product, string $taxonomy, array $ids ): bool {
		if ( ! $ids ) {
			return false;
		}

		$post_id = $product->is_type( 'variation' ) ? $product->get_parent_id() : $product->get_id();
		$terms   = wp_get_post_terms( $post_id, $taxonomy, array( 'fields' => 'ids' ) );

		if ( is_wp_error( $terms ) ) {
			return false;
		}

		return (bool) array_intersect( $ids, array_map( 'intval', $terms ) );
	}
}
