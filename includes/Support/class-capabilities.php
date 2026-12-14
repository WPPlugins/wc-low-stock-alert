<?php
/**
 * The one place the required capability is named.
 *
 * The plugin previously used `manage_options` everywhere, which locked shop
 * managers out of screens they are the intended audience for. The design
 * specifies `manage_woocommerce`.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Support;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class Capabilities {

	/**
	 * @return string Capability required to view or change anything in the plugin.
	 */
	public static function required(): string {
		/**
		 * Filter the capability that gates every plugin screen and REST route.
		 *
		 * @param string $capability
		 */
		return (string) apply_filters( 'lsaw_required_capability', 'manage_woocommerce' );
	}

	public static function can_manage(): bool {
		return current_user_can( self::required() );
	}
}
