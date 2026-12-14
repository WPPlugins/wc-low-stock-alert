<?php
/**
 * Complete data removal on uninstall — gated behind an explicit opt-in.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Install;

use LSAW\Domain\Alerts\Dedup_Guard;
use LSAW\Domain\Rules\Rule_Post_Type;
use LSAW\Logging\Log_Repository;
use LSAW\Logging\Log_Retention;
use LSAW\Support\Options;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class Uninstaller {

	public static function run() {
		// The cron event goes either way: leaving a scheduled hook behind that
		// points at code no longer on disk is a PHP warning on every wp-cron.
		Log_Retention::unschedule();

		$delete = (bool) Options::get( 'advanced.delete_data_on_uninstall', false );

		if ( ! $delete ) {
			// Default. Somebody deactivating to debug a conflict must not lose
			// their alert history for it.
			return;
		}

		self::drop_table();
		self::delete_options();
		self::delete_rules();
		self::delete_product_meta();
		self::delete_user_meta();
	}

	private static function drop_table() {
		global $wpdb;

		// The 2.x uninstaller ran $wpdb->prepare( 'DROP TABLE IF EXISTS `%s`' ),
		// which quotes the identifier as a STRING LITERAL — invalid SQL, so the
		// table was never actually dropped. Identifiers cannot be bound; the
		// prefix comes from $wpdb and the suffix is a class constant, so nothing
		// user-supplied reaches this interpolation.
		$table = $wpdb->prefix . Log_Repository::TABLE_SUFFIX;

		// phpcs:ignore WordPress.DB.PreparedSQL.NotPrepared, WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Identifier cannot be bound; value is not user input.
		// phpcs:disable WordPress.DB.PreparedSQL.InterpolatedNotPrepared -- Table name and SQL fragments are built here, never from input.
		$wpdb->query( "DROP TABLE IF EXISTS `{$table}`" );
		// phpcs:enable WordPress.DB.PreparedSQL.InterpolatedNotPrepared
	}

	private static function delete_options() {
		global $wpdb;

		$keys = array(
			Options::GROUP,
			Options::ACTIVE_ADDONS,
			Options::LICENSE,
			Options::LEGACY_THRESHOLD,
			Options::LEGACY_EMAILS,
			Options::LEGACY_ENABLED,
			'lsaw_notification_email',
			'lsaw_db_version',
			'lsaw_cache_stamps',
			Installer::BACKFILL_OPTION,
			Installer::SEED_OPTION,
		);

		foreach ( $keys as $key ) {
			delete_option( $key );
		}

		// Per-addon settings and every transient the plugin created.
		// phpcs:disable WordPress.DB.DirectDatabaseQuery -- Options table; no core API deletes by prefix.
		$wpdb->query( "DELETE FROM {$wpdb->options} WHERE option_name LIKE 'lsaw_addon_%'" );
		$wpdb->query( "DELETE FROM {$wpdb->options} WHERE option_name LIKE '_transient_lsaw_%'" );
		$wpdb->query( "DELETE FROM {$wpdb->options} WHERE option_name LIKE '_transient_timeout_lsaw_%'" );
		// phpcs:enable
	}

	private static function delete_rules() {
		$rules = get_posts(
			array(
				'post_type'      => Rule_Post_Type::POST_TYPE,
				'post_status'    => 'any',
				'posts_per_page' => -1,
				'fields'         => 'ids',
			)
		);

		foreach ( (array) $rules as $id ) {
			wp_delete_post( (int) $id, true );
		}
	}

	private static function delete_product_meta() {
		// NOT `_low_stock_amount` — that is WooCommerce's own field, not ours.
		// Deleting it on uninstall would destroy store data the plugin never
		// owned.
		delete_post_meta_by_key( Dedup_Guard::META_STATE );
		delete_post_meta_by_key( Dedup_Guard::META_WATCHING );
	}

	private static function delete_user_meta() {
		global $wpdb;

		// phpcs:ignore WordPress.DB.DirectDatabaseQuery -- User meta cleanup; no core API deletes a key across all users.
		$wpdb->delete( $wpdb->usermeta, array( 'meta_key' => 'lsaw_theme' ) );
	}
}
