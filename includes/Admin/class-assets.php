<?php
/**
 * Enqueues the React bundle and publishes the one bootstrap global it reads.
 *
 * `LSAWGlobal` keeps every key the shipped 2.x bundle already reads — removing
 * one breaks that build — and gains the keys the new screens need.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Admin;

use LSAW\Addons\Addon_Registry;
use LSAW\Channels\Channel_Registry;
use LSAW\Rest\Rest_Controller;
use LSAW\Rest\Settings_Controller;
use LSAW\Support\Capabilities;
use LSAW\Support\Options;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Assets {

	const HANDLE = 'lsaw-admin';

	/** @var Screen */
	private $screen;

	/** @var Addon_Registry */
	private $addons;

	/** @var Channel_Registry */
	private $channels;

	public function __construct( Screen $screen, Addon_Registry $addons, Channel_Registry $channels ) {
		$this->screen   = $screen;
		$this->addons   = $addons;
		$this->channels = $channels;
	}

	public function register() {
		add_action( 'admin_enqueue_scripts', array( $this, 'enqueue' ) );
	}

	/**
	 * @param string $hook Current admin screen hook suffix.
	 */
	public function enqueue( $hook ) {
		if ( ! $this->screen->is_app_screen( (string) $hook ) ) {
			return;
		}

		$js_rel     = 'assets/build/admin.' . LSAW_VERSION . '.js';
		$css_rel    = 'assets/build/admin.' . LSAW_VERSION . '.css';
		$asset_file = LSAW_PLUGIN_PATH . 'assets/build/admin.' . LSAW_VERSION . '.asset.php';

		// wp-scripts emits an .asset.php beside the bundle with the real
		// dependency array and content hash. Fall back to sane defaults when
		// the build has not run yet.
		$asset = file_exists( $asset_file )
			? require $asset_file
			: array(
				'dependencies' => array( 'react', 'react-dom', 'wp-i18n', 'wp-components' ),
				'version'      => LSAW_VERSION,
			);

		wp_enqueue_script(
			self::HANDLE,
			LSAW_PLUGIN_URL . $js_rel,
			$asset['dependencies'],
			$asset['version'],
			true
		);

		if ( file_exists( LSAW_PLUGIN_PATH . $css_rel ) ) {
			wp_enqueue_style( self::HANDLE, LSAW_PLUGIN_URL . $css_rel, array(), $asset['version'] );
		}

		wp_set_script_translations( self::HANDLE, 'wc-low-stock-alert' );

		wp_localize_script( self::HANDLE, 'LSAWGlobal', $this->bootstrap( (string) $hook ) );
	}

	/**
	 * @param string $hook Current screen hook suffix.
	 * @return array<string,mixed>
	 */
	private function bootstrap( string $hook ): array {
		return array(
			// Keys the 2.x bundle already reads — do not remove any of them.
			'rest_url'       => esc_url_raw( rest_url() ),
			'rest_namespace' => Rest_Controller::REST_NAMESPACE,
			'nonce'          => wp_create_nonce( 'wp_rest' ),
			'ajax_url'       => admin_url( 'admin-ajax.php' ),
			'images_url'     => esc_url_raw( LSAW_PLUGIN_URL . 'assets/images/' ),
			'settings'       => Settings_Controller::get_data(),
			'version'        => LSAW_VERSION,
			'logs_url'       => admin_url( 'admin.php?page=low-stock-logs' ),
			'initial_route'  => $this->screen->initial_route( $hook ),
			'pro_active'     => lsaw_pro_can_use_premium_code(),
			/*
			 * A public store page for users the in-dashboard checkout below is
			 * not served to. Empty by default: the WordPress.org listing it
			 * used to be sells nothing, so the pricing screen says who can buy
			 * instead of linking there.
			 */
			'upgrade_url'    => esc_url_raw( (string) apply_filters( 'lsaw_upgrade_url', '' ) ),

			'checkout_urls'  => lsaw_checkout_urls(),

			// New in 3.0.0.
			'capabilities'   => array( 'manage' => Capabilities::can_manage() ),
			'active_addons'  => $this->addons->active(),
			'addons'         => $this->addons->to_rest(),
			'channels'       => $this->channels->to_rest(),
			'license'        => Options::license(),
			'roles'          => $this->role_labels(),
			'admin_url'      => admin_url( 'admin.php' ),
			'menu_slug'      => Menu::SLUG,
			// Slug → route for every submenu, so the app can point wp-admin's
			// own menu at hash routes instead of letting each item reload the
			// page. PHP stays the single source of truth for the mapping.
			'menu_items'     => array_map(
				static function ( array $item ): array {
					return array(
						'slug'  => $item['slug'],
						'route' => $item['route'],
					);
				},
				Menu::items()
			),
			'theme'          => Settings_Controller::current_theme(),
			'currency'       => function_exists( 'get_woocommerce_currency_symbol' ) ? get_woocommerce_currency_symbol() : '',
			'currency_code'  => function_exists( 'get_woocommerce_currency' ) ? get_woocommerce_currency() : '',
			'date_format'    => (string) get_option( 'date_format' ),
			'time_format'    => (string) get_option( 'time_format' ),
		);
	}

	/**
	 * @return array<string,string> Role slug => translated label.
	 */
	private function role_labels(): array {
		if ( ! function_exists( 'get_editable_roles' ) ) {
			require_once ABSPATH . 'wp-admin/includes/user.php';
		}

		$out = array();

		foreach ( get_editable_roles() as $slug => $role ) {
			$out[ $slug ] = translate_user_role( $role['name'] );
		}

		return $out;
	}
}
