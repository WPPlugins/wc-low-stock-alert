<?php
/**
 * High-Performance Order Storage compatibility declaration.
 *
 * The plugin only ever touches order data through the WC CRUD objects handed to
 * it by core hooks — never $wpdb->posts or $wpdb->postmeta — so it is HPOS-safe.
 *
 * Must run on `before_woocommerce_init`, before WooCommerce evaluates plugin
 * compatibility, or wp-admin flags the plugin "Incompatible".
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Integrations;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class HPOS {

	public function register() {
		add_action( 'before_woocommerce_init', array( $this, 'declare_compatibility' ) );
	}

	public function declare_compatibility() {
		if ( class_exists( \Automattic\WooCommerce\Utilities\FeaturesUtil::class ) ) {
			\Automattic\WooCommerce\Utilities\FeaturesUtil::declare_compatibility(
				'custom_order_tables',
				LSAW_PLUGIN_FILE,
				true
			);
		}
	}
}
