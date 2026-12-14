<?php
/**
 * Base for every plugin REST controller.
 *
 * Supplies, once, what each controller would otherwise repeat: the namespace,
 * the permission callback, the Pro gate and the pagination headers.
 *
 * Layering rule this class exists to enforce: a controller is TRANSPORT ONLY.
 * It validates input, calls a domain service or a repository, and shapes the
 * response. If a controller contains the word SELECT, it is in the wrong layer.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Rest;

use LSAW\Support\Capabilities;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

abstract class Rest_Controller extends \WP_REST_Controller {

	const REST_NAMESPACE = 'lsaw/v1';

	public function __construct() {
		$this->namespace = self::REST_NAMESPACE;
	}

	/*
	 * `register_routes()` is intentionally NOT redeclared abstract here.
	 * WP_REST_Controller already ships it as a CONCRETE method whose body
	 * calls _doing_it_wrong(), and PHP fatals on "cannot make non abstract
	 * method abstract" if a subclass tries to tighten that to abstract.
	 *
	 * The parent's _doing_it_wrong() is the enforcement: a controller that
	 * forgets to implement it registers no routes and says so loudly in the
	 * debug log. Every controller in this plugin implements it.
	 */

	/**
	 * @return bool|\WP_Error
	 */
	public function permission_check() {
		if ( Capabilities::can_manage() ) {
			return true;
		}

		return new \WP_Error(
			'lsaw_forbidden',
			__( 'You are not allowed to manage stock alerts.', 'wc-low-stock-alert' ),
			array( 'status' => is_user_logged_in() ? 403 : 401 )
		);
	}

	/**
	 * Permission callback for routes that additionally require Pro.
	 *
	 * @return bool|\WP_Error
	 */
	public function pro_permission_check() {
		$base = $this->permission_check();

		if ( is_wp_error( $base ) ) {
			return $base;
		}

		if ( ! lsaw_pro_can_use_premium_code() ) {
			return new \WP_Error(
				'lsaw_requires_pro',
				__( 'This feature is part of the Pro version.', 'wc-low-stock-alert' ),
				array( 'status' => 403 )
			);
		}

		return true;
	}

	/**
	 * Attach the pagination headers the admin app's tables read.
	 *
	 * @param \WP_REST_Response $response Response to decorate.
	 * @param int               $total    Total matching rows.
	 * @param int               $per_page Page size.
	 * @return \WP_REST_Response
	 */
	protected function paginate( \WP_REST_Response $response, int $total, int $per_page ): \WP_REST_Response {
		$response->header( 'X-WP-Total', (string) $total );
		$response->header( 'X-WP-TotalPages', (string) ( $per_page > 0 ? (int) ceil( $total / $per_page ) : 1 ) );

		return $response;
	}

	/**
	 * Standard pagination args for list routes.
	 *
	 * @return array<string,array>
	 */
	protected function pagination_args(): array {
		return array(
			'page'     => array(
				'type'              => 'integer',
				'default'           => 1,
				'minimum'           => 1,
				'sanitize_callback' => 'absint',
				'validate_callback' => 'rest_validate_request_arg',
			),
			'per_page' => array(
				'type'              => 'integer',
				'default'           => 20,
				'minimum'           => 1,
				'maximum'           => 100,
				'sanitize_callback' => 'absint',
				'validate_callback' => 'rest_validate_request_arg',
			),
		);
	}
}
