<?php
/**
 * Slack delivery module.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Addons\Modules;

use LSAW\Addons\Module_Addon;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class Slack_Addon extends Module_Addon {

	public function key(): string {
		return 'slack';
	}

	/**
	 * @return array<string,mixed>
	 */
	public function settings_schema(): array {
		return array(
			'title'  => __( 'Slack', 'wc-low-stock-alert' ),
			'blurb'  => __( 'Post stock alerts into a Slack channel with an incoming webhook.', 'wc-low-stock-alert' ),
			'fields' => array(
				array(
					'key'         => 'webhook_url',
					'type'        => 'text',
					'label'       => __( 'Incoming webhook URL', 'wc-low-stock-alert' ),
					'hint'        => __( 'Slack → Apps → Incoming Webhooks. The channel is chosen when you create the webhook.', 'wc-low-stock-alert' ),
					'placeholder' => 'https://hooks.slack.com/services/…',
					'value'       => (string) $this->setting( 'webhook_url' ),
				),
				array(
					'key'         => 'username',
					'type'        => 'text',
					'label'       => __( 'Bot name', 'wc-low-stock-alert' ),
					'hint'        => __( 'Shown as the sender in Slack. Leave empty for "Low Stock Alert".', 'wc-low-stock-alert' ),
					'placeholder' => __( 'Low Stock Alert', 'wc-low-stock-alert' ),
					'value'       => (string) $this->setting( 'username' ),
				),
			),
		);
	}
}
