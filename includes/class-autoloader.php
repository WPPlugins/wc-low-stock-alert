<?php
/**
 * PSR-4-ish autoloader mapping the LSAW namespace onto includes/.
 *
 * WordPress coding standards want `class-foo-bar.php` / `interface-foo.php`
 * filenames, and PSR-4 wants `FooBar.php`. This maps between the two: namespace
 * segments become directories verbatim, and the final segment is converted to
 * the WPCS filename form.
 *
 *   LSAW\Support\Capabilities   → includes/Support/class-capabilities.php
 *   LSAW\Channels\Channel       → includes/Channels/interface-channel.php
 *   LSAW\Rules\Rule_Repository  → includes/Rules/class-rule-repository.php
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class Autoloader {

	const PREFIX = 'LSAW\\';

	/**
	 * Classes whose file uses the `interface-` prefix instead of `class-`.
	 * Kept as an explicit list because there is no way to tell an interface
	 * from a class by its name alone, and probing the filesystem twice on
	 * every autoload is wasteful on a hook that fires hundreds of times.
	 *
	 * @var string[]
	 */
	private static $interfaces = array(
		'LSAW\Channels\Channel',
		'LSAW\Channels\Broadcast_Channel',
		'LSAW\Addons\Addon',
		'LSAW\Addons\Testable',
	);

	public static function register() {
		spl_autoload_register( array( __CLASS__, 'load' ) );
	}

	/**
	 * @param string $class_name Fully-qualified class name.
	 */
	public static function load( $class_name ) {
		if ( 0 !== strpos( $class_name, self::PREFIX ) ) {
			return;
		}

		$relative = substr( $class_name, strlen( self::PREFIX ) );
		$segments = explode( '\\', $relative );
		$name     = array_pop( $segments );

		$prefix = in_array( $class_name, self::$interfaces, true ) ? 'interface-' : 'class-';
		$file   = $prefix . strtolower( str_replace( '_', '-', $name ) ) . '.php';

		$path = LSAW_PLUGIN_PATH . 'includes/'
			. ( $segments ? implode( '/', $segments ) . '/' : '' )
			. $file;

		if ( is_readable( $path ) ) {
			require_once $path;
		}
	}
}
