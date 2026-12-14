<?php
/**
 * Schema installer and migration gate.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Install;

use LSAW\Logging\Log_Repository;
use LSAW\Logging\Log_Retention;
use LSAW\Support\Options;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class Installer {

	/**
	 * Schema version. Bump whenever the log table changes — activation hooks
	 * do not re-run for a plugin that is merely updated, so maybe_upgrade()
	 * on admin_init is what actually covers upgrades.
	 */
	const DB_VERSION = '3.0.0';

	const DB_VERSION_OPTION = 'lsaw_db_version';
	const BACKFILL_OPTION   = 'lsaw_backfill_300_done';
	const SEED_OPTION       = 'lsaw_seeded_fallback_rule';

	public static function maybe_upgrade() {
		if ( get_option( self::DB_VERSION_OPTION ) !== self::DB_VERSION ) {
			self::install();
		}
	}

	public static function install() {
		self::create_tables();
		self::backfill();
		self::seed_defaults();

		Log_Retention::schedule();

		update_option( self::DB_VERSION_OPTION, self::DB_VERSION );
	}

	/**
	 * The one custom table in this plugin. See Log_Repository's docblock for
	 * the five reasons WordPress-native storage fails for notification logs;
	 * every other entity here is an option, post meta, a CPT or a transient.
	 *
	 * dbDelta formatting is fussy and unforgiving:
	 *   - `PRIMARY KEY  (id)` needs TWO spaces and its own line, or dbDelta
	 *     cannot see the key already exists and re-emits an ALTER on every run
	 *     that MySQL rejects with "Multiple primary key defined".
	 *   - Exactly one space per column definition.
	 *   - Every KEY must be named. No IF NOT EXISTS.
	 *   - Indexed VARCHARs are capped at 191 so utf8mb4 (191 x 4 = 764 bytes)
	 *     stays under the 767-byte legacy index limit.
	 */
	private static function create_tables() {
		global $wpdb;

		$table           = $wpdb->prefix . Log_Repository::TABLE_SUFFIX;
		$charset_collate = $wpdb->get_charset_collate();

		$sql = "CREATE TABLE $table (
            id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
            created_at datetime NOT NULL,
            product_id bigint(20) unsigned NOT NULL DEFAULT 0,
            product_name varchar(191) NOT NULL DEFAULT '',
            sku varchar(100) NOT NULL DEFAULT '',
            stock int NOT NULL DEFAULT 0,
            threshold int NOT NULL DEFAULT 0,
            rule_id bigint(20) unsigned NOT NULL DEFAULT 0,
            rule_name varchar(191) NOT NULL DEFAULT '',
            alert_type varchar(20) NOT NULL DEFAULT '',
            channel varchar(32) NOT NULL DEFAULT 'email',
            recipient varchar(191) NOT NULL DEFAULT '',
            status varchar(16) NOT NULL DEFAULT 'pending',
            trigger_source varchar(40) NOT NULL DEFAULT '',
            error_message text NULL,
            context longtext NULL,
            state varchar(20) NOT NULL DEFAULT '',
            alert_time datetime DEFAULT NULL,
            PRIMARY KEY  (id),
            KEY created_at (created_at),
            KEY product_id (product_id),
            KEY rule_id (rule_id),
            KEY status_created (status, created_at),
            KEY type_created (alert_type, created_at)
        ) $charset_collate;";

		require_once ABSPATH . 'wp-admin/includes/upgrade.php';
		dbDelta( $sql );
	}

	/**
	 * One-shot backfill of pre-3.0.0 rows.
	 *
	 * The 2.1.0 schema carried `state` and `alert_time`; dbDelta will not drop
	 * them and neither do we — they stay for one release so a rollback is
	 * survivable. Rows written before 2.1.0 have no SKU or state at all; the UI
	 * renders a dash for those rather than inventing a value after the fact.
	 */
	private static function backfill() {
		global $wpdb;

		if ( get_option( self::BACKFILL_OPTION ) ) {
			return;
		}

		$table = $wpdb->prefix . Log_Repository::TABLE_SUFFIX;
		// phpcs:disable WordPress.DB.PreparedSQL.InterpolatedNotPrepared -- Table name and SQL fragments are built here, never from input.
		$columns = $wpdb->get_col( "DESC {$table}", 0 ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery, WordPress.DB.PreparedSQL.NotPrepared -- Schema probe on our own table.

		if ( in_array( 'state', (array) $columns, true ) ) {
			// phpcs:disable WordPress.DB.DirectDatabaseQuery, WordPress.DB.PreparedSQL.NotPrepared -- Custom plugin table, literal SQL.
			$wpdb->query( "UPDATE {$table} SET alert_type = state WHERE alert_type = '' AND state <> ''" );
		// phpcs:enable WordPress.DB.PreparedSQL.InterpolatedNotPrepared
			// phpcs:disable WordPress.DB.PreparedSQL.InterpolatedNotPrepared -- Table name and SQL fragments are built here, never from input.
			$wpdb->query( "UPDATE {$table} SET created_at = alert_time WHERE alert_time IS NOT NULL AND ( created_at IS NULL OR created_at = '0000-00-00 00:00:00' )" );
			// phpcs:enable WordPress.DB.PreparedSQL.InterpolatedNotPrepared
			// Every pre-3.0.0 row was an email that was actually sent.
			// phpcs:disable WordPress.DB.PreparedSQL.InterpolatedNotPrepared -- Table name and SQL fragments are built here, never from input.
			$wpdb->query( "UPDATE {$table} SET status = 'sent', channel = 'email' WHERE status = 'pending'" );
			// phpcs:enable WordPress.DB.PreparedSQL.InterpolatedNotPrepared
			// phpcs:enable
		}

		update_option( self::BACKFILL_OPTION, 1 );
	}

	/**
	 * Seed the global fallback rule from the pre-3.0.0 options, so an upgrading
	 * install keeps behaving identically and the Rules screen is not empty on
	 * first open.
	 */
	private static function seed_defaults() {
		if ( false === get_option( Options::LEGACY_THRESHOLD ) ) {
			update_option( Options::LEGACY_THRESHOLD, 5 );
		}

		if ( false === get_option( Options::LEGACY_EMAILS ) ) {
			$legacy = trim( (string) get_option( 'lsaw_notification_email', '' ) );
			update_option(
				Options::LEGACY_EMAILS,
				( '' !== $legacy && is_email( $legacy ) ) ? array( sanitize_email( $legacy ) ) : array()
			);
		}

		if ( get_option( self::SEED_OPTION ) ) {
			return;
		}

		// The CPT is registered on `init`; during activation that may not have
		// run yet, so the seed is deferred to the first admin_init instead of
		// being written against an unregistered post type.
		update_option( self::SEED_OPTION, 'pending' );
	}
}
