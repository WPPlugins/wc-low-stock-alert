<?php
/**
 * Scheduled activity reports.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Addons\Modules;

use LSAW\Addons\Module_Addon;
use LSAW\Addons\Testable;
use LSAW\Logging\Log_Repository;
use LSAW\Reports\Report_Sender;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class Reports_Addon extends Module_Addon implements Testable {

	public function key(): string {
		return 'reports';
	}

	private function sender(): Report_Sender {
		return new Report_Sender( new Log_Repository() );
	}

	/**
	 * The event is scheduled DAILY whatever the chosen frequency; a weekly
	 * report is gated inside the handler. Encoding the frequency in the
	 * schedule instead would leave a store that switched daily→weekly on the
	 * old interval until it toggled the add-on off and on again.
	 */
	public function activate() {
		if ( ! wp_next_scheduled( Report_Sender::CRON_HOOK ) ) {
			wp_schedule_event( time() + HOUR_IN_SECONDS, 'daily', Report_Sender::CRON_HOOK );
		}
	}

	/**
	 * A cron event left pointing at a switched-off module is a wasted wake-up
	 * on every wp-cron run, so it is cleared here rather than left to expire.
	 */
	public function deactivate() {
		$timestamp = wp_next_scheduled( Report_Sender::CRON_HOOK );

		if ( $timestamp ) {
			wp_unschedule_event( $timestamp, Report_Sender::CRON_HOOK );
		}
	}

	/**
	 * "Send now" on the Reports screen lands here.
	 *
	 * @return array{ok:bool,message:string}
	 */
	public function run_test(): array {
		$result = $this->sender()->send();

		if ( is_wp_error( $result ) ) {
			return array(
				'ok'      => false,
				'message' => $result->get_error_message(),
			);
		}

		return array(
			'ok'      => true,
			'message' => sprintf(
				/* translators: %s: comma-separated recipient list. */
				__( 'Report sent to %s.', 'wc-low-stock-alert' ),
				implode( ', ', $this->sender()->recipients() )
			),
		);
	}

	/**
	 * @return array<string,mixed>
	 */
	public function settings_schema(): array {
		$schema = array(
			'title'  => __( 'Reports', 'wc-low-stock-alert' ),
			'blurb'  => __( 'How often the activity report goes out, and to whom.', 'wc-low-stock-alert' ),
			'fields' => array(
				array(
					'key'     => 'frequency',
					'type'    => 'select',
					'label'   => __( 'Frequency', 'wc-low-stock-alert' ),
					'hint'    => __( 'A report covers exactly its own interval, so consecutive reports never overlap.', 'wc-low-stock-alert' ),
					'options' => array(
						array(
							'value' => 'weekly',
							'label' => __( 'Weekly', 'wc-low-stock-alert' ),
						),
						array(
							'value' => 'daily',
							'label' => __( 'Daily', 'wc-low-stock-alert' ),
						),
					),
					'value'   => (string) $this->setting( 'frequency', 'weekly' ),
				),
				array(
					'key'         => 'send_to',
					'type'        => 'text',
					'label'       => __( 'Send to', 'wc-low-stock-alert' ),
					'hint'        => __( 'Comma-separated. Leave empty to use your configured alert recipients.', 'wc-low-stock-alert' ),
					'placeholder' => 'ops@example.com',
					'value'       => (string) $this->setting( 'send_to' ),
				),
			),
		);

		/**
		 * Add fields to the report settings form.
		 *
		 * @param array $schema Title, blurb and fields.
		 */
		return (array) apply_filters( 'lsaw_report_settings_schema', $schema );
	}
}
