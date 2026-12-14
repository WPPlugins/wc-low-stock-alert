<?php
/**
 * The addon catalogue, and the guards around activating one.
 *
 * WHERE ADDONS LIVE — decided once, recorded here so it is not re-litigated:
 * addons are MODULES INSIDE THE PRO PLUGIN, not separate WordPress plugins.
 * The design's activate/deactivate REST routes imply exactly that, so the
 * option `lsaw_active_addons` is the single source of truth and
 * `is_plugin_active()` is never involved.
 *
 * Every guard here is enforced server-side. The UI mirrors them for a good
 * experience, but the REST routes are directly reachable.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Addons;

use LSAW\Support\Options;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Addon_Registry {

	/** Listed so merchants know they are planned, but they cannot be switched on yet. */
	const COMING_SOON = array( 'warehouse' );

	/** @var Addon[]|null */
	private $addons = null;

	/**
	 * @return Addon[] Keyed by addon key.
	 */
	public function all(): array {
		if ( null !== $this->addons ) {
			return $this->addons;
		}

		/**
		 * Register addon modules.
		 *
		 * The catalogue is seeded FIRST so the free plugin renders every card
		 * as an upsell. Pro registers its real modules under the same keys,
		 * which replaces the matching placeholder — that is why this filter
		 * receives the catalogue rather than an empty array, and why Pro must
		 * keep assigning by key rather than appending.
		 *
		 * @param Addon[] $addons Catalogue placeholders, keyed by addon key.
		 */
		$registered = apply_filters( 'lsaw_register_addons', Addon_Catalog::entries() );

		$this->addons = array();
		foreach ( (array) $registered as $addon ) {
			if ( $addon instanceof Addon ) {
				$this->addons[ $addon->key() ] = $addon;
			}
		}

		return $this->addons;
	}

	/**
	 * @param string $key Addon key.
	 * @return Addon|null
	 */
	public function get( string $key ): ?Addon {
		$all = $this->all();

		return $all[ $key ] ?? null;
	}

	/**
	 * @return string[] Active addon keys.
	 */
	public function active(): array {
		// A key whose addon is no longer INSTALLED (Pro deactivated, say) must
		// not keep reporting as active, or its Settings tab renders empty.
		// Catalogue placeholders are registered but back no code, so they are
		// excluded here as deliberately as an unregistered key would be.
		//
		// A Pro-only addon is not active without a licence either: switching it
		// on was checked against the licence, but a licence can lapse later.
		// The stored list keeps the key, so renewing restores it untouched.
		$pro       = lsaw_pro_can_use_premium_code();
		$installed = array();

		foreach ( $this->all() as $key => $addon ) {
			if ( $addon instanceof Catalog_Addon || in_array( $key, self::COMING_SOON, true ) ) {
				continue;
			}

			if ( $addon->requires_pro() && ! $pro ) {
				continue;
			}

			$installed[] = $key;
		}

		return array_values( array_intersect( Options::active_addons(), $installed ) );
	}

	public function is_active( string $key ): bool {
		return in_array( $key, $this->active(), true );
	}

	/**
	 * @param string $key Addon key.
	 * @return string[]|\WP_Error The new active list.
	 */
	public function activate( string $key ) {
		$addon = $this->get( $key );

		if ( ! $addon ) {
			return new \WP_Error( 'lsaw_addon_not_found', __( 'Unknown add-on.', 'wc-low-stock-alert' ), array( 'status' => 404 ) );
		}

		if ( in_array( $key, self::COMING_SOON, true ) ) {
			return new \WP_Error(
				'lsaw_addon_coming_soon',
				/* translators: %s: add-on name. */
				sprintf( __( '%s is coming soon.', 'wc-low-stock-alert' ), $addon->name() ),
				array( 'status' => 403 )
			);
		}

		if ( $addon instanceof Catalog_Addon ) {
			return new \WP_Error(
				'lsaw_addon_not_installed',
				/* translators: %s: add-on name. */
				sprintf( __( '%s is part of the Pro plugin, which is not installed.', 'wc-low-stock-alert' ), $addon->name() ),
				array( 'status' => 403 )
			);
		}

		if ( $addon->requires_pro() && ! lsaw_pro_can_use_premium_code() ) {
			return new \WP_Error(
				'lsaw_addon_requires_pro',
				/* translators: %s: add-on name. */
				sprintf( __( '%s requires an active Pro licence.', 'wc-low-stock-alert' ), $addon->name() ),
				array( 'status' => 403 )
			);
		}

		foreach ( $addon->depends_on() as $dependency ) {
			if ( ! $this->is_active( $dependency ) ) {
				$needed = $this->get( $dependency );

				return new \WP_Error(
					'lsaw_addon_dependency',
					sprintf(
						/* translators: %s: the add-on that must be activated first. */
						__( 'Activate %s first.', 'wc-low-stock-alert' ),
						$needed ? $needed->name() : $dependency
					),
					array( 'status' => 400 )
				);
			}
		}

		// Written against the STORED list, not active(): that would drop the
		// keys of addons that are only switched off for want of a licence.
		$stored = Options::active_addons();

		if ( ! in_array( $key, $stored, true ) ) {
			$stored[] = $key;
			Options::set_active_addons( $stored );
			$addon->activate();
		}

		return $this->active();
	}

	/**
	 * Deactivation CASCADES: anything depending on this addon goes off with it,
	 * in the same request. The response therefore returns the whole new active
	 * list, and the client replaces its state rather than patching it.
	 *
	 * @param string $key Addon key.
	 * @return string[]|\WP_Error The new active list.
	 */
	public function deactivate( string $key ) {
		$addon = $this->get( $key );

		if ( ! $addon ) {
			return new \WP_Error( 'lsaw_addon_not_found', __( 'Unknown add-on.', 'wc-low-stock-alert' ), array( 'status' => 404 ) );
		}

		$remove = array_merge( array( $key ), $this->dependents_of( $key ) );
		Options::set_active_addons( array_values( array_diff( Options::active_addons(), $remove ) ) );

		foreach ( $remove as $removed_key ) {
			$removed = $this->get( $removed_key );
			if ( $removed ) {
				$removed->deactivate();
			}
		}

		return $this->active();
	}

	/**
	 * Every addon that depends on the given key, transitively.
	 *
	 * @param string $key Addon key.
	 * @return string[]
	 */
	private function dependents_of( string $key ): array {
		$found = array();

		foreach ( $this->all() as $candidate ) {
			if ( in_array( $key, $candidate->depends_on(), true ) ) {
				$found[] = $candidate->key();
				$found   = array_merge( $found, $this->dependents_of( $candidate->key() ) );
			}
		}

		return array_values( array_unique( $found ) );
	}

	/**
	 * Addon descriptors for the Add-ons screen and the Settings tab rail.
	 *
	 * @return array<int,array<string,mixed>>
	 */
	public function to_rest(): array {
		$pro = lsaw_pro_can_use_premium_code();
		$out = array();

		foreach ( $this->all() as $addon ) {
			$key            = $addon->key();
			$installed      = ! $addon instanceof Catalog_Addon;
			$active         = $this->is_active( $key );
			$missing        = array_values( array_diff( $addon->depends_on(), $this->active() ) );
			$needs_pro      = $addon->requires_pro() && ! $pro;
			$missing_labels = array_map(
				function ( $dependency ) {
					$found = $this->get( $dependency );

					return $found ? $found->name() : $dependency;
				},
				$missing
			);

			/*
			 * A preview is shown when the add-on cannot run here but its shape
			 * is known: either the module is not installed (a catalogue
			 * placeholder) or it needs a licence this install does not have. In
			 * both cases the schema is published read-only and flagged, so the
			 * admin app draws the real form disabled instead of hiding the
			 * feature. An add-on that IS installed and licensed and merely
			 * switched off is not previewed — switching it on is one click, and
			 * a ghost settings tab for it would only be noise.
			 */
			$coming_soon  = in_array( $key, self::COMING_SOON, true );
			$preview_only = ! $coming_soon && ! $active && ( ! $installed || $needs_pro );
			$schema       = $coming_soon ? array() : $addon->settings_schema();

			$out[] = array(
				'key'            => $key,
				'coming_soon'    => $coming_soon,
				'installed'      => $installed,
				'name'           => $addon->name(),
				'description'    => $addon->description(),
				'bullets'        => $addon->bullets(),
				'pro'            => $addon->requires_pro(),
				'requires'       => $addon->depends_on(),
				'requires_names' => $missing_labels,
				'active'         => $active,
				'blocked'        => $needs_pro || ! $installed || ( ! $active && ! empty( $missing ) ),
				'needs_pro'      => $needs_pro,
				'locked'         => $preview_only,
				'settings'       => ( $active || $preview_only ) ? $schema : array(),
				'has_settings'   => ! empty( $schema ),
			);
		}

		return $out;
	}
}
