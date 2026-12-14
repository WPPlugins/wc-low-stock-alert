<?php
/**
 * Registration of the alert-rule custom post type.
 *
 * WHY A CPT AND NOT A TABLE
 * -------------------------
 * Rules are an admin-managed record with a name, an ordering and an on/off
 * state, counted in tens. A CPT gives us ordering (menu_order), enable/disable
 * (post_status), authorship, dates, capability mapping, WP_Query and WordPress's
 * own export/import for free — all of which a custom table would force us to
 * reimplement. Rules are read as whole objects and evaluated in PHP; there is no
 * reporting query over them, so a table's columnar advantage never materialises.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Domain\Rules;

use LSAW\Support\Capabilities;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class Rule_Post_Type {

	const POST_TYPE = 'lsaw_alert_rule';

	/** Scope kind: all | products | categories | tags | variations. */
	const META_SCOPE_TYPE = '_lsaw_scope_type';

	/**
	 * One meta ROW PER TERM, never a serialized array.
	 *
	 * Scope terms are the only rule data ever queried by value ("which rules
	 * mention category 42"). One row per id keeps that a plain indexed
	 * meta_key/meta_value lookup; a serialized array would force LIKE '%42%'.
	 */
	const META_SCOPE_TERM = '_lsaw_scope_term';

	/**
	 * Conditions, channels, recipients, cooldown, frequency and dedup as ONE
	 * JSON blob. They are only ever read as a unit with their rule, so a blob
	 * is one row instead of fifteen and cannot drift out of shape.
	 */
	const META_CONFIG = '_lsaw_rule_config';

	const META_LAST_TRIGGERED = '_lsaw_last_triggered';

	public function register() {
		add_action( 'init', array( $this, 'register_post_type' ) );
	}

	public function register_post_type() {
		// Every primitive capability is the plugin's own. Borrowing `post`'s
		// let anyone who can write a blog post create a rule over XML-RPC.
		$capabilities = array_fill_keys(
			array(
				'edit_posts',
				'edit_others_posts',
				'edit_private_posts',
				'edit_published_posts',
				'publish_posts',
				'read_private_posts',
				'delete_posts',
				'delete_others_posts',
				'delete_private_posts',
				'delete_published_posts',
				'create_posts',
			),
			Capabilities::required()
		);

		register_post_type(
			self::POST_TYPE,
			array(
				'labels'              => array(
					'name'          => __( 'Alert Rules', 'wc-low-stock-alert' ),
					'singular_name' => __( 'Alert Rule', 'wc-low-stock-alert' ),
				),
				'public'              => false,
				'show_ui'             => false,  // The React app is the only UI.
				'show_in_rest'        => false,  // We ship our own lsaw/v1 routes.
				'hierarchical'        => false,
				'supports'            => array( 'title', 'excerpt', 'page-attributes' ),
				'capabilities'        => $capabilities,
				'map_meta_cap'        => true,
				'exclude_from_search' => true,
				'rewrite'             => false,
				'query_var'           => false,
			)
		);
	}
}
