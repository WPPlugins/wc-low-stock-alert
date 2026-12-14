<?php
/**
 * Discord channel-webhook delivery.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Channels;

use LSAW\Domain\Alerts\Alert_Context;
use LSAW\Domain\Stock\State_Classifier;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Discord_Channel extends Outbound_Webhook_Channel {

	/** Embed stripe colours, so out-of-stock reads differently at a glance. */
	const COLOURS = array(
		State_Classifier::OUT_OF_STOCK  => 0xE0_1E_5A,
		State_Classifier::LOW_STOCK     => 0xF2_99_0B,
		State_Classifier::ON_BACKORDER  => 0x94_6C_00,
		State_Classifier::BACK_IN_STOCK => 0x2E_A0_43,
	);

	public function id(): string {
		return 'discord';
	}

	public function label(): string {
		return __( 'Discord', 'wc-low-stock-alert' );
	}

	protected function endpoint(): string {
		return trim( (string) $this->setting( 'webhook_url' ) );
	}

	/**
	 * @param Alert_Context $context Alert being delivered.
	 * @return array<string,mixed>
	 */
	protected function body( Alert_Context $context ): array {
		$embed = array(
			'title'     => sprintf( '%s: %s', $context->state_label(), $context->product_name() ),
			'color'     => self::COLOURS[ $context->state() ] ?? 0x64_74_8B,
			'fields'    => array(
				$this->field( __( 'SKU', 'wc-low-stock-alert' ), $context->sku(), true ),
				$this->field( __( 'Stock', 'wc-low-stock-alert' ), (string) $context->stock(), true ),
				$this->field( __( 'Threshold', 'wc-low-stock-alert' ), (string) $context->threshold(), true ),
				$this->field( __( 'Rule', 'wc-low-stock-alert' ), $context->rule_name(), false ),
			),
			'timestamp' => gmdate( 'c' ),
		);

		// Discord rejects the whole embed if `url` is present but not a valid
		// URL, and get_edit_post_link() returns '' for a deleted product.
		$edit_url = (string) get_edit_post_link( $context->product_id(), '' );

		if ( '' !== $edit_url ) {
			$embed['url'] = $edit_url;
		}

		return array(
			'username' => (string) ( $this->setting( 'username' ) ? $this->setting( 'username' ) : __( 'Low Stock Alert', 'wc-low-stock-alert' ) ),
			'embeds'   => array( $embed ),
		);
	}

	/**
	 * @param string $name   Field name.
	 * @param string $value  Field value; Discord rejects an empty one.
	 * @param bool   $inline Whether to lay the field out inline.
	 * @return array<string,mixed>
	 */
	private function field( string $name, string $value, bool $inline ): array {
		return array(
			'name'   => $name,
			'value'  => '' !== trim( $value ) ? $value : '—',
			'inline' => $inline,
		);
	}
}
