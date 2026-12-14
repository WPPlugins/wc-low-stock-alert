<?php
/**
 * Holds alerts from daily / weekly rules and sends them as one summary.
 *
 * The queue is one meta row per product, not one shared option: imports change
 * stock for many products at once, and concurrent writes to a single option
 * would silently drop entries. The latest crossing wins — a digest reports
 * where a product stands, not every step it took to get there.
 *
 * Email goes out as one summary per recipient. Chat, webhook and SMS channels
 * take one alert at a time, so they receive the queued alerts at digest time.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Domain\Alerts;

use LSAW\Domain\Rules\Rule;
use LSAW\Domain\Rules\Rule_Repository;
use LSAW\Support\Options;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Digest_Queue {

	const CRON_HOOK = 'lsaw_send_digests';
	const META      = '_lsaw_digest_pending';
	const LAST_SENT = 'lsaw_digest_last_sent';

	/** @var Rule_Repository */
	private $rules;

	/** @var Dispatcher */
	private $dispatcher;

	public function __construct( Rule_Repository $rules, Dispatcher $dispatcher ) {
		$this->rules      = $rules;
		$this->dispatcher = $dispatcher;
	}

	public function register() {
		add_action( self::CRON_HOOK, array( $this, 'run' ) );
		add_action( 'init', array( $this, 'schedule' ) );
	}

	public function schedule() {
		if ( ! wp_next_scheduled( self::CRON_HOOK ) ) {
			wp_schedule_event( time() + HOUR_IN_SECONDS, 'daily', self::CRON_HOOK );
		}
	}

	public static function unschedule() {
		wp_clear_scheduled_hook( self::CRON_HOOK );
	}

	public function add( Alert_Context $context ) {
		update_post_meta(
			$context->product_id(),
			self::META,
			array(
				'rule_id'   => $context->rule_id(),
				'state'     => $context->state(),
				'stock'     => $context->stock(),
				'threshold' => $context->threshold(),
				'source'    => $context->source(),
			)
		);
	}

	/**
	 * The cron callback. Runs daily; weekly rules are gated per rule.
	 */
	public function run() {
		if ( ! Options::alerts_enabled() ) {
			return;
		}

		$last   = (array) get_option( self::LAST_SENT, array() );
		$groups = array();

		$ids = get_posts(
			array(
				'post_type'      => array( 'product', 'product_variation' ),
				'post_status'    => 'any',
				// phpcs:ignore WordPress.WP.PostsPerPage.posts_per_page_posts_per_page -- One cron run drains the queue; IDs and their meta only.
				'posts_per_page' => 500,
				'fields'         => 'ids',
				'meta_key'       => self::META, // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key -- Daily cron only.
			)
		);

		foreach ( $ids as $id ) {
			$item    = (array) get_post_meta( $id, self::META, true );
			$product = wc_get_product( $id );
			$rule    = $this->rules->find( (int) ( $item['rule_id'] ?? 0 ) );

			// A deleted or disabled rule no longer speaks for anyone.
			if ( ! $product || ! $rule || ! $rule->enabled() ) {
				delete_post_meta( $id, self::META );
				continue;
			}

			if ( 'weekly' === $rule->frequency()
				&& ( time() - (int) ( $last[ $rule->id() ] ?? 0 ) ) < ( 6.5 * DAY_IN_SECONDS ) ) {
				continue;
			}

			$groups[ $rule->id() ]['rule']    = $rule;
			$groups[ $rule->id() ]['items'][] = new Alert_Context(
				$product,
				(string) $item['state'],
				(int) $item['stock'],
				(int) $item['threshold'],
				$rule,
				'digest'
			);
		}

		foreach ( $groups as $rule_id => $group ) {
			// Cleared before sending: a fatal mid-send must not make the next
			// run repeat everything that already went out.
			foreach ( $group['items'] as $context ) {
				delete_post_meta( $context->product_id(), self::META );
			}

			$this->dispatcher->dispatch_digest( $group['rule'], $group['items'] );
			$last[ $rule_id ] = time();
		}

		update_option( self::LAST_SENT, $last, false );
	}
}
