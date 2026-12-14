<?php
/**
 * Transient wrappers keyed by a per-group version stamp.
 *
 * Invalidating a group is one option write (`bump()`), not a hunt for every key
 * that might exist — which matters for the stats cache, where the key set
 * depends on which ranges a user has looked at.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Support;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class Cache {

	const STAMP_OPTION = 'lsaw_cache_stamps';

	/**
	 * @param string $group Cache group, e.g. 'rules' or 'stats'.
	 * @return string Current stamp for that group.
	 */
	private static function stamp( string $group ): string {
		$stamps = (array) get_option( self::STAMP_OPTION, array() );

		if ( empty( $stamps[ $group ] ) ) {
			$stamps[ $group ] = (string) time();
			update_option( self::STAMP_OPTION, $stamps, false );
		}

		return (string) $stamps[ $group ];
	}

	private static function key( string $group, string $name ): string {
		return 'lsaw_' . $group . '_' . $name . '_' . self::stamp( $group );
	}

	/**
	 * @param string $group Cache group.
	 * @param string $name  Key within the group.
	 * @return mixed|false Cached value, or false when absent.
	 */
	public static function get( string $group, string $name ) {
		return get_transient( self::key( $group, $name ) );
	}

	/**
	 * @param string $group Cache group.
	 * @param string $name  Key within the group.
	 * @param mixed  $value Value to store.
	 * @param int    $ttl   Lifetime in seconds.
	 */
	public static function set( string $group, string $name, $value, int $ttl = 900 ) {
		set_transient( self::key( $group, $name ), $value, $ttl );
	}

	/**
	 * Invalidate every key in a group at once by moving its stamp.
	 *
	 * The orphaned transients expire on their own; WordPress cleans expired
	 * rows during its own maintenance, so there is nothing to delete here.
	 *
	 * @param string $group Cache group.
	 */
	public static function bump( string $group ) {
		$stamps           = (array) get_option( self::STAMP_OPTION, array() );
		$stamps[ $group ] = (string) ( time() . wp_rand( 10, 99 ) );
		update_option( self::STAMP_OPTION, $stamps, false );
	}
}
