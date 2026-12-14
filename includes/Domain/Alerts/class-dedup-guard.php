<?php
/**
 * Decides whether an alert may be sent at all.
 *
 * Two different problems with two different stores:
 *
 *   State crossing — "alert only when the stock state actually changes, not on
 *   every save". Persistent, so it is post meta (`_lsaw_last_alert_state`).
 *
 *   Cooldown — "do not re-alert this rule/product pair for six hours".
 *   Inherently expiring, so it is a transient. A DB column would need its own
 *   cleanup job; a transient expires itself.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Domain\Alerts;

use LSAW\Domain\Rules\Rule;
use LSAW\Support\Options;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Dedup_Guard {

	const META_STATE    = '_lsaw_last_alert_state';
	const META_WATCHING = '_lsaw_watching';
	const META_RULE     = '_lsaw_last_alert_rule';

	/**
	 * Is this product being watched at all?
	 *
	 * The meta row is written ONLY when a product is muted, so healthy products
	 * carry no extra meta row and this stays a cache hit in the common case.
	 *
	 * @param \WC_Product $product Product under evaluation.
	 * @return bool
	 */
	public function is_watching( \WC_Product $product ): bool {
		return 'no' !== get_post_meta( $product->get_id(), self::META_WATCHING, true );
	}

	/**
	 * @param \WC_Product $product Product under evaluation.
	 * @return string Previously recorded state, '' when never evaluated.
	 */
	public function previous_state( \WC_Product $product ): string {
		return (string) get_post_meta( $product->get_id(), self::META_STATE, true );
	}

	/**
	 * @param \WC_Product $product Product under evaluation.
	 * @param string      $state   State to record.
	 */
	public function record_state( \WC_Product $product, string $state ) {
		update_post_meta( $product->get_id(), self::META_STATE, $state );
	}

	/**
	 * Which rule raised the last alert, so a recovery reaches the same people.
	 *
	 * @param \WC_Product $product Product under evaluation.
	 * @return int Rule id, 0 when none was recorded.
	 */
	public function alerted_rule_id( \WC_Product $product ): int {
		return (int) get_post_meta( $product->get_id(), self::META_RULE, true );
	}

	public function record_rule( \WC_Product $product, int $rule_id ) {
		update_post_meta( $product->get_id(), self::META_RULE, $rule_id );
	}

	/**
	 * @param Rule|null   $rule    Matched rule.
	 * @param \WC_Product $product Product under evaluation.
	 * @param string      $state   Alert type.
	 * @return bool True when a cooldown window is currently open.
	 */
	public function in_cooldown( ?Rule $rule, \WC_Product $product, string $state ): bool {
		return (bool) get_transient( $this->cooldown_key( $rule, $product, $state ) );
	}

	/**
	 * @param Rule|null   $rule    Matched rule.
	 * @param \WC_Product $product Product under evaluation.
	 * @param string      $state   Alert type.
	 */
	public function start_cooldown( ?Rule $rule, \WC_Product $product, string $state ) {
		$seconds = $rule ? $rule->cooldown() : (int) Options::get( 'alerts.default_cooldown', 21600 );

		if ( $seconds > 0 ) {
			set_transient( $this->cooldown_key( $rule, $product, $state ), 1, $seconds );
		}
	}

	/**
	 * @param Rule|null   $rule    Matched rule.
	 * @param \WC_Product $product Product under evaluation.
	 * Per state: the window exists to stop the SAME news repeating. "Out of
	 * stock" shortly after "low stock" is new news and must get through.
	 *
	 * @param string      $state   Alert type.
	 * @return string
	 */
	private function cooldown_key( ?Rule $rule, \WC_Product $product, string $state ): string {
		return 'lsaw_cd_' . ( $rule ? $rule->id() : 0 ) . '_' . $product->get_id() . '_' . $state;
	}

	/**
	 * The full gate. Order matters: cheapest checks first, and the public
	 * filter stays LAST so Pro can veto a send the free logic would allow —
	 * that is how the digest addon queues instead of sending.
	 *
	 * @param \WC_Product $product    Product under evaluation.
	 * @param string      $state      Newly classified state.
	 * @param string      $prev_state Previously recorded state.
	 * @param Rule|null   $rule       Matched rule.
	 * @return bool
	 */
	public function should_send( \WC_Product $product, string $state, string $prev_state, ?Rule $rule ): bool {
		$should = true;

		$prevent_duplicates = $rule
			? $rule->prevent_duplicates()
			: (bool) Options::get( 'alerts.prevent_duplicates', true );

		if ( $prevent_duplicates && $prev_state === $state ) {
			$should = false;
		}

		if ( $should && $this->in_cooldown( $rule, $product, $state ) ) {
			$should = false;
		}

		/**
		 * Final gate before sending. Return false to suppress this send.
		 *
		 * @param bool        $should_send
		 * @param \WC_Product $product
		 * @param string      $state
		 * @param string      $prev_state
		 */
		return (bool) apply_filters( 'lsaw_should_send_alert', $should, $product, $state, $prev_state );
	}
}
