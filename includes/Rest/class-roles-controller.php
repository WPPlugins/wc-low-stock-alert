<?php
/**
 * /roles and /test-email — the Notifications screen's server side.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Rest;

use LSAW\Channels\Channel_Registry;
use LSAW\Domain\Alerts\Alert_Context;
use LSAW\Domain\Notifications\Recipient_Resolver;
use LSAW\Logging\Log_Entry;
use LSAW\Logging\Log_Repository;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Roles_Controller extends Rest_Controller {

	/** @var Recipient_Resolver */
	private $recipients;

	/** @var Channel_Registry */
	private $channels;

	/** @var Log_Repository */
	private $logs;

	public function __construct( Recipient_Resolver $recipients, Channel_Registry $channels, Log_Repository $logs ) {
		parent::__construct();
		$this->recipients = $recipients;
		$this->channels   = $channels;
		$this->logs       = $logs;
	}

	public function register_routes() {
		register_rest_route(
			$this->namespace,
			'/roles',
			array(
				array(
					'methods'             => \WP_REST_Server::READABLE,
					'callback'            => array( $this, 'index' ),
					'permission_callback' => array( $this, 'permission_check' ),
				),
			)
		);

		register_rest_route(
			$this->namespace,
			'/test-email',
			array(
				array(
					'methods'             => \WP_REST_Server::CREATABLE,
					'callback'            => array( $this, 'test_email' ),
					'permission_callback' => array( $this, 'permission_check' ),
					'args'                => array(
						'email' => array(
							'type'              => 'string',
							'sanitize_callback' => 'sanitize_email',
						),
					),
				),
			)
		);
	}

	/**
	 * Roles plus the reach summary the screen shows beneath them, so opening
	 * Notifications costs one request rather than two.
	 *
	 * @return \WP_REST_Response
	 */
	public function index() {
		return rest_ensure_response(
			array(
				'roles' => $this->recipients->roles_with_counts(),
				'reach' => $this->recipients->reach(),
			)
		);
	}

	/**
	 * Send a sample alert.
	 *
	 * Always writes a log row with trigger_source `manual`, so a store owner
	 * debugging delivery can see the attempt and its error in the Logs screen
	 * rather than only in a toast that disappears.
	 *
	 * @param \WP_REST_Request $request Incoming request.
	 * @return \WP_REST_Response|\WP_Error
	 */
	public function test_email( $request ) {
		$to = (string) $request->get_param( 'email' );

		if ( '' === $to ) {
			$user = wp_get_current_user();
			$to   = $user ? $user->user_email : (string) get_option( 'admin_email' );
		}

		if ( ! is_email( $to ) ) {
			return new \WP_Error(
				'lsaw_invalid_email',
				__( 'That is not a valid email address.', 'wc-low-stock-alert' ),
				array( 'status' => 400 )
			);
		}

		$product = $this->sample_product();

		if ( ! $product ) {
			return new \WP_Error(
				'lsaw_no_sample_product',
				__( 'A test alert needs at least one product in the store.', 'wc-low-stock-alert' ),
				array( 'status' => 400 )
			);
		}

		$context = new Alert_Context( $product, 'low_stock', 1, 5, null, 'manual' );
		$channel = $this->channels->get( 'email' );
		$result  = $channel ? $channel->send( $context, $to ) : new \WP_Error( 'lsaw_no_channel', __( 'The email channel is unavailable.', 'wc-low-stock-alert' ) );

		$this->logs->insert( Log_Entry::from_context( $context, 'email', $to, $result ) );

		if ( is_wp_error( $result ) ) {
			return new \WP_Error( 'lsaw_test_failed', $result->get_error_message(), array( 'status' => 502 ) );
		}

		return rest_ensure_response(
			array(
				'sent'      => true,
				'recipient' => $to,
			)
		);
	}

	/**
	 * A real product where the store has one. A test that uses a live product
	 * shows the merchant what their alerts will actually look like.
	 *
	 * @return \WC_Product|null
	 */
	private function sample_product(): ?\WC_Product {
		if ( ! function_exists( 'wc_get_products' ) ) {
			return null;
		}

		$ids = wc_get_products(
			array(
				'limit'   => 1,
				'return'  => 'ids',
				'status'  => 'publish',
				'orderby' => 'date',
				'order'   => 'DESC',
			)
		);

		if ( ! $ids ) {
			return null;
		}

		$product = wc_get_product( $ids[0] );

		return $product ? $product : null;
	}
}
