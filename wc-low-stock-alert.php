<?php
/*
 * Plugin Name:       Low Stock Alert for WooCommerce
 * Plugin URI:        https://wordpress.org/plugins/wc-low-stock-alert/
 * Description:       Rule-based low-stock alerting for WooCommerce. Watch the products that matter, decide who hears about it, and see every notification that was sent.
 * Version:           3.0.0
 * Requires at least: 5.8
 * Requires PHP:      7.4
 * Author:            Tarikul
 * Author URI:        https://profiles.wordpress.org/tarikulalways/
 * License:           GPL v2 or later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       wc-low-stock-alert
 * Requires Plugins:  woocommerce
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'LSAW_PLUGIN_FILE', __FILE__ );
define( 'LSAW_PLUGIN_PATH', plugin_dir_path( __FILE__ ) );
define( 'LSAW_PLUGIN_URL', plugin_dir_url( __FILE__ ) );

/*
 * The cache-busting contract: this constant, package.json "version" and the
 * emitted assets/build/admin.{VERSION}.js|css filename must all match. Bump the
 * three together or the enqueued path resolves to a file webpack never wrote.
 */
define( 'LSAW_VERSION', '3.0.0' );

require_once LSAW_PLUGIN_PATH . 'includes/class-autoloader.php';
\LSAW\Autoloader::register();

require_once LSAW_PLUGIN_PATH . 'includes/freemius.php';

if ( lsaw_fs() ) {
	// The Pro add-on initializes itself on this.
	do_action( 'lsaw_fs_loaded' );

	// Freemius owns the uninstall hook once it is loaded.
	lsaw_fs()->add_action( 'after_uninstall', array( \LSAW\Install\Uninstaller::class, 'run' ) );
} else {
	register_uninstall_hook( __FILE__, array( \LSAW\Install\Uninstaller::class, 'run' ) );
}

/**
 * The single entitlement choke point.
 *
 * Free code calls this and never `defined( 'LSAW_PRO_VERSION' )` or a class
 * check — "Pro installed" is not the same thing as "Pro licensed", and
 * conflating them is how a lapsed licence keeps unlocking paid features. The
 * Pro plugin (or Freemius) filters this to the real entitlement.
 */
if ( ! function_exists( 'lsaw_pro_can_use_premium_code' ) ) {
	/**
	 * @return bool
	 */
	function lsaw_pro_can_use_premium_code(): bool {
		return (bool) apply_filters( 'lsaw_pro_can_use_premium_code', false );
	}
}

register_activation_hook( __FILE__, array( \LSAW\Plugin::class, 'activate' ) );
register_deactivation_hook( __FILE__, array( \LSAW\Plugin::class, 'deactivate' ) );

\LSAW\Plugin::instance();
