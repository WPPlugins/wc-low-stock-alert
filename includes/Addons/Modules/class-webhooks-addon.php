<?php
/**
 * Generic outbound webhook module.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Addons\Modules;

use LSAW\Addons\Module_Addon;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class Webhooks_Addon extends Module_Addon {

	public function key(): string {
		return 'webhooks';
	}

	/**
	 * @return array<string,mixed>
	 */
	public function settings_schema(): array {
		return array(
			'title'  => __( 'Webhooks', 'wc-low-stock-alert' ),
			'blurb'  => __( 'POST a JSON payload to any endpoint when an alert fires.', 'wc-low-stock-alert' ),
			'fields' => array(
				array(
					'key'         => 'endpoint_url',
					'type'        => 'text',
					'label'       => __( 'Endpoint URL', 'wc-low-stock-alert' ),
					'hint'        => __( 'Receives a POST with a JSON body. Must be https on a live store.', 'wc-low-stock-alert' ),
					'placeholder' => 'https://example.com/hooks/low-stock',
					'value'       => (string) $this->setting( 'endpoint_url' ),
				),
				array(
					'key'         => 'secret',
					'type'        => 'text',
					'label'       => __( 'Signing secret', 'wc-low-stock-alert' ),
					'hint'        => __( 'Optional. When set, each request carries X-LSAW-Signature: sha256=… so your endpoint can verify the payload came from this store.', 'wc-low-stock-alert' ),
					'placeholder' => '',
					'value'       => (string) $this->setting( 'secret' ),
				),
			),
		);
	}
}
