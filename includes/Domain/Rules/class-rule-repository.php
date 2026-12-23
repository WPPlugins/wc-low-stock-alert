<?php
/**
 * Reads and writes alert rules against the CPT.
 *
 * The compiled rule set is loaded ONCE per request in a single WP_Query with
 * the meta cache primed, then cached in a transient keyed by a version stamp
 * that every write bumps. The stock hooks fire inside CSV imports and bulk
 * order processing — a query per product evaluation would be ruinous.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Domain\Rules;

use LSAW\Support\Cache;
use LSAW\Support\Sanitizer;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Rule_Repository {

	/** @var Rule[]|null Per-request memo, on top of the transient. */
	private $memo = null;

	/**
	 * Every rule, ordered by priority.
	 *
	 * @param bool $only_enabled Restrict to published (enabled) rules.
	 * @return Rule[]
	 */
	public function all( bool $only_enabled = true ): array {
		$rules = $this->compiled();

		if ( ! $only_enabled ) {
			return $rules;
		}

		return array_values(
			array_filter(
				$rules,
				static function ( Rule $rule ) {
					return $rule->enabled();
				}
			)
		);
	}

	/**
	 * @return Rule[] Every rule, enabled or not, priority order.
	 */
	private function compiled(): array {
		if ( null !== $this->memo ) {
			return $this->memo;
		}

		$cached = Cache::get( 'rules', 'compiled' );
		if ( is_array( $cached ) ) {
			$this->memo = array_map(
				static function ( $data ) {
					return new Rule( $data );
				},
				$cached
			);

			return $this->memo;
		}

		$query = new \WP_Query(
			array(
				'post_type'              => Rule_Post_Type::POST_TYPE,
				'post_status'            => array( 'publish', 'draft' ),
				// phpcs:ignore WordPress.WP.PostsPerPage.posts_per_page_posts_per_page -- Rules are configuration, all of them are evaluated.
				'posts_per_page'         => 200,
				'orderby'                => array(
					'menu_order' => 'ASC',
					'ID'         => 'ASC',
				),
				'no_found_rows'          => true,
				'update_post_meta_cache' => true,
				'update_post_term_cache' => false,
				'ignore_sticky_posts'    => true,
			)
		);

		$rules = array();
		foreach ( $query->posts as $post ) {
			$rules[] = $this->hydrate( $post );
		}

		Cache::set(
			'rules',
			'compiled',
			array_map(
				static function ( Rule $rule ) {
					return $rule->to_array();
				},
				$rules
			),
			DAY_IN_SECONDS
		);

		$this->memo = $rules;

		return $rules;
	}

	/**
	 * @param \WP_Post $post Rule post.
	 * @return Rule
	 */
	private function hydrate( \WP_Post $post ): Rule {
		$config = get_post_meta( $post->ID, Rule_Post_Type::META_CONFIG, true );
		$config = Sanitizer::rule_config( is_array( $config ) ? $config : (array) json_decode( (string) $config, true ) );

		$scope_ids  = array_map( 'intval', (array) get_post_meta( $post->ID, Rule_Post_Type::META_SCOPE_TERM, false ) );
		$scope_type = (string) get_post_meta( $post->ID, Rule_Post_Type::META_SCOPE_TYPE, true );

		return new Rule(
			array(
				'id'                 => $post->ID,
				'name'               => $post->post_title,
				'description'        => $post->post_excerpt,
				'enabled'            => 'publish' === $post->post_status,
				'priority'           => (int) $post->menu_order,
				'scope_type'         => $scope_type ? $scope_type : 'all',
				'scope_ids'          => $scope_ids,
				'scope_labels'       => $this->labels_for( (string) get_post_meta( $post->ID, Rule_Post_Type::META_SCOPE_TYPE, true ), $scope_ids ),
				'conditions'         => $config['conditions'],
				'channels'           => $config['channels'],
				'recipients'         => $config['recipients'],
				'cooldown'           => $config['cooldown'],
				'frequency'          => $config['frequency'],
				'prevent_duplicates' => $config['prevent_duplicates'],
				'last_triggered'     => (string) get_post_meta( $post->ID, Rule_Post_Type::META_LAST_TRIGGERED, true ),
			)
		);
	}

	/**
	 * Human labels for the scope selections, so the editor can render chips
	 * without a second round trip.
	 *
	 * @param string $type Scope kind.
	 * @param int[]  $ids  Selected ids.
	 * @return string[]
	 */
	private function labels_for( string $type, array $ids ): array {
		if ( ! $ids ) {
			return array();
		}

		$labels = array();

		foreach ( $ids as $id ) {
			if ( 'categories' === $type || 'tags' === $type ) {
				$term = get_term( $id );
				if ( $term && ! is_wp_error( $term ) ) {
					$labels[] = wp_specialchars_decode( $term->name, ENT_QUOTES );
				}
				continue;
			}

			if ( 'products' === $type || 'variations' === $type ) {
				$product = function_exists( 'wc_get_product' ) ? wc_get_product( $id ) : null;
				if ( $product ) {
					$labels[] = wp_specialchars_decode( $product->get_name(), ENT_QUOTES );
				}
			}
		}

		return $labels;
	}

	public function count(): int {
		return count( $this->compiled() );
	}

	/**
	 * @param int $id Rule id.
	 * @return Rule|null
	 */
	public function find( int $id ): ?Rule {
		foreach ( $this->compiled() as $rule ) {
			if ( $rule->id() === $id ) {
				return $rule;
			}
		}

		return null;
	}

	/**
	 * Create a rule.
	 *
	 * The Free tier limit is enforced HERE, server-side. A UI-only limit is not
	 * a limit — the REST route is reachable directly.
	 *
	 * @param array $data Rule fields.
	 * @return int|\WP_Error New rule id.
	 */
	public function create( array $data ) {
		$max = $this->max_rules();

		if ( $max && $this->count() >= $max ) {
			return new \WP_Error(
				'lsaw_rule_limit',
				__( 'The free version supports one alert rule. Upgrade to Pro for unlimited rules.', 'wc-low-stock-alert' ),
				array( 'status' => 403 )
			);
		}

		$allowed = $this->check_scope( $data );

		if ( is_wp_error( $allowed ) ) {
			return $allowed;
		}

		$name = trim( (string) ( $data['name'] ?? '' ) );

		if ( '' === $name ) {
			return new \WP_Error(
				'lsaw_rule_name_required',
				__( 'A rule needs a name.', 'wc-low-stock-alert' ),
				array( 'status' => 400 )
			);
		}

		$id = wp_insert_post(
			array(
				'post_type'    => Rule_Post_Type::POST_TYPE,
				'post_title'   => $name,
				'post_excerpt' => sanitize_text_field( (string) ( $data['description'] ?? '' ) ),
				// A rule created without an explicit `enabled` is enabled:
				// nobody adds a rule intending it to be off.
				'post_status'  => ( ! array_key_exists( 'enabled', $data ) || $data['enabled'] ) ? 'publish' : 'draft',
				'menu_order'   => (int) ( $data['priority'] ?? $this->count() + 1 ),
			),
			true
		);

		if ( is_wp_error( $id ) ) {
			return $id;
		}

		$this->write_meta( (int) $id, $data );
		$this->invalidate();

		return (int) $id;
	}

	/**
	 * @param int   $id   Rule id.
	 * @param array $data Rule fields.
	 * @return bool|\WP_Error
	 */
	public function update( int $id, array $data ) {
		if ( get_post_type( $id ) !== Rule_Post_Type::POST_TYPE ) {
			return new \WP_Error( 'lsaw_rule_not_found', __( 'Rule not found.', 'wc-low-stock-alert' ), array( 'status' => 404 ) );
		}

		$allowed = $this->check_scope( $data );

		if ( is_wp_error( $allowed ) ) {
			return $allowed;
		}

		$post = array( 'ID' => $id );

		if ( isset( $data['name'] ) ) {
			$name = trim( (string) $data['name'] );
			if ( '' === $name ) {
				return new \WP_Error(
					'lsaw_rule_name_required',
					__( 'A rule needs a name.', 'wc-low-stock-alert' ),
					array( 'status' => 400 )
				);
			}
			$post['post_title'] = $name;
		}

		if ( isset( $data['description'] ) ) {
			$post['post_excerpt'] = sanitize_text_field( (string) $data['description'] );
		}

		if ( isset( $data['enabled'] ) ) {
			$post['post_status'] = $data['enabled'] ? 'publish' : 'draft';
		}

		if ( isset( $data['priority'] ) ) {
			$post['menu_order'] = (int) $data['priority'];
		}

		wp_update_post( $post );

		$this->write_meta( $id, $data );
		$this->invalidate();

		return true;
	}

	/**
	 * @param int $id Rule id.
	 * @return bool
	 */
	public function delete( int $id ): bool {
		if ( get_post_type( $id ) !== Rule_Post_Type::POST_TYPE ) {
			return false;
		}

		// Force-delete: a trashed rule would still be invisible to the UI but
		// would keep counting against the Free tier limit.
		$deleted = (bool) wp_delete_post( $id, true );
		$this->invalidate();

		return $deleted;
	}

	/**
	 * Write the new order in one pass, bumping the cache stamp once — not once
	 * per row.
	 *
	 * @param array<int,array{id:int,priority:int}> $pairs Ordered pairs.
	 */
	public function reorder( array $pairs ) {
		foreach ( $pairs as $pair ) {
			$id = (int) ( $pair['id'] ?? 0 );

			if ( $id && get_post_type( $id ) === Rule_Post_Type::POST_TYPE ) {
				wp_update_post(
					array(
						'ID'         => $id,
						'menu_order' => (int) ( $pair['priority'] ?? 0 ),
					)
				);
			}
		}

		$this->invalidate();
	}

	/**
	 * @param int $id Rule id.
	 */
	public function touch_last_triggered( int $id ) {
		if ( $id > 0 ) {
			update_post_meta( $id, Rule_Post_Type::META_LAST_TRIGGERED, current_time( 'mysql' ) );
			$this->invalidate();
		}
	}

	/**
	 * @param int   $id   Rule id.
	 * @param array $data Rule fields.
	 */
	private function write_meta( int $id, array $data ) {
		if ( isset( $data['scope'] ) || isset( $data['scope_type'] ) ) {
			$type = Sanitizer::enum(
				$data['scope']['type'] ?? $data['scope_type'] ?? 'all',
				Sanitizer::SCOPES,
				'all'
			);

			update_post_meta( $id, Rule_Post_Type::META_SCOPE_TYPE, $type );

			// One meta row per term id — see Rule_Post_Type::META_SCOPE_TERM.
			delete_post_meta( $id, Rule_Post_Type::META_SCOPE_TERM );

			foreach ( array_unique( array_map( 'intval', (array) ( $data['scope']['ids'] ?? $data['scope_ids'] ?? array() ) ) ) as $term_id ) {
				if ( $term_id > 0 ) {
					add_post_meta( $id, Rule_Post_Type::META_SCOPE_TERM, $term_id );
				}
			}
		}

		$defaults = array(
			'conditions'         => array(),
			'channels'           => array( 'email' ),
			'recipients'         => array(),
			'cooldown'           => 21600,
			'frequency'          => 'instant',
			'prevent_duplicates' => true,
		);

		$stored = get_post_meta( $id, Rule_Post_Type::META_CONFIG, true );
		$stored = is_array( $stored ) ? $stored : (array) json_decode( (string) $stored, true );

		// Defaults, then what is already saved, then what this write changes.
		$config = Sanitizer::rule_config(
			array_merge( $defaults, $stored, array_intersect_key( $data, $defaults ) )
		);

		update_post_meta( $id, Rule_Post_Type::META_CONFIG, $config );
	}

	private function invalidate() {
		$this->memo = null;
		Cache::bump( 'rules' );
		// A rule changes which products count as low.
		Cache::bump( 'stock' );
	}

	/**
	 * @return int How many rules may exist. 0 means unlimited.
	 */
	public function max_rules(): int {
		/**
		 * Filter the rule limit.
		 *
		 * @param int $max 0 means unlimited.
		 */
		return (int) apply_filters( 'lsaw_max_rules', 1 );
	}

	/**
	 * @param array $data Rule fields.
	 * @return true|\WP_Error
	 */
	private function check_scope( array $data ) {
		$type = $data['scope']['type'] ?? $data['scope_type'] ?? null;

		/**
		 * Filter the scope types a rule may be saved with.
		 *
		 * @param string[] $types
		 */
		$types = (array) apply_filters( 'lsaw_scope_types', array( 'all', 'products', 'categories' ) );

		if ( null === $type || in_array( $type, $types, true ) ) {
			return true;
		}

		return new \WP_Error(
			'lsaw_scope_unavailable',
			__( 'Scoping by tag or variation is part of the Pro version.', 'wc-low-stock-alert' ),
			array( 'status' => 403 )
		);
	}
}
