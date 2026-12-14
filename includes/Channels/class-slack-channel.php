<?php
/**
 * Slack incoming-webhook delivery.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Channels;

use LSAW\Domain\Alerts\Alert_Context;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Slack_Channel extends Outbound_Webhook_Channel {

	public function id(): string {
		return 'slack';
	}

	public function label(): string {
		return __( 'Slack', 'wc-low-stock-alert' );
	}

	protected function endpoint(): string {
		return trim( (string) $this->setting( 'webhook_url' ) );
	}

	/**
	 * @param Alert_Context $context Alert being delivered.
	 * @return array<string,mixed>
	 */
	protected function body( Alert_Context $context ): array {
		$headline = sprintf( '%s: %s', $context->state_label(), $context->product_name() );

		return array(
			'username' => (string) ( $this->setting( 'username' ) ? $this->setting( 'username' ) : __( 'Low Stock Alert', 'wc-low-stock-alert' ) ),
			// `text` is the notification preview and the fallback for clients
			// that cannot render blocks. Slack rejects a payload without it.
			'text'     => $headline,
			'blocks'   => array(
				array(
					'type' => 'section',
					'text' => array(
						'type' => 'mrkdwn',
						'text' => '*' . $headline . '*',
					),
				),
				array(
					'type'   => 'section',
					'fields' => array(
						$this->field( __( 'SKU', 'wc-low-stock-alert' ), $context->sku() ),
						$this->field( __( 'Stock', 'wc-low-stock-alert' ), (string) $context->stock() ),
						$this->field( __( 'Threshold', 'wc-low-stock-alert' ), (string) $context->threshold() ),
						$this->field( __( 'Rule', 'wc-low-stock-alert' ), $context->rule_name() ),
					),
				),
			),
		);
	}

	/**
	 * Slack rejects a field whose text is empty, so a product with no SKU has
	 * to render as a dash rather than as nothing.
	 *
	 * @param string $label Field label.
	 * @param string $value Field value.
	 * @return array<string,string>
	 */
	private function field( string $label, string $value ): array {
		return array(
			'type' => 'mrkdwn',
			'text' => '*' . $label . "*\n" . ( '' !== trim( $value ) ? $value : '—' ),
		);
	}
}
