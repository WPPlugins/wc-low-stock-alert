<?php
/**
 * Turns a rule's recipient list into concrete addresses.
 *
 * Roles resolve to their CURRENT users at send time, so a staffing change needs
 * no rule edit — which is the whole reason to prefer a role over a list of
 * addresses, and worth saying in the UI's helper text.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Domain\Notifications;

use LSAW\Domain\Rules\Rule;
use LSAW\Support\Cache;
use LSAW\Support\Options;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Recipient_Resolver {

	/** Roles the free tier may route to. */
	const FREE_ROLES = array( 'administrator', 'shop_manager' );

	/** Extra (non-role) recipients allowed on the free tier. */
	const FREE_EXTRA_LIMIT = 2;

	/**
	 * Users resolved per role. A role bigger than this only ever alerts its
	 * first slice of users, so `roles_with_counts()` flags it and the screen
	 * says so — silently dropping the rest is how a store owner ends up
	 * believing everyone was notified.
	 */
	const MAX_USERS_PER_ROLE = 200;

	/**
	 * @param Rule|null        $rule    Matched rule, when one applies.
	 * @param \WC_Product|null $product Product in context, for Pro routing.
	 * @return string[] De-duplicated recipient emails.
	 */
	public function resolve( ?Rule $rule = null, $product = null ): array {
		/**
		 * Filter per-rule recipients. Return an array to replace the global
		 * list; null keeps it.
		 *
		 * @param string[]|null      $emails
		 * @param Rule|null          $rule
		 * @param Recipient_Resolver $resolver
		 */
		$emails = apply_filters( 'lsaw_rule_recipients', null, $rule, $this );

		if ( ! is_array( $emails ) ) {
			$emails = array_merge( Options::global_recipients(), $this->from_enabled_roles() );
		}

		if ( ! $emails ) {
			$emails = array( (string) get_option( 'admin_email' ) );
		}

		/**
		 * Filter the resolved recipient list before dispatch. The Pro plugin's
		 * supplier and per-location routing hooks in here.
		 *
		 * @param string[]         $emails
		 * @param \WC_Product|null $product
		 */
		$emails = apply_filters( 'lsaw_alert_recipients', $emails, $product );

		return $this->normalise( $emails );
	}

	/**
	 * Emails from the roles enabled on the Notifications screen.
	 *
	 * @return string[]
	 */
	private function from_enabled_roles(): array {
		$emails = array();

		foreach ( (array) Options::get( 'roles', array() ) as $slug => $enabled ) {
			if ( $enabled ) {
				$emails = array_merge( $emails, $this->emails_for_role( (string) $slug ) );
			}
		}

		return $emails;
	}

	/**
	 * @param string $role Role slug.
	 * @return string[]
	 */
	public function emails_for_role( string $role ): array {
		if ( '' === $role ) {
			return array();
		}

		if ( ! $this->role_allowed( $role ) ) {
			return array();
		}

		$users = get_users(
			array(
				'role'   => $role,
				'fields' => array( 'user_email' ),
				'number' => self::MAX_USERS_PER_ROLE,
			)
		);

		return array_map(
			static function ( $user ) {
				return $user->user_email;
			},
			(array) $users
		);
	}

	/**
	 * @param string $role Role slug.
	 * @return bool Whether alerts may be routed to this role.
	 */
	private function role_allowed( string $role ): bool {
		/**
		 * Filter whether a role can receive alerts.
		 *
		 * @param bool   $allowed Free allows Administrator and Shop Manager.
		 * @param string $role
		 */
		return (bool) apply_filters( 'lsaw_role_allowed', in_array( $role, self::FREE_ROLES, true ), $role );
	}

	/**
	 * Every editable role with its resolved user count, for GET /roles.
	 *
	 * A WordPress install can carry hundreds of roles — membership, LMS and
	 * multi-vendor plugins each register their own — so this is ordered for a
	 * screen that has to make sense of them, not returned in whatever order
	 * they were registered.
	 *
	 * @return array<int,array{slug:string,label:string,user_count:int,enabled:bool,pro_locked:bool,capped:bool}>
	 */
	public function roles_with_counts(): array {
		if ( ! function_exists( 'get_editable_roles' ) ) {
			require_once ABSPATH . 'wp-admin/includes/user.php';
		}

		$counts  = $this->user_counts();
		$enabled = (array) Options::get( 'roles', array() );
		$out     = array();

		foreach ( get_editable_roles() as $slug => $role ) {
			$count = (int) ( $counts[ $slug ] ?? 0 );

			$out[] = array(
				'slug'       => (string) $slug,
				'label'      => translate_user_role( $role['name'] ),
				'user_count' => $count,
				'enabled'    => ! empty( $enabled[ $slug ] ),
				'pro_locked' => ! $this->role_allowed( (string) $slug ),
				'capped'     => $count > self::MAX_USERS_PER_ROLE,
			);
		}

		usort( $out, array( $this, 'compare_roles' ) );

		return $out;
	}

	/**
	 * Ordering the Notifications screen depends on: roles you already notify,
	 * then the roles with the most people in them, then alphabetical.
	 *
	 * `get_editable_roles()` returns registration order, which puts whichever
	 * plugin booted first at the top and buries Shop manager under a dozen
	 * empty roles.
	 *
	 * @param array $a First role row.
	 * @param array $b Second role row.
	 * @return int
	 */
	private function compare_roles( array $a, array $b ): int {
		if ( $a['enabled'] !== $b['enabled'] ) {
			return $a['enabled'] ? -1 : 1;
		}

		if ( $a['user_count'] !== $b['user_count'] ) {
			return $b['user_count'] <=> $a['user_count'];
		}

		return strcasecmp( $a['label'], $b['label'] );
	}

	/**
	 * Per-role user counts.
	 *
	 * count_users() reads every user's capabilities meta and tallies it in
	 * PHP. On a store with tens of thousands of customers that is by far the
	 * most expensive thing on this screen, and it produces the same answer for
	 * every admin who opens it. Fifteen minutes of staleness costs nothing:
	 * the number is context beside a toggle, not a value anything is decided
	 * on.
	 *
	 * @return array<string,int> Role slug => user count.
	 */
	private function user_counts(): array {
		$cached = Cache::get( 'roles', 'user_counts' );

		if ( is_array( $cached ) ) {
			return $cached;
		}

		$counts = count_users();
		$counts = array_map( 'intval', (array) ( $counts['avail_roles'] ?? array() ) );

		Cache::set( 'roles', 'user_counts', $counts );

		return $counts;
	}

	/**
	 * Who the settings on this screen would actually alert right now.
	 *
	 * Deliberately does NOT apply `lsaw_alert_recipients`: that filter is
	 * product-aware, and this is a preview of what the Notifications screen
	 * itself controls, not of one particular alert's final routing.
	 *
	 * @param int $limit Maximum addresses to return for the preview.
	 * @return array{count:int,emails:string[],fallback:bool}
	 */
	public function reach( int $limit = 10 ): array {
		$configured = $this->normalise(
			array_merge( Options::global_recipients(), $this->from_enabled_roles() )
		);

		// Mirrors resolve(): with nothing configured, alerts still reach the
		// site admin. Saying so is better than reporting a reach of zero for
		// a store that is in fact being notified.
		$emails = $configured ? $configured : $this->normalise( array( (string) get_option( 'admin_email' ) ) );

		return array(
			'count'    => count( $emails ),
			'emails'   => array_slice( $emails, 0, max( 0, $limit ) ),
			'fallback' => ! $configured,
		);
	}

	/**
	 * Lowercase, valid, unique. Case-insensitive de-duplication matters: a role
	 * that resolves to Ops@store.com and a literal ops@store.com are one
	 * recipient, and sending twice looks like a bug to the person receiving it.
	 *
	 * @param mixed $emails Raw list.
	 * @return string[]
	 */
	private function normalise( $emails ): array {
		$out = array();

		foreach ( (array) $emails as $email ) {
			$email = strtolower( trim( (string) $email ) );

			if ( '' !== $email && is_email( $email ) ) {
				$out[] = sanitize_email( $email );
			}
		}

		return array_values( array_unique( $out ) );
	}
}
