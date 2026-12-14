<?php
/**
 * Builds and sends the periodic activity digest.
 *
 * Reads through Log_Repository::stats(), which is already cached and already
 * powers the dashboard — the report is a second view of the same numbers, not a
 * second way of counting them.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Reports;

use LSAW\Logging\Log_Repository;
use LSAW\Support\Options;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Report_Sender {

	const ADDON_KEY = 'reports';
	const CRON_HOOK = 'lsaw_reports_send';

	/** Last successful send, so a weekly report cannot go out twice. */
	const LAST_SENT = 'lsaw_reports_last_sent';

	/** @var Log_Repository */
	private $logs;

	public function __construct( Log_Repository $logs ) {
		$this->logs = $logs;
	}

	/**
	 * @param string $name    Setting key.
	 * @param mixed  $fallback Fallback.
	 * @return mixed
	 */
	private function setting( string $name, $fallback = '' ) {
		$settings = Options::addon_settings( self::ADDON_KEY );

		return $settings[ $name ] ?? $fallback;
	}

	public function frequency(): string {
		return 'weekly' === $this->setting( 'frequency', 'weekly' ) ? 'weekly' : 'daily';
	}

	/**
	 * Days the report covers — the same span as its own interval, so
	 * consecutive reports neither overlap nor leave a gap.
	 */
	public function days(): int {
		return 'weekly' === $this->frequency() ? 7 : 1;
	}

	/**
	 * Falls back to the store's configured alert recipients, then to the site
	 * admin, so activating the add-on without filling anything in still
	 * produces a report that reaches somebody.
	 *
	 * @return string[]
	 */
	public function recipients(): array {
		$configured = array_filter( array_map( 'trim', explode( ',', (string) $this->setting( 'send_to' ) ) ) );

		if ( ! $configured ) {
			$configured = Options::global_recipients();
		}

		if ( ! $configured ) {
			$configured = array( (string) get_option( 'admin_email' ) );
		}

		return array_values( array_unique( array_filter( $configured, 'is_email' ) ) );
	}

	/**
	 * The cron callback.
	 *
	 * The event runs daily whatever the setting, and a weekly report is gated
	 * here rather than by re-scheduling: a store that switches daily→weekly
	 * would otherwise keep the old interval until the add-on was toggled off
	 * and on again.
	 */
	public function maybe_send_scheduled() {
		if ( ! in_array( self::ADDON_KEY, Options::active_addons(), true ) ) {
			return;
		}

		if ( 'weekly' === $this->frequency() ) {
			$last = (int) get_option( self::LAST_SENT, 0 );

			if ( $last && ( time() - $last ) < ( 6.5 * DAY_IN_SECONDS ) ) {
				return;
			}
		}

		$this->send();
	}

	/**
	 * @return true|\WP_Error
	 */
	public function send() {
		$recipients = $this->recipients();

		if ( ! $recipients ) {
			return new \WP_Error(
				'lsaw_report_no_recipient',
				__( 'The report has nowhere to go — add an address in the add-on settings.', 'wc-low-stock-alert' )
			);
		}

		$days  = $this->days();
		$stats = $this->logs->stats( $days );

		$subject = sprintf(
			/* translators: 1: site name, 2: number of days covered. */
			_n(
				'%1$s — stock alert report (last %2$d day)',
				'%1$s — stock alert report (last %2$d days)',
				$days,
				'wc-low-stock-alert'
			),
			get_bloginfo( 'name' ),
			$days
		);

		$body = $this->body( $stats, $days );

		// Wrapped in WooCommerce's own header/footer where available, so the
		// report inherits the store's email branding like every other message
		// this plugin sends.
		if ( function_exists( 'WC' ) && WC()->mailer() ) {
			$body = WC()->mailer()->wrap_message( __( 'Stock alert report', 'wc-low-stock-alert' ), $body );
		}

		$headers = array( 'Content-Type: text/html; charset=UTF-8' );

		/**
		 * Files to attach to the report. Anything returned is treated as a
		 * temporary file and removed once the mail has been handed over.
		 *
		 * @param string[] $files Absolute paths.
		 * @param int      $days  Range the report covers.
		 */
		$files = (array) apply_filters( 'lsaw_report_attachments', array(), $days );
		$sent  = wp_mail( $recipients, $subject, $body, $headers, $files );

		array_map( 'wp_delete_file', $files );

		if ( ! $sent ) {
			return new \WP_Error(
				'lsaw_report_failed',
				__( 'WordPress could not send the report.', 'wc-low-stock-alert' )
			);
		}

		update_option( self::LAST_SENT, time(), false );

		return true;
	}

	/**
	 * @param array $stats Log_Repository::stats() output.
	 * @param int   $days  Range covered.
	 * @return string
	 */
	private function body( array $stats, int $days ): string {
		$totals = array();

		foreach ( (array) ( $stats['totals'] ?? array() ) as $row ) {
			$totals[ (string) $row['status'] ] = (int) $row['c'];
		}

		$attempts = array_sum( $totals );

		$out = '<p>' . esc_html(
			sprintf(
				/* translators: %d: number of days covered. */
				_n( 'Activity over the last %d day.', 'Activity over the last %d days.', $days, 'wc-low-stock-alert' ),
				$days
			)
		) . '</p>';

		$out .= '<ul>';
		/* translators: %d: number of notifications attempted. */
		$out .= '<li>' . esc_html( sprintf( __( 'Notifications attempted: %d', 'wc-low-stock-alert' ), $attempts ) ) . '</li>';
		/* translators: %d: number delivered. */
		$out .= '<li>' . esc_html( sprintf( __( 'Delivered: %d', 'wc-low-stock-alert' ), $totals['sent'] ?? 0 ) ) . '</li>';
		/* translators: %d: number failed. */
		$out .= '<li>' . esc_html( sprintf( __( 'Failed: %d', 'wc-low-stock-alert' ), $totals['failed'] ?? 0 ) ) . '</li>';
		$out .= '</ul>';

		$top = (array) ( $stats['top_products'] ?? array() );

		if ( $top ) {
			$out .= '<h3>' . esc_html__( 'Most alerted products', 'wc-low-stock-alert' ) . '</h3><ol>';

			foreach ( $top as $product ) {
				$out .= '<li>' . esc_html( $product['name'] ) . ' — ' . esc_html(
					sprintf(
						/* translators: %d: number of alerts. */
						_n( '%d alert', '%d alerts', (int) $product['count'], 'wc-low-stock-alert' ),
						(int) $product['count']
					)
				) . '</li>';
			}

			$out .= '</ol>';
		} elseif ( ! $attempts ) {
			$out .= '<p>' . esc_html__( 'No alerts were sent in this period — nothing crossed its threshold.', 'wc-low-stock-alert' ) . '</p>';
		}

		return $out;
	}
}
