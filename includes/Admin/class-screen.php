<?php
/**
 * Which admin screens belong to the app, what they render, and which route each
 * one opens on.
 *
 * Screen hook suffixes are never hardcoded: WordPress builds a submenu's hook
 * from sanitize_title() of the TRANSLATED parent menu title, so the literal
 * string differs per locale. Capturing the return value of add_submenu_page()
 * is the only locale-safe way to identify our screens.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Admin;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Screen {

	/** @var array<string,string> hook suffix => route name */
	private $hooks = array();

	public function register() {
		add_filter( 'admin_body_class', array( $this, 'body_class' ) );
	}

	/**
	 * @param string|false $hook  Hook suffix from add_menu_page/add_submenu_page.
	 * @param string       $route Route the screen opens on.
	 */
	public function register_hook( $hook, string $route ) {
		if ( is_string( $hook ) && '' !== $hook ) {
			$this->hooks[ $hook ] = $route;
		}
	}

	/**
	 * @param string $hook Screen hook suffix.
	 * @return bool
	 */
	public function is_app_screen( string $hook ): bool {
		return '' !== $hook && isset( $this->hooks[ $hook ] );
	}

	/**
	 * Route the app opens on when the URL carries no hash — that is, the
	 * submenu item the user actually clicked. Client-side navigation always
	 * sets a hash, so this only applies on entry.
	 *
	 * @param string $hook Screen hook suffix.
	 * @return string
	 */
	public function initial_route( string $hook ): string {
		return $this->hooks[ $hook ] ?? '';
	}

	/**
	 * @param string $classes Space-separated body classes.
	 * @return string
	 */
	public function body_class( $classes ) {
		$hook = isset( $GLOBALS['hook_suffix'] ) ? (string) $GLOBALS['hook_suffix'] : '';

		if ( $this->is_app_screen( $hook ) ) {
			$classes .= ' lsaw-app-screen';
		}

		return $classes;
	}

	/**
	 * The single mount node. Deliberately not wrapped in `.wrap`: the app
	 * header is full-bleed and `.wrap`'s margins would inset it from the admin
	 * sidebar.
	 */
	public function render() {
		echo '<div id="lsaw-app"></div>';
	}
}
