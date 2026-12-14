<?php
/**
 * The WordPress menu. WordPress owns navigation — the React app renders header
 * and content only, and never a second in-app sidebar.
 *
 * Every submenu points at the same screen with a different hash route, so a
 * click navigates client-side and wp-admin keeps its menu state.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Admin;

use LSAW\Support\Capabilities;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Menu {

	const SLUG = 'low-stock';

	/**
	 * Submenu definitions: slug suffix, label, and the hash route it opens.
	 *
	 * @return array<int,array{slug:string,label:string,route:string}>
	 */
	public static function items(): array {
		return array(
			array(
				'slug'  => self::SLUG,
				'label' => __( 'Dashboard', 'wc-low-stock-alert' ),
				'route' => '',
			),
			array(
				'slug'  => 'low-stock-rules',
				'label' => __( 'Alert Rules', 'wc-low-stock-alert' ),
				'route' => 'rules',
			),
			array(
				'slug'  => 'low-stock-notifications',
				'label' => __( 'Notifications', 'wc-low-stock-alert' ),
				'route' => 'notifications',
			),
			array(
				'slug'  => 'low-stock-logs',
				'label' => __( 'Notification Logs', 'wc-low-stock-alert' ),
				'route' => 'logs',
			),
			array(
				'slug'  => 'low-stock-products',
				'label' => __( 'Products', 'wc-low-stock-alert' ),
				'route' => 'products',
			),
			array(
				'slug'  => 'low-stock-reports',
				'label' => __( 'Reports', 'wc-low-stock-alert' ),
				'route' => 'reports',
			),
			array(
				// Not "-addons": Freemius registers its own page under that slug.
				'slug'  => 'low-stock-modules',
				'label' => __( 'Add-ons', 'wc-low-stock-alert' ),
				'route' => 'addons',
			),
			array(
				'slug'  => 'low-stock-settings',
				'label' => __( 'Settings', 'wc-low-stock-alert' ),
				'route' => 'settings',
			),
		);
	}

	/** @var Screen */
	private $screen;

	public function __construct( Screen $screen ) {
		$this->screen = $screen;
	}

	public function register() {
		add_action( 'admin_menu', array( $this, 'register_menu' ) );
		add_action( 'admin_enqueue_scripts', array( $this, 'style_icon' ) );
	}

	public function register_menu() {
		$cap = Capabilities::required();

		$parent = add_menu_page(
			esc_html__( 'Low Stock', 'wc-low-stock-alert' ),
			esc_html__( 'Low Stock Alert', 'wc-low-stock-alert' ),
			$cap,
			self::SLUG,
			array( $this->screen, 'render' ),
			$this->icon(),
			58
		);

		$this->screen->register_hook( $parent, '' );

		foreach ( self::items() as $index => $item ) {
			/*
			 * The first submenu deliberately reuses the PARENT slug.
			 * add_submenu_page() auto-inserts a link back to the parent as the
			 * first child unless the first registered submenu already claims
			 * that slug — which is where the duplicate "Low Stock Alert" entry
			 * came from. Claiming it here removes the duplicate and lets the
			 * landing screen be called "Dashboard".
			 */
			$hook = add_submenu_page(
				self::SLUG,
				esc_html( $item['label'] ),
				esc_html( $item['label'] ),
				$cap,
				$item['slug'],
				array( $this->screen, 'render' ),
				$index
			);

			$this->screen->register_hook( $hook, $item['route'] );
		}
	}

	/**
	 * The app header's mark in solid white. Loaded by URL: core repaints every
	 * fill in a data URI, which would destroy the mask the icon is cut with.
	 *
	 * @return string Icon URL, or a dashicon slug when the file is missing.
	 */
	private function icon(): string {
		if ( ! is_readable( LSAW_PLUGIN_PATH . 'assets/images/menu-icon.svg' ) ) {
			return 'dashicons-store';
		}

		return LSAW_PLUGIN_URL . 'assets/images/menu-icon.svg?ver=' . LSAW_VERSION;
	}

	/**
	 * The menu is on every admin page, so this cannot live in the app's own
	 * stylesheet. Core leaves image icons unsized and fades them; this one is meant
	 * to stay full white.
	 */
	public function style_icon() {
		wp_add_inline_style(
			'admin-menu',
			'#adminmenu .toplevel_page_' . self::SLUG . ' .wp-menu-image img{width:20px;height:20px;padding:7px 0 0;opacity:1;}'
		);
	}
}
