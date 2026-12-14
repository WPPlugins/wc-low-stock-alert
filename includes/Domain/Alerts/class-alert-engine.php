<?php
/**
 * Orchestration between "a stock change was detected" and "an alert is sent".
 *
 * Owns no decisions of its own any more: threshold resolution, state
 * classification, rule matching, dedup and delivery each live in their own
 * class. This is the wiring, and the early-exit ladder that keeps the plugin
 * cheap inside CSV imports and bulk order processing.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Domain\Alerts;

use LSAW\Domain\Rules\Rule_Matcher;
use LSAW\Domain\Rules\Rule_Repository;
use LSAW\Domain\Stock\State_Classifier;
use LSAW\Domain\Stock\Threshold_Resolver;
use LSAW\Support\Options;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Alert_Engine {

	/** Retained for backward compatibility — the meta key has not changed. */
	const META_STATE = Dedup_Guard::META_STATE;

	/** @var Rule_Matcher */
	private $matcher;

	/** @var Rule_Repository */
	private $rules;

	/** @var Threshold_Resolver */
	private $thresholds;

	/** @var State_Classifier */
	private $classifier;

	/** @var Dedup_Guard */
	private $guard;

	/** @var Dispatcher */
	private $dispatcher;

	/** @var Digest_Queue */
	private $digests;

	public function __construct(
		Rule_Matcher $matcher,
		Rule_Repository $rules,
		Threshold_Resolver $thresholds,
		State_Classifier $classifier,
		Dedup_Guard $guard,
		Dispatcher $dispatcher
	) {
		$this->matcher    = $matcher;
		$this->rules      = $rules;
		$this->thresholds = $thresholds;
		$this->classifier = $classifier;
		$this->guard      = $guard;
		$this->dispatcher = $dispatcher;
	}

	/**
	 * Decide whether this product's stock warrants an alert, and deliver one if
	 * — and only if — it does.
	 *
	 * @param \WC_Product $product Product whose stock changed.
	 * @param string      $source  Detection source.
	 */
	public function maybe_alert( \WC_Product $product, string $source ) {
		// The early-exit ladder. These hooks fire inside imports and bulk order
		// processing, so every check here is one autoloaded option read or one
		// cached meta read, and the expensive work happens only past them.
		if ( ! Options::alerts_enabled() ) {
			return;
		}

		if ( ! $this->guard->is_watching( $product ) ) {
			return;
		}

		$rule       = $this->matcher->match( $product );
		$threshold  = $this->thresholds->resolve( $product, $rule );
		$stock      = $product->get_stock_quantity();
		$state      = $this->classifier->classify( $product, $stock, $threshold );
		$prev_state = $this->guard->previous_state( $product );

		// A product returning to health is only interesting if it had alerted,
		// and only when the store asked to hear about restocks.
		if ( State_Classifier::IN_STOCK === $state ) {
			$recovered = $this->classifier->is_recovery( $state, $prev_state );
			$this->guard->record_state( $product, $state );

			if ( ! $recovered || ! Options::get( 'alerts.alert_back_in_stock', false ) ) {
				return;
			}

			$state = State_Classifier::BACK_IN_STOCK;

			// A recovered product no longer passes its rule's conditions, so
			// the matcher cannot find that rule now. Use the one that raised
			// the alert, so the same people hear that it is resolved.
			$alerted = $this->rules->find( $this->guard->alerted_rule_id( $product ) );

			if ( $alerted && $alerted->enabled() ) {
				$rule      = $alerted;
				$threshold = $this->thresholds->resolve( $product, $rule );
			}
		}

		$should_send = $this->guard->should_send( $product, $state, $prev_state, $rule );

		// A send held back by the cooldown has NOT told anyone anything, so the
		// crossing is left unrecorded and the next stock change after the
		// window raises it. Any other suppression has consumed the crossing.
		if ( ! $should_send && $this->guard->in_cooldown( $rule, $product, $state ) ) {
			return;
		}

		$this->guard->record_state( $product, $state );

		if ( ! $should_send ) {
			return;
		}

		$this->guard->start_cooldown( $rule, $product, $state );
		$this->guard->record_rule( $product, $rule ? $rule->id() : 0 );

		if ( $rule ) {
			$this->rules->touch_last_triggered( $rule->id() );
		}

		$context = new Alert_Context( $product, $state, (int) $stock, $threshold, $rule, $source );

		if ( $rule && 'instant' !== $rule->frequency() ) {
			$this->digests->add( $context );

			return;
		}

		$this->dispatcher->dispatch( $context );
	}

	public function set_digest_queue( Digest_Queue $digests ) {
		$this->digests = $digests;
	}

	/**
	 * Build a context without sending — used by the products screen to show
	 * which rule governs a product, and by the test-email route.
	 *
	 * @param \WC_Product $product Product to describe.
	 * @param string      $source  Detection source label.
	 * @return Alert_Context
	 */
	public function describe( \WC_Product $product, string $source = 'manual' ): Alert_Context {
		$rule      = $this->matcher->match( $product );
		$threshold = $this->thresholds->resolve( $product, $rule );
		$stock     = $product->get_stock_quantity();
		$state     = $this->classifier->classify( $product, $stock, $threshold );

		return new Alert_Context( $product, $state, (int) $stock, $threshold, $rule, $source );
	}

	public function dispatcher(): Dispatcher {
		return $this->dispatcher;
	}
}
