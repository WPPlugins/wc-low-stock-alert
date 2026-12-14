<?php
/**
 * One notification attempt — a single row of the alert log.
 *
 * Immutable snapshot semantics: the product name, SKU, threshold and rule name
 * are recorded as they were at send time. Stock moves on and products get
 * renamed; a log row must keep saying what actually happened.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Logging;

use LSAW\Domain\Alerts\Alert_Context;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class Log_Entry {

	/** @var array<string,mixed> */
	private $data;

	/**
	 * @param array<string,mixed> $data Row values.
	 */
	public function __construct( array $data = array() ) {
		$this->data = array_merge(
			array(
				'id'             => 0,
				'created_at'     => current_time( 'mysql' ),
				'product_id'     => 0,
				'product_name'   => '',
				'sku'            => '',
				'stock'          => 0,
				'threshold'      => 0,
				'rule_id'        => 0,
				'rule_name'      => '',
				'alert_type'     => '',
				'channel'        => 'email',
				'recipient'      => '',
				'status'         => 'pending',
				'trigger_source' => '',
				'error_message'  => null,
				'context'        => null,
			),
			$data
		);
	}

	/**
	 * Build a row from a dispatch outcome.
	 *
	 * @param Alert_Context   $context   The alert being delivered.
	 * @param string          $channel   Channel id.
	 * @param string          $recipient Resolved recipient.
	 * @param bool|\WP_Error  $result    Channel send result.
	 * @return self
	 */
	public static function from_context( Alert_Context $context, string $channel, string $recipient, $result ): self {
		$failed = is_wp_error( $result ) || false === $result;

		return new self(
			array(
				'created_at'     => current_time( 'mysql' ),
				'product_id'     => $context->product_id(),
				'product_name'   => $context->product_name(),
				'sku'            => $context->sku(),
				'stock'          => $context->stock(),
				'threshold'      => $context->threshold(),
				'rule_id'        => $context->rule_id(),
				'rule_name'      => $context->rule_name(),
				'alert_type'     => $context->state(),
				'channel'        => $channel,
				'recipient'      => $recipient,
				'status'         => $failed ? 'failed' : 'sent',
				'trigger_source' => $context->source(),
				'error_message'  => is_wp_error( $result ) ? $result->get_error_message() : null,
				'context'        => wp_json_encode( $context->snapshot() ),
			)
		);
	}

	/**
	 * @param string $key     Field name.
	 * @param mixed  $fallback Fallback.
	 * @return mixed
	 */
	public function get( string $key, $fallback = null ) {
		return $this->data[ $key ] ?? $fallback;
	}

	/**
	 * @return array<string,mixed>
	 */
	public function to_array(): array {
		return $this->data;
	}

	/**
	 * Shape for the REST response and the log drawer.
	 *
	 * @return array<string,mixed>
	 */
	public function to_rest(): array {
		$context = $this->data['context'];

		if ( is_string( $context ) && '' !== $context ) {
			$decoded = json_decode( $context, true );
			$context = is_array( $decoded ) ? $decoded : null;
		}

		return array(
			'id'             => (int) $this->data['id'],
			'created_at'     => (string) $this->data['created_at'],
			'product_id'     => (int) $this->data['product_id'],
			'product_name'   => (string) $this->data['product_name'],
			'sku'            => (string) $this->data['sku'],
			'stock'          => (int) $this->data['stock'],
			'threshold'      => (int) $this->data['threshold'],
			'rule_id'        => (int) $this->data['rule_id'],
			'rule_name'      => (string) $this->data['rule_name'],
			'alert_type'     => (string) $this->data['alert_type'],
			'channel'        => (string) $this->data['channel'],
			'recipient'      => (string) $this->data['recipient'],
			'status'         => (string) $this->data['status'],
			'trigger_source' => (string) $this->data['trigger_source'],
			'error_message'  => null === $this->data['error_message'] ? '' : (string) $this->data['error_message'],
			'context'        => is_array( $context ) ? $context : null,
		);
	}
}
