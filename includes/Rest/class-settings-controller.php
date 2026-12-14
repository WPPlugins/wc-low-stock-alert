<?php
/**
 * GET/POST /settings — the grouped settings option, plus the legacy keys.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Rest;

use LSAW\Domain\Notifications\Recipient_Resolver;
use LSAW\Addons\Addon_Registry;
use LSAW\Support\Options;
use LSAW\Support\Sanitizer;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Settings_Controller extends Rest_Controller {

	/** Retained so existing code referencing the old constant keeps resolving. */
	const OPT_THRESHOLD = Options::LEGACY_THRESHOLD;
	const OPT_EMAILS    = Options::LEGACY_EMAILS;
	const OPT_ENABLED   = Options::LEGACY_ENABLED;

	/** @var Addon_Registry */
	private $addons;

	public function __construct( Addon_Registry $addons ) {
		parent::__construct();
		$this->addons = $addons;
	}

	public function register_routes() {
		register_rest_route(
			$this->namespace,
			'/settings',
			array(
				array(
					'methods'             => \WP_REST_Server::READABLE,
					'callback'            => array( $this, 'get_settings' ),
					'permission_callback' => array( $this, 'permission_check' ),
				),
				array(
					'methods'             => \WP_REST_Server::CREATABLE,
					'callback'            => array( $this, 'update_settings' ),
					'permission_callback' => array( $this, 'permission_check' ),
					'args'                => array(
						'general' => array( 'type' => 'object' ),
						'email'   => array( 'type' => 'object' ),
						'alerts'  => array( 'type' => 'object' ),
						'roles'   => array( 'type' => 'object' ),
						'theme'   => array(
							'type' => 'string',
							'enum' => array( 'light', 'dark' ),
						),
						'addon'   => array( 'type' => 'object' ),
					),
				),
			)
		);
	}

	/**
	 * Settings shaped exactly as the React store expects.
	 *
	 * Callable from PHP as well as over HTTP: Admin\Assets seeds
	 * `LSAWGlobal.settings` from here rather than making an internal request.
	 *
	 * @return array<string,mixed>
	 */
	public static function get_data(): array {
		$group = Options::group();

		return array(
			'general'             => array(
				'enabled'            => Options::alerts_enabled(),
				'default_threshold'  => Options::global_threshold(),
				'default_recipients' => Options::global_recipients(),
			),
			'email'               => $group['email'],
			'alerts'              => $group['alerts'],
			'roles'               => (array) $group['roles'],
			'theme'               => self::current_theme(),

			// Legacy flat keys. The 2.x bundle reads these; keep publishing
			// them until the shipped frontend everywhere is on the new shape.
			'threshold'           => Options::global_threshold(),
			'notification_emails' => Options::global_recipients(),
			'enabled'             => Options::alerts_enabled(),
		);
	}

	/**
	 * The admin theme, stored in user meta so the choice follows the user
	 * across browsers rather than living only in that browser's localStorage.
	 *
	 * @return string
	 */
	public static function current_theme(): string {
		$stored = get_user_meta( get_current_user_id(), 'lsaw_theme', true );

		return in_array( $stored, array( 'light', 'dark' ), true ) ? $stored : 'light';
	}

	/**
	 * @return \WP_REST_Response
	 */
	public function get_settings() {
		return rest_ensure_response(
			array_merge(
				self::get_data(),
				array(
					'active_addons' => $this->addons->active(),
					'addons'        => $this->addons->to_rest(),
				)
			)
		);
	}

	/**
	 * @param \WP_REST_Request $request Incoming request.
	 * @return \WP_REST_Response|\WP_Error
	 */
	public function update_settings( $request ) {
		$general = (array) $request->get_param( 'general' );

		if ( $general ) {
			if ( array_key_exists( 'default_recipients', $general ) ) {
				$emails = Sanitizer::strict_email_list( $general['default_recipients'] );

				if ( is_wp_error( $emails ) ) {
					return $emails;
				}

				// Free caps extra recipients. Enforced here, not only in the UI.
				$max = (int) apply_filters( 'lsaw_max_extra_recipients', Recipient_Resolver::FREE_EXTRA_LIMIT );

				if ( $max && count( $emails ) > $max ) {
					return new \WP_Error(
						'lsaw_recipient_limit',
						__( 'The free version supports two recipients. Upgrade to Pro for unlimited recipients.', 'wc-low-stock-alert' ),
						array( 'status' => 403 )
					);
				}

				Options::set_global_recipients( $emails );
			}

			if ( array_key_exists( 'default_threshold', $general ) ) {
				$threshold = (int) $general['default_threshold'];

				if ( $threshold < 0 ) {
					return new \WP_Error(
						'lsaw_invalid_threshold',
						__( 'The default threshold must be zero or more.', 'wc-low-stock-alert' ),
						array( 'status' => 400 )
					);
				}

				Options::set_global_threshold( $threshold );
			}

			if ( array_key_exists( 'enabled', $general ) ) {
				Options::set_alerts_enabled( (bool) $general['enabled'] );
			}
		}

		$email = (array) $request->get_param( 'email' );

		if ( $email ) {
			$from_address = trim( (string) ( $email['from_address'] ?? '' ) );

			if ( '' !== $from_address && ! is_email( $from_address ) ) {
				return new \WP_Error(
					'lsaw_invalid_from_address',
					__( 'The "from" address is not a valid email address.', 'wc-low-stock-alert' ),
					array( 'status' => 400 )
				);
			}

			Options::set_section(
				'email',
				array(
					'from_name'    => sanitize_text_field( (string) ( $email['from_name'] ?? '' ) ),
					'from_address' => $from_address ? sanitize_email( $from_address ) : '',
					'subject'      => sanitize_text_field( (string) ( $email['subject'] ?? '' ) ),
					'message'      => wp_kses_post( (string) ( $email['message'] ?? '' ) ),
				)
			);
		}

		$alerts = (array) $request->get_param( 'alerts' );

		if ( $alerts ) {
			Options::set_section(
				'alerts',
				array(
					'prevent_duplicates'  => ! empty( $alerts['prevent_duplicates'] ),
					'default_cooldown'    => Sanitizer::int_range( $alerts['default_cooldown'] ?? 21600, 0, YEAR_IN_SECONDS ),
					'alert_back_in_stock' => ! empty( $alerts['alert_back_in_stock'] ),
				)
			);
		}

		$roles = $request->get_param( 'roles' );

		if ( is_array( $roles ) ) {
			$clean = array();
			foreach ( $roles as $slug => $enabled ) {
				$clean[ sanitize_key( (string) $slug ) ] = (bool) $enabled;
			}
			Options::set( 'roles', $clean );
		}

		$theme = $request->get_param( 'theme' );

		if ( in_array( $theme, array( 'light', 'dark' ), true ) ) {
			update_user_meta( get_current_user_id(), 'lsaw_theme', $theme );
		}

		$addon = (array) $request->get_param( 'addon' );

		if ( ! empty( $addon['key'] ) ) {
			$key = sanitize_key( (string) $addon['key'] );

			if ( ! $this->addons->is_active( $key ) ) {
				return new \WP_Error(
					'lsaw_addon_inactive',
					__( 'That add-on is not active.', 'wc-low-stock-alert' ),
					array( 'status' => 400 )
				);
			}

			$schema = $this->addons->get( $key )->settings_schema();

			Options::set_addon_settings(
				$key,
				Sanitizer::addon_settings( (array) ( $schema['fields'] ?? array() ), (array) ( $addon['settings'] ?? array() ) )
			);
		}

		return $this->get_settings();
	}
}
