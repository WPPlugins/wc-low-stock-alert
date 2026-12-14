<?php
/**
 * Freemius: the parent product.
 *
 * The SDK is loaded only once the product id and public key are filled in, so an
 * unconfigured build behaves exactly as it did without it. Both values are
 * public. The secret key never belongs in this repository.
 *
 * @package WC_Low_Stock_Alert
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/*
 * From the Freemius dashboard. wp-config.php may define any of them first, which
 * is how a test account is tried without editing this file.
 */
foreach (
	array(
		'LSAW_FS_ID'             => '48438',
		'LSAW_FS_PUBLIC_KEY'     => 'pk_d92b488189bfc87a33ef1de132c50',
		'LSAW_FS_PRO_ID'         => '48440',
		'LSAW_FS_PRICING_SINGLE' => '134440',
		'LSAW_FS_PRICING_GROWTH' => '134441',
		'LSAW_FS_PRICING_AGENCY' => '134442',
	) as $lsaw_constant => $lsaw_value
) {
	if ( ! defined( $lsaw_constant ) ) {
		define( $lsaw_constant, $lsaw_value );
	}
}
unset( $lsaw_constant, $lsaw_value );

if ( ! function_exists( 'lsaw_fs' ) ) {
	/**
	 * @return \Freemius|null Null while unconfigured.
	 */
	function lsaw_fs() {
		global $lsaw_fs;

		if ( ! LSAW_FS_ID || ! LSAW_FS_PUBLIC_KEY ) {
			return null;
		}

		if ( ! isset( $lsaw_fs ) ) {
			require_once LSAW_PLUGIN_PATH . 'freemius/start.php';

			$lsaw_fs = fs_dynamic_init(
				array(
					'id'             => LSAW_FS_ID,
					'slug'           => 'wc-low-stock-alert',
					'type'           => 'plugin',
					'public_key'     => LSAW_FS_PUBLIC_KEY,
					'is_premium'     => false,
					'has_addons'     => true,
					'has_paid_plans' => false,
					'menu'           => array(
						'slug'    => 'low-stock',
						'addons'  => false,
						'contact' => false,
						'support' => false,
					),
				)
			);
		}

		return $lsaw_fs;
	}
}

if ( ! function_exists( 'lsaw_checkout_urls' ) ) {
	/**
	 * In-dashboard checkout links for the Pro add-on, one per plan card.
	 *
	 * @return array<string,string> Empty until Freemius is configured.
	 */
	function lsaw_checkout_urls(): array {
		$fs = lsaw_fs();

		// The SDK serves its checkout page to administrators only; anyone else
		// would land on "not allowed", so they get the ordinary upgrade link.
		if ( ! $fs || ! LSAW_FS_PRO_ID || ! current_user_can( 'manage_options' ) ) {
			return array();
		}

		$urls = array();

		foreach (
			array(
				'single' => LSAW_FS_PRICING_SINGLE,
				'growth' => LSAW_FS_PRICING_GROWTH,
				'agency' => LSAW_FS_PRICING_AGENCY,
			) as $plan => $pricing_id
		) {
			if ( $pricing_id ) {
				$urls[ $plan ] = $fs->addon_checkout_url( LSAW_FS_PRO_ID, $pricing_id );
			}
		}

		return $urls;
	}
}
