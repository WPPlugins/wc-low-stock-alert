<?php
/**
 * The published add-on catalogue.
 *
 * Copy only — the modules themselves live in the Pro plugin. This exists so the
 * free Add-ons screen shows what the product offers instead of an empty state,
 * and so a store owner can see what upgrading buys before paying for it.
 *
 * Each Pro-only entry also carries a `preview` schema: the field list its real
 * settings form renders, as copy. `Catalog_Addon` hands that back from
 * settings_schema(), so the free build can draw the actual form — labels, hints
 * and defaults — disabled, rather than describing it in three bullets. It is
 * held here and not behind a Pro filter for one reason: the preview must render
 * when the Pro plugin is absent, which is precisely when no Pro filter runs.
 *
 * KEEP IN SYNC with the Pro plugin's addon classes: an entry here and its real
 * module share a key, and the registry replaces this entry with the real one
 * whenever Pro is installed. Divergent copy between the two is a cosmetic bug
 * (the card text changes on install), never a functional one.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Addons;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class Addon_Catalog {

	/**
	 * @return Catalog_Addon[] Keyed by addon key.
	 */
	public static function entries(): array {
		$out = array();

		foreach ( self::data() as $entry ) {
			$out[ $entry['key'] ] = new Catalog_Addon( $entry );
		}

		return $out;
	}

	/**
	 * One catalogue entry's copy, so a shipped Module_Addon can reuse it rather
	 * than restating its own name and description.
	 *
	 * @param string $key Addon key.
	 * @return array<string,mixed> Empty when the key is not catalogued.
	 */
	public static function entry( string $key ): array {
		foreach ( self::data() as $entry ) {
			if ( $key === $entry['key'] ) {
				return $entry;
			}
		}

		return array();
	}

	/**
	 * @return array<int,array<string,mixed>>
	 */
	private static function data(): array {
		return array(
			array(
				'key'          => 'slack',
				'name'         => __( 'Slack', 'wc-low-stock-alert' ),
				'description'  => __( 'Send low-stock alerts directly to a Slack channel.', 'wc-low-stock-alert' ),
				'bullets'      => array(
					__( 'Incoming-webhook delivery', 'wc-low-stock-alert' ),
					__( 'Custom bot name', 'wc-low-stock-alert' ),
					__( 'Runs alongside email, not instead of it', 'wc-low-stock-alert' ),
				),
				'requires_pro' => false,
				'depends_on'   => array(),
			),
			array(
				'key'          => 'discord',
				'name'         => __( 'Discord', 'wc-low-stock-alert' ),
				'description'  => __( 'Send inventory alerts to your Discord channels.', 'wc-low-stock-alert' ),
				'bullets'      => array(
					__( 'Channel webhooks', 'wc-low-stock-alert' ),
					__( 'Custom bot name', 'wc-low-stock-alert' ),
					__( 'Rich embed with SKU, stock and rule', 'wc-low-stock-alert' ),
				),
				'requires_pro' => false,
				'depends_on'   => array(),
			),
			array(
				'key'          => 'twilio',
				'name'         => __( 'Twilio SMS', 'wc-low-stock-alert' ),
				'description'  => __( 'Text the person on shift when stock hits zero.', 'wc-low-stock-alert' ),
				'bullets'      => array(
					__( 'SMS via your own Twilio account', 'wc-low-stock-alert' ),
					__( 'Out-of-stock only by default', 'wc-low-stock-alert' ),
					__( 'Multiple recipient numbers', 'wc-low-stock-alert' ),
				),
				'requires_pro' => true,
				'depends_on'   => array(),
				'preview'      => array(
					'title'  => __( 'Twilio SMS', 'wc-low-stock-alert' ),
					'blurb'  => __( 'Credentials and recipients for SMS alerts.', 'wc-low-stock-alert' ),
					'fields' => array(
						array(
							'type'  => 'text',
							'key'   => 'account_sid',
							'label' => __( 'Account SID', 'wc-low-stock-alert' ),
							'value' => '',
							'hint'  => '',
						),
						array(
							'type'  => 'password',
							'key'   => 'auth_token',
							'label' => __( 'Auth token', 'wc-low-stock-alert' ),
							'value' => '',
							'hint'  => '',
						),
						array(
							'type'  => 'text',
							'key'   => 'from_number',
							'label' => __( 'From number', 'wc-low-stock-alert' ),
							'value' => '',
							'hint'  => '',
						),
						array(
							'type'  => 'text',
							'key'   => 'to_numbers',
							'label' => __( 'To numbers', 'wc-low-stock-alert' ),
							'value' => '',
							'hint'  => __( 'Comma-separated. Twilio charges per message sent.', 'wc-low-stock-alert' ),
						),
						array(
							'type'  => 'toggle',
							'key'   => 'out_of_stock_only',
							'label' => __( 'Out-of-stock only', 'wc-low-stock-alert' ),
							'value' => true,
							'hint'  => __( 'Recommended — low-stock SMS gets noisy fast, and a muted phone helps nobody.', 'wc-low-stock-alert' ),
						),
					),
				),
			),
			array(
				'key'          => 'webhooks',
				'name'         => __( 'Webhooks', 'wc-low-stock-alert' ),
				'description'  => __( 'Connect Low Stock Alert with any external system.', 'wc-low-stock-alert' ),
				'bullets'      => array(
					__( 'Structured JSON payloads', 'wc-low-stock-alert' ),
					__( 'Signed with a shared secret', 'wc-low-stock-alert' ),
					__( 'Retry a failed delivery from the log', 'wc-low-stock-alert' ),
				),
				'requires_pro' => false,
				'depends_on'   => array(),
			),
			array(
				'key'          => 'webhook-events',
				'name'         => __( 'Custom Webhook Events', 'wc-low-stock-alert' ),
				'description'  => __( 'Choose exactly which stock events fire a payload.', 'wc-low-stock-alert' ),
				'bullets'      => array(
					__( 'Per-event toggles', 'wc-low-stock-alert' ),
					__( 'Cuts payload volume on busy stores', 'wc-low-stock-alert' ),
					__( 'Requires the Webhooks addon', 'wc-low-stock-alert' ),
				),
				'requires_pro' => true,
				'depends_on'   => array( 'webhooks' ),
				'preview'      => array(
					'title'  => __( 'Webhook Events', 'wc-low-stock-alert' ),
					'blurb'  => __( 'Pick the events that fire a webhook.', 'wc-low-stock-alert' ),
					'fields' => array(
						array(
							'type'  => 'toggle',
							'key'   => 'low_stock',
							'label' => __( 'Low stock reached', 'wc-low-stock-alert' ),
							'value' => true,
							'hint'  => '',
						),
						array(
							'type'  => 'toggle',
							'key'   => 'out_of_stock',
							'label' => __( 'Out of stock', 'wc-low-stock-alert' ),
							'value' => true,
							'hint'  => '',
						),
						array(
							'type'  => 'toggle',
							'key'   => 'back_in_stock',
							'label' => __( 'Back in stock', 'wc-low-stock-alert' ),
							'value' => true,
							'hint'  => '',
						),
						array(
							'type'  => 'toggle',
							'key'   => 'on_backorder',
							'label' => __( 'Backorder started', 'wc-low-stock-alert' ),
							'value' => false,
							'hint'  => '',
						),
					),
				),
			),
			array(
				'key'          => 'reports',
				'name'         => __( 'Reports & Analytics', 'wc-low-stock-alert' ),
				'description'  => __( 'Scheduled stock reports and alert trend analysis.', 'wc-low-stock-alert' ),
				'bullets'      => array(
					__( 'Daily and weekly reports', 'wc-low-stock-alert' ),
					__( 'Stock and alert trends', 'wc-low-stock-alert' ),
					__( 'Scheduled email delivery', 'wc-low-stock-alert' ),
				),
				'requires_pro' => false,
				'depends_on'   => array(),
			),
			array(
				'key'          => 'warehouse',
				'name'         => __( 'Multi-warehouse', 'wc-low-stock-alert' ),
				'description'  => __( 'Track stock per location and alert the team responsible for each warehouse.', 'wc-low-stock-alert' ),
				'bullets'      => array(
					__( 'Per-location thresholds', 'wc-low-stock-alert' ),
					__( 'Location-scoped recipients', 'wc-low-stock-alert' ),
					__( 'Transfer suggestions', 'wc-low-stock-alert' ),
				),
				'requires_pro' => true,
				'depends_on'   => array(),
				'preview'      => array(
					'title'  => __( 'Multi-warehouse', 'wc-low-stock-alert' ),
					'blurb'  => __( 'Locations and who covers each one.', 'wc-low-stock-alert' ),
					'fields' => array(
						array(
							'type'  => 'toggle',
							'key'   => 'track_per_location',
							'label' => __( 'Track stock per location', 'wc-low-stock-alert' ),
							'value' => true,
							'hint'  => '',
						),
						array(
							'type'  => 'text',
							'key'   => 'locations',
							'label' => __( 'Locations', 'wc-low-stock-alert' ),
							'value' => '',
							'hint'  => __( 'Comma-separated. Stock is read per location from WooCommerce.', 'wc-low-stock-alert' ),
						),
						array(
							'type'  => 'text',
							'key'   => 'location_recipients',
							'label' => __( 'Location recipients', 'wc-low-stock-alert' ),
							'value' => '',
							'hint'  => __( 'One per line as location:email — for example Manchester:mcr@store.com', 'wc-low-stock-alert' ),
						),
						array(
							'type'  => 'toggle',
							'key'   => 'suggest_transfers',
							'label' => __( 'Suggest transfers', 'wc-low-stock-alert' ),
							'value' => true,
							'hint'  => __( 'Recommend moving stock from a location that has surplus.', 'wc-low-stock-alert' ),
						),
					),
				),
			),
		);
	}
}
