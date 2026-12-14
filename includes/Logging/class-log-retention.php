<?php
/**
 * Cron-driven log pruning, in bounded batches.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Logging;

use LSAW\Support\Options;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class Log_Retention {

	const HOOK = 'lsaw_prune_logs';

	/** @var Log_Repository */
	private $logs;

	public function __construct( Log_Repository $logs ) {
		$this->logs = $logs;
	}

	public function register() {
		add_action( self::HOOK, array( $this, 'run' ) );
	}

	public static function schedule() {
		if ( ! wp_next_scheduled( self::HOOK ) ) {
			wp_schedule_event( time() + HOUR_IN_SECONDS, 'daily', self::HOOK );
		}
	}

	public static function unschedule() {
		$timestamp = wp_next_scheduled( self::HOOK );

		if ( $timestamp ) {
			wp_unschedule_event( $timestamp, self::HOOK );
		}
	}

	/**
	 * Prune one batch. Deliberately bounded: a store with a million stale rows
	 * must not try to delete them all inside one cron request.
	 */
	public function run() {
		$days = (int) Options::get( 'advanced.log_retention_days', 30 );

		if ( $days < 1 ) {
			return;
		}

		$this->logs->prune( $days, 1000 );
	}
}
