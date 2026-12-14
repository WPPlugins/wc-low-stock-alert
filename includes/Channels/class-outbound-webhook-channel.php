<?php
/**
 * Shared behaviour for the channels that deliver by POSTing JSON to a URL.
 *
 * Slack, Discord and the generic webhook differ only in their endpoint setting
 * and their payload shape, so everything else — availability, the request, and
 * turning a transport or HTTP failure into a WP_Error the Logs drawer can show
 * — lives here once.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Channels;

use LSAW\Domain\Alerts\Alert_Context;
use LSAW\Support\Options;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

abstract class Outbound_Webhook_Channel implements Broadcast_Channel {

	/** Seconds to wait on the remote endpoint. */
	const TIMEOUT = 10;

	/** Characters of an error body kept for the log row. */
	const ERROR_EXCERPT = 200;

	/**
	 * The channel id doubles as the add-on key, so one lookup answers both
	 * "is this module switched on" and "where are its settings".
	 */
	abstract public function id(): string;

	/**
	 * @return string Configured destination URL, '' when unset.
	 */
	abstract protected function endpoint(): string;

	/**
	 * @param Alert_Context $context Alert being delivered.
	 * @return array<string,mixed> Payload to JSON-encode.
	 */
	abstract protected function body( Alert_Context $context ): array;

	/**
	 * Extra request headers. The generic webhook adds its signature here.
	 *
	 * @param string $body Encoded request body.
	 * @return array<string,string>
	 */
	protected function headers( string $body ): array {
		return array();
	}

	/**
	 * Deliverable only when its module is switched on AND it has somewhere to
	 * post. Reads the raw option rather than Addon_Registry, which would make
	 * the channel registry depend on the addon registry in both directions.
	 */
	public function is_available(): bool {
		return in_array( $this->id(), Options::active_addons(), true ) && '' !== $this->endpoint();
	}

	public function target(): string {
		$host = wp_parse_url( $this->endpoint(), PHP_URL_HOST );

		return $host ? $this->label() . ' (' . $host . ')' : $this->label();
	}

	/**
	 * @param string $name    Setting key.
	 * @param mixed  $fallback Returned when unset.
	 * @return mixed
	 */
	protected function setting( string $name, $fallback = '' ) {
		$settings = Options::addon_settings( $this->id() );

		return $settings[ $name ] ?? $fallback;
	}

	/**
	 * @param Alert_Context $context   Alert being delivered.
	 * @param string        $recipient Ignored — a broadcast channel has one
	 *                                 destination, set in its own settings.
	 * @return bool|\WP_Error
	 */
	public function send( Alert_Context $context, string $recipient ) {
		$url = $this->endpoint();

		if ( '' === $url ) {
			return new \WP_Error(
				'lsaw_channel_unconfigured',
				/* translators: %s: channel name. */
				sprintf( __( '%s has no destination URL set.', 'wc-low-stock-alert' ), $this->label() )
			);
		}

		$body = (string) wp_json_encode( $this->body( $context ) );

		// The safe variant refuses private and loopback addresses, redirects
		// included: the response body ends up in the log for anyone to read.
		$response = wp_safe_remote_post(
			$url,
			array(
				'timeout' => self::TIMEOUT,
				'headers' => array_merge( array( 'Content-Type' => 'application/json' ), $this->headers( $body ) ),
				'body'    => $body,
			)
		);

		if ( is_wp_error( $response ) ) {
			return $response;
		}

		$code = (int) wp_remote_retrieve_response_code( $response );

		if ( $code < 200 || $code > 299 ) {
			return new \WP_Error(
				'lsaw_channel_http_error',
				sprintf(
					/* translators: 1: channel name, 2: HTTP status code, 3: response body excerpt. */
					__( '%1$s returned HTTP %2$d: %3$s', 'wc-low-stock-alert' ),
					$this->label(),
					$code,
					// Providers put the actual reason in the body — Slack says
					// "no_service" for a revoked webhook — so keep enough of it
					// to be actionable without bloating the log row.
					substr( (string) wp_remote_retrieve_body( $response ), 0, self::ERROR_EXCERPT )
				)
			);
		}

		return true;
	}
}
