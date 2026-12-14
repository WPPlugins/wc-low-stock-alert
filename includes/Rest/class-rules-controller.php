<?php
/**
 * /rules — list, create, update, delete, reorder.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Rest;

use LSAW\Support\Sanitizer;

use LSAW\Domain\Rules\Rule;
use LSAW\Domain\Rules\Rule_Matcher;
use LSAW\Domain\Rules\Rule_Repository;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Rules_Controller extends Rest_Controller {

	/** @var Rule_Repository */
	private $rules;

	/** @var Rule_Matcher */
	private $matcher;

	public function __construct( Rule_Repository $rules, Rule_Matcher $matcher ) {
		parent::__construct();
		$this->rules   = $rules;
		$this->matcher = $matcher;
	}

	public function register_routes() {
		register_rest_route(
			$this->namespace,
			'/rules',
			array(
				array(
					'methods'             => \WP_REST_Server::READABLE,
					'callback'            => array( $this, 'index' ),
					'permission_callback' => array( $this, 'permission_check' ),
				),
				array(
					'methods'             => \WP_REST_Server::CREATABLE,
					'callback'            => array( $this, 'create' ),
					'permission_callback' => array( $this, 'permission_check' ),
					'args'                => $this->rule_args(),
				),
			)
		);

		register_rest_route(
			$this->namespace,
			'/rules/reorder',
			array(
				array(
					'methods'             => \WP_REST_Server::CREATABLE,
					'callback'            => array( $this, 'reorder' ),
					'permission_callback' => array( $this, 'permission_check' ),
					'args'                => array(
						'order' => array(
							'type'     => 'array',
							'required' => true,
							'items'    => array( 'type' => 'object' ),
						),
					),
				),
			)
		);

		register_rest_route(
			$this->namespace,
			'/rules/(?P<id>\d+)',
			array(
				array(
					'methods'             => \WP_REST_Server::READABLE,
					'callback'            => array( $this, 'show' ),
					'permission_callback' => array( $this, 'permission_check' ),
				),
				array(
					'methods'             => \WP_REST_Server::EDITABLE,
					'callback'            => array( $this, 'update' ),
					'permission_callback' => array( $this, 'permission_check' ),
					'args'                => $this->rule_args(),
				),
				array(
					'methods'             => \WP_REST_Server::DELETABLE,
					'callback'            => array( $this, 'destroy' ),
					'permission_callback' => array( $this, 'permission_check' ),
				),
			)
		);
	}

	/**
	 * @return array<string,array>
	 */
	private function rule_args(): array {
		return array(
			'name'               => array(
				'type'              => 'string',
				'sanitize_callback' => 'sanitize_text_field',
			),
			'description'        => array(
				'type'              => 'string',
				'sanitize_callback' => 'sanitize_text_field',
			),
			'enabled'            => array( 'type' => 'boolean' ),
			'priority'           => array(
				'type'              => 'integer',
				'sanitize_callback' => 'absint',
			),
			'scope'              => array(
				'type'       => 'object',
				// An unknown type used to fall back to "all products", turning
				// a typo into a store-wide rule. Reject it instead.
				'required'   => array( 'type' ),
				'properties' => array(
					'type' => array(
						'type' => 'string',
						'enum' => Sanitizer::SCOPES,
					),
					'ids'  => array(
						'type'  => 'array',
						'items' => array( 'type' => 'integer' ),
					),
				),
			),
			'conditions'         => array( 'type' => 'object' ),
			'channels'           => array(
				'type'  => 'array',
				'items' => array( 'type' => 'string' ),
			),
			'recipients'         => array(
				'type'  => 'array',
				'items' => array( 'type' => 'object' ),
			),
			'cooldown'           => array(
				'type'              => 'integer',
				'sanitize_callback' => 'absint',
			),
			'frequency'          => array(
				'type' => 'string',
				'enum' => array( 'instant', 'daily', 'weekly' ),
			),
			'prevent_duplicates' => array( 'type' => 'boolean' ),
		);
	}

	/**
	 * @return \WP_REST_Response
	 */
	public function index() {
		$rules = $this->rules->all( false );

		return rest_ensure_response(
			array(
				'rules' => array_map(
					function ( Rule $rule ) {
						return $rule->to_rest( $this->matched_products( $rule ) );
					},
					$rules
				),
				'total' => count( $rules ),
				'limit' => $this->rules->max_rules(),
			)
		);
	}

	/**
	 * @param \WP_REST_Request $request Incoming request.
	 * @return \WP_REST_Response|\WP_Error
	 */
	public function show( $request ) {
		$rule = $this->rules->find( (int) $request['id'] );

		if ( ! $rule ) {
			return new \WP_Error( 'lsaw_rule_not_found', __( 'Rule not found.', 'wc-low-stock-alert' ), array( 'status' => 404 ) );
		}

		return rest_ensure_response( $rule->to_rest( $this->matched_products( $rule ) ) );
	}

	/**
	 * @param \WP_REST_Request $request Incoming request.
	 * @return \WP_REST_Response|\WP_Error
	 */
	public function create( $request ) {
		$id = $this->rules->create( $this->payload( $request ) );

		if ( is_wp_error( $id ) ) {
			return $id;
		}

		$rule = $this->rules->find( (int) $id );

		return rest_ensure_response( $rule ? $rule->to_rest( $this->matched_products( $rule ) ) : array() );
	}

	/**
	 * @param \WP_REST_Request $request Incoming request.
	 * @return \WP_REST_Response|\WP_Error
	 */
	public function update( $request ) {
		$result = $this->rules->update( (int) $request['id'], $this->payload( $request ) );

		if ( is_wp_error( $result ) ) {
			return $result;
		}

		$rule = $this->rules->find( (int) $request['id'] );

		return rest_ensure_response( $rule ? $rule->to_rest( $this->matched_products( $rule ) ) : array() );
	}

	/**
	 * @param \WP_REST_Request $request Incoming request.
	 * @return \WP_REST_Response|\WP_Error
	 */
	public function destroy( $request ) {
		$deleted = $this->rules->delete( (int) $request['id'] );

		if ( ! $deleted ) {
			return new \WP_Error( 'lsaw_rule_not_found', __( 'Rule not found.', 'wc-low-stock-alert' ), array( 'status' => 404 ) );
		}

		// Historical log rows are deliberately left alone: they carry a
		// snapshot rule_name, so the audit trail survives the rule.
		return rest_ensure_response( array( 'deleted' => true ) );
	}

	/**
	 * @param \WP_REST_Request $request Incoming request.
	 * @return \WP_REST_Response
	 */
	public function reorder( $request ) {
		$pairs = array();

		foreach ( (array) $request->get_param( 'order' ) as $entry ) {
			$pairs[] = array(
				'id'       => (int) ( $entry['id'] ?? 0 ),
				'priority' => (int) ( $entry['priority'] ?? 0 ),
			);
		}

		$this->rules->reorder( $pairs );

		return $this->index();
	}

	/**
	 * @param \WP_REST_Request $request Incoming request.
	 * @return array<string,mixed>
	 */
	private function payload( $request ): array {
		$payload = array();

		/*
		 * Only what the request actually carried. A parameter left out of a
		 * PUT means "keep it", never "reset it": filling defaults here would
		 * let a rename wipe the rule's conditions and channels. The repository
		 * sanitizes and merges with what is stored.
		 */
		foreach ( array( 'name', 'description', 'scope', 'conditions', 'channels', 'recipients', 'cooldown', 'frequency', 'prevent_duplicates' ) as $key ) {
			if ( $request->has_param( $key ) ) {
				$payload[ $key ] = $request->get_param( $key );
			}
		}

		/*
		 * `enabled` and `priority` are only included when the request actually
		 * carried them. Passing (bool) get_param() unconditionally would read a
		 * missing parameter as false and silently disable the rule — so a PUT
		 * that only renames a rule would also switch it off.
		 */
		if ( $request->has_param( 'enabled' ) ) {
			$payload['enabled'] = (bool) $request->get_param( 'enabled' );
		}

		if ( $request->has_param( 'priority' ) ) {
			$payload['priority'] = (int) $request->get_param( 'priority' );
		}

		return $payload;
	}

	/**
	 * Roughly how many products a rule's scope covers, for the editor's aside.
	 *
	 * Deliberately approximate and capped: an exact count would mean evaluating
	 * every condition against every product in the catalogue on each save.
	 *
	 * @param Rule $rule Rule to measure.
	 * @return int
	 */
	private function matched_products( Rule $rule ): int {
		if ( ! function_exists( 'wc_get_products' ) ) {
			return 0;
		}

		$args = array(
			'limit'  => -1,
			'return' => 'ids',
			'status' => 'publish',
		);

		switch ( $rule->scope_type() ) {
			case 'categories':
				$args['category'] = $this->slugs_for( $rule->scope_ids() );
				break;
			case 'tags':
				$args['tag'] = $this->slugs_for( $rule->scope_ids() );
				break;
			case 'products':
			case 'variations':
				return count( $rule->scope_ids() );
		}

		if ( isset( $args['category'] ) && ! $args['category'] ) {
			return 0;
		}

		if ( isset( $args['tag'] ) && ! $args['tag'] ) {
			return 0;
		}

		return count( (array) wc_get_products( $args ) );
	}

	/**
	 * @param int[] $ids Term ids.
	 * @return string[] Term slugs.
	 */
	private function slugs_for( array $ids ): array {
		$slugs = array();

		foreach ( $ids as $id ) {
			$term = get_term( $id );

			if ( $term && ! is_wp_error( $term ) ) {
				$slugs[] = $term->slug;
			}
		}

		return $slugs;
	}
}
