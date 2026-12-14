<?php
/**
 * Typed access to every option the plugin owns.
 *
 * Storage follows the WordPress-native-first rule: all new settings live in ONE
 * grouped `lsaw_settings` row read as a whole, never queried by SQL. The three
 * legacy keys keep their original names — every existing install has data under
 * them, and renaming one silently disables that store's alerts.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Support;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class Options {

	/** Grouped option holding General / Email / Alerts, plus fixed advanced defaults. */
	const GROUP = 'lsaw_settings';

	/** Legacy keys — keep the names, read them through here. */
	const LEGACY_THRESHOLD = 'stock_threshold';
	const LEGACY_EMAILS    = 'lsaw_notification_emails';
	const LEGACY_ENABLED   = 'lsaw_alerts_enabled';

	const ACTIVE_ADDONS = 'lsaw_active_addons';
	const LICENSE       = 'lsaw_license';

	/**
	 * Defaults for the grouped option. Every key the REST layer accepts must
	 * appear here, or a partial save would drop it.
	 *
	 * @return array<string,mixed>
	 */
	public static function defaults(): array {
		return array(
			'general'  => array(
				'enabled'            => true,
				'default_threshold'  => 5,
				'default_recipients' => array(),
			),
			'email'    => array(
				'from_name'    => '',
				'from_address' => '',
				'subject'      => '{alert_type}: {product_name}',
				'message'      => '{product_name} is down to {stock} units.',
			),
			'alerts'   => array(
				'prevent_duplicates'  => true,
				'default_cooldown'    => 21600,
				'alert_back_in_stock' => false,
			),
			'advanced' => array(
				'logging_enabled'          => true,
				'log_retention_days'       => 30,
				'delete_data_on_uninstall' => false,
			),
			'roles'    => array(),
			'theme'    => 'light',
		);
	}

	/**
	 * The whole grouped option, merged over the defaults.
	 *
	 * @return array<string,mixed>
	 */
	public static function group(): array {
		$stored = get_option( self::GROUP, array() );
		$stored = is_array( $stored ) ? $stored : array();

		$merged = self::defaults();
		foreach ( $merged as $section => $values ) {
			if ( ! isset( $stored[ $section ] ) ) {
				continue;
			}
			$merged[ $section ] = is_array( $values )
				? array_merge( $values, (array) $stored[ $section ] )
				: $stored[ $section ];
		}

		return $merged;
	}

	/**
	 * Read one value by dot path, e.g. `advanced.log_retention_days`.
	 *
	 * @param string $path    Dot-separated path into the grouped option.
	 * @param mixed  $fallback Returned when the path is absent.
	 * @return mixed
	 */
	public static function get( string $path, $fallback = null ) {
		$value = self::group();

		foreach ( explode( '.', $path ) as $segment ) {
			if ( ! is_array( $value ) || ! array_key_exists( $segment, $value ) ) {
				return $fallback;
			}
			$value = $value[ $segment ];
		}

		return $value;
	}

	/**
	 * Write one value by dot path.
	 *
	 * @param string $path  Dot-separated path.
	 * @param mixed  $value Value to store.
	 * @return bool
	 */
	public static function set( string $path, $value ): bool {
		$group    = self::group();
		$segments = explode( '.', $path );
		$cursor   = &$group;

		foreach ( $segments as $i => $segment ) {
			if ( count( $segments ) - 1 === $i ) {
				$cursor[ $segment ] = $value;
				break;
			}
			if ( ! isset( $cursor[ $segment ] ) || ! is_array( $cursor[ $segment ] ) ) {
				$cursor[ $segment ] = array();
			}
			$cursor = &$cursor[ $segment ];
		}

		return update_option( self::GROUP, $group );
	}

	/**
	 * Replace one whole section of the grouped option.
	 *
	 * @param string $section Section key.
	 * @param array  $values  Values to merge into it.
	 * @return bool
	 */
	public static function set_section( string $section, array $values ): bool {
		$group             = self::group();
		$group[ $section ] = array_merge( (array) ( $group[ $section ] ?? array() ), $values );

		return update_option( self::GROUP, $group );
	}

	/* ---------------------------------------------------------------------
	 * Legacy keys. Read through these accessors so a future migration has one
	 * place to change, and so the grouped option can shadow them.
	 * ------------------------------------------------------------------- */

	public static function global_threshold(): int {
		$grouped = (int) self::get( 'general.default_threshold', 0 );

		return $grouped > 0 ? $grouped : (int) get_option( self::LEGACY_THRESHOLD, 5 );
	}

	public static function set_global_threshold( int $threshold ) {
		self::set( 'general.default_threshold', $threshold );
		// Mirrored so anything still reading the legacy key stays correct.
		update_option( self::LEGACY_THRESHOLD, $threshold );
	}

	/**
	 * @return string[] Configured recipient emails.
	 */
	public static function global_recipients(): array {
		$emails = self::get( 'general.default_recipients', null );

		if ( null === $emails || array() === $emails ) {
			$emails = get_option( self::LEGACY_EMAILS, null );
		}

		if ( null === $emails ) {
			$legacy = trim( (string) get_option( 'lsaw_notification_email', '' ) );
			$emails = ( '' !== $legacy ) ? array( $legacy ) : array();
		}

		return array_values( array_filter( array_map( 'sanitize_email', (array) $emails ) ) );
	}

	/**
	 * @param string[] $emails Recipient emails.
	 */
	public static function set_global_recipients( array $emails ) {
		$emails = array_values( array_unique( array_filter( array_map( 'sanitize_email', $emails ) ) ) );
		self::set( 'general.default_recipients', $emails );
		update_option( self::LEGACY_EMAILS, $emails );
		delete_option( 'lsaw_notification_email' );
	}

	public static function alerts_enabled(): bool {
		$grouped = self::get( 'general.enabled', null );

		return null === $grouped
			? (bool) get_option( self::LEGACY_ENABLED, true )
			: (bool) $grouped;
	}

	public static function set_alerts_enabled( bool $enabled ) {
		self::set( 'general.enabled', $enabled );
		update_option( self::LEGACY_ENABLED, $enabled );
	}

	/**
	 * @return string[] Active addon keys.
	 */
	public static function active_addons(): array {
		return array_values( array_filter( (array) get_option( self::ACTIVE_ADDONS, array() ) ) );
	}

	/**
	 * @param string[] $keys Addon keys.
	 */
	public static function set_active_addons( array $keys ) {
		update_option( self::ACTIVE_ADDONS, array_values( array_unique( array_filter( $keys ) ) ) );
	}

	/**
	 * @param string $key Addon key.
	 * @return array Stored settings for that addon.
	 */
	public static function addon_settings( string $key ): array {
		return (array) get_option( 'lsaw_addon_' . sanitize_key( $key ), array() );
	}

	/**
	 * @param string $key      Addon key.
	 * @param array  $settings Settings to store.
	 */
	public static function set_addon_settings( string $key, array $settings ) {
		update_option( 'lsaw_addon_' . sanitize_key( $key ), $settings );
	}

	/**
	 * @return array License state, as published to the React app.
	 */
	public static function license(): array {
		/**
		 * Filter the license state handed to the admin app. The Pro plugin
		 * supplies the real values, read from Freemius. Nothing stored locally
		 * counts as a licence: the LICENSE option is legacy and only cleaned up
		 * on uninstall.
		 *
		 * @param array $license
		 */
		return (array) apply_filters(
			'lsaw_license_state',
			array(
				'status'       => 'inactive',
				'key'          => '',
				'plan'         => '',
				'expires'      => '',
				'sites'        => '',
				'limit'        => '',
				'account_url'  => '',
				'activate_url' => '',
			)
		);
	}
}
