<?php
/**
 * Discord delivery module.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Addons\Modules;

use LSAW\Addons\Module_Addon;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class Discord_Addon extends Module_Addon {

	public function key(): string {
		return 'discord';
	}

	/**
	 * @return array<string,mixed>
	 */
	public function settings_schema(): array {
		return array(
			'title'  => __( 'Discord', 'wc-low-stock-alert' ),
			'blurb'  => __( 'Post stock alerts into a Discord channel with a channel webhook.', 'wc-low-stock-alert' ),
			'fields' => array(
				array(
					'key'         => 'webhook_url',
					'type'        => 'text',
					'label'       => __( 'Channel webhook URL', 'wc-low-stock-alert' ),
					'hint'        => __( 'Discord → Server settings → Integrations → Webhooks.', 'wc-low-stock-alert' ),
					'placeholder' => 'https://discord.com/api/webhooks/…',
					'value'       => (string) $this->setting( 'webhook_url' ),
				),
				array(
					'key'         => 'username',
					'type'        => 'text',
					'label'       => __( 'Bot name', 'wc-low-stock-alert' ),
					'hint'        => __( 'Overrides the webhook\'s own name. Leave empty for "Low Stock Alert".', 'wc-low-stock-alert' ),
					'placeholder' => __( 'Low Stock Alert', 'wc-low-stock-alert' ),
					'value'       => (string) $this->setting( 'username' ),
				),
			),
		);
	}
}
