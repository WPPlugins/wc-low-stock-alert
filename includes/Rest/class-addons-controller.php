<?php
/**
 * /addons/<key>/{activate,deactivate,test}.
 *
 * Thin by design: every guard lives in Addon_Registry, and every response
 * returns the WHOLE new active list — a cascading deactivation switches off
 * more than the addon that was clicked, so the client must replace its state
 * rather than patch it.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Rest;

use LSAW\Addons\Addon_Registry;
use LSAW\Addons\Testable;
use LSAW\Channels\Channel_Registry;
use LSAW\Domain\Alerts\Alert_Context;
use LSAW\Logging\Log_Entry;
use LSAW\Logging\Log_Repository;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Addons_Controller extends Rest_Controller {

	/** @var Addon_Registry */
	private $addons;

	/** @var Channel_Registry */
	private $channels;

	/** @var Log_Repository */
	private $logs;

	public function __construct( Addon_Registry $addons, Channel_Registry $channels, Log_Repository $logs ) {
		parent::__construct();
		$this->addons   = $addons;
		$this->channels = $channels;
		$this->logs     = $logs;
	}

	public function register_routes() {
		register_rest_route(
			$this->namespace,
			'/addons',
			array(
				array(
					'methods'             => \WP_REST_Server::READABLE,
					'callback'            => array( $this, 'index' ),
					'permission_callback' => array( $this, 'permission_check' ),
				),
			)
		);

		foreach ( array( 'activate', 'deactivate', 'test' ) as $action ) {
			register_rest_route(
				$this->namespace,
				'/addons/(?P<key>[a-z0-9\-]+)/' . $action,
				array(
					array(
						'methods'             => \WP_REST_Server::CREATABLE,
						'callback'            => array( $this, $action ),
						'permission_callback' => array( $this, 'permission_check' ),
					),
				)
			);
		}
	}

	/**
	 * @return \WP_REST_Response
	 */
	public function index() {
		return rest_ensure_response(
			array(
				'addons'        => $this->addons->to_rest(),
				'active_addons' => $this->addons->active(),
			)
		);
	}

	/**
	 * @param \WP_REST_Request $request Incoming request.
	 * @return \WP_REST_Response|\WP_Error
	 */
	public function activate( $request ) {
		$result = $this->addons->activate( sanitize_key( (string) $request['key'] ) );

		return is_wp_error( $result ) ? $result : $this->index();
	}

	/**
	 * @param \WP_REST_Request $request Incoming request.
	 * @return \WP_REST_Response|\WP_Error
	 */
	public function deactivate( $request ) {
		$result = $this->addons->deactivate( sanitize_key( (string) $request['key'] ) );

		return is_wp_error( $result ) ? $result : $this->index();
	}

	/**
	 * Smoke-test an addon's channel with a sample payload.
	 *
	 * @param \WP_REST_Request $request Incoming request.
	 * @return \WP_REST_Response|\WP_Error
	 */
	public function test( $request ) {
		$key = sanitize_key( (string) $request['key'] );

		if ( ! $this->addons->get( $key ) ) {
			return new \WP_Error( 'lsaw_addon_not_found', __( 'Unknown add-on.', 'wc-low-stock-alert' ), array( 'status' => 404 ) );
		}

		if ( ! $this->addons->is_active( $key ) ) {
			return rest_ensure_response(
				array(
					'ok'      => false,
					'message' => __( 'Activate this add-on before testing it.', 'wc-low-stock-alert' ),
				)
			);
		}

		$addon = $this->addons->get( $key );

		// An add-on that owns no delivery channel can still have something to
		// test — Reports sends a digest. Ask it before falling through to the
		// channel path this route was originally written for.
		if ( $addon instanceof Testable ) {
			return rest_ensure_response( $addon->run_test() );
		}

		$channel = $this->channels->get( $key );

		if ( ! $channel ) {
			return rest_ensure_response(
				array(
					'ok'      => false,
					'message' => __( 'This add-on does not provide a delivery channel to test.', 'wc-low-stock-alert' ),
				)
			);
		}

		if ( ! $channel->is_available() ) {
			return rest_ensure_response(
				array(
					'ok'      => false,
					'message' => __( 'This channel is not configured yet — fill in its settings first.', 'wc-low-stock-alert' ),
				)
			);
		}

		$product = $this->sample_product();

		if ( ! $product ) {
			return rest_ensure_response(
				array(
					'ok'      => false,
					'message' => __( 'A test needs at least one product in the store.', 'wc-low-stock-alert' ),
				)
			);
		}

		$context = new Alert_Context( $product, 'low_stock', 1, 5, null, 'manual' );
		$result  = $channel->send( $context, '' );

		$this->logs->insert( Log_Entry::from_context( $context, $key, '', $result ) );

		return rest_ensure_response(
			array(
				'ok'      => ! is_wp_error( $result ) && false !== $result,
				'message' => is_wp_error( $result )
					? $result->get_error_message()
					: __( 'Test message delivered.', 'wc-low-stock-alert' ),
			)
		);
	}

	/**
	 * @return \WC_Product|null
	 */
	private function sample_product(): ?\WC_Product {
		if ( ! function_exists( 'wc_get_products' ) ) {
			return null;
		}

		$ids = wc_get_products(
			array(
				'limit'  => 1,
				'return' => 'ids',
				'status' => 'publish',
			)
		);

		if ( ! $ids ) {
			return null;
		}

		$product = wc_get_product( $ids[0] );

		return $product ? $product : null;
	}
}
