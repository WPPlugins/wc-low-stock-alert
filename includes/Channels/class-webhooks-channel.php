<?php
/**
 * Generic signed webhook delivery.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Channels;

use LSAW\Domain\Alerts\Alert_Context;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Webhooks_Channel extends Outbound_Webhook_Channel {

	public function id(): string {
		return 'webhooks';
	}

	public function label(): string {
		return __( 'Webhooks', 'wc-low-stock-alert' );
	}

	protected function endpoint(): string {
		return trim( (string) $this->setting( 'endpoint_url' ) );
	}

	/**
	 * @param Alert_Context $context Alert being delivered.
	 * @return array<string,mixed>
	 */
	protected function body( Alert_Context $context ): array {
		return array(
			'event'     => 'stock_alert',
			'site'      => home_url(),
			'timestamp' => gmdate( 'c' ),
			// The context's own frozen snapshot, so the payload carries exactly
			// what the log row carries and the two can be reconciled.
			'alert'     => $context->snapshot(),
		);
	}

	/**
	 * Sign the body so the receiver can prove it came from this store.
	 *
	 * The signature covers the exact bytes that are sent, which is why it is
	 * computed from the encoded body rather than from the array.
	 *
	 * @param string $body Encoded request body.
	 * @return array<string,string>
	 */
	protected function headers( string $body ): array {
		$secret = trim( (string) $this->setting( 'secret' ) );

		if ( '' === $secret ) {
			return array();
		}

		return array( 'X-LSAW-Signature' => 'sha256=' . hash_hmac( 'sha256', $body, $secret ) );
	}
}
