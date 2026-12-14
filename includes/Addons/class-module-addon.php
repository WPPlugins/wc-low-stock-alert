<?php
/**
 * Base for an add-on module the FREE plugin actually ships.
 *
 * The difference from Catalog_Addon is the whole point: a catalogue entry is
 * copy describing a module that lives elsewhere, and Addon_Registry refuses to
 * activate one. A Module_Addon carries real code, so it reports as installed
 * and its Activate button works.
 *
 * Display copy still comes from Addon_Catalog, keyed by slug, so the card text
 * cannot drift between the catalogue and the shipped module.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Addons;

use LSAW\Support\Options;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

abstract class Module_Addon implements Addon {

	/** @var array<string,mixed>|null Catalogue copy, read on first use. */
	private $copy = null;

	/**
	 * @return array<string,mixed>
	 */
	private function copy(): array {
		if ( null === $this->copy ) {
			$this->copy = Addon_Catalog::entry( $this->key() );
		}

		return $this->copy;
	}

	public function name(): string {
		$copy = $this->copy();

		return (string) ( $copy['name'] ?? $this->key() );
	}

	public function description(): string {
		$copy = $this->copy();

		return (string) ( $copy['description'] ?? '' );
	}

	/**
	 * @return string[]
	 */
	public function bullets(): array {
		$copy = $this->copy();

		return array_values( (array) ( $copy['bullets'] ?? array() ) );
	}

	/**
	 * These modules ship in the free plugin. Returning true here would put the
	 * Pro gate back in front of a feature that is no longer paid for.
	 */
	public function requires_pro(): bool {
		return false;
	}

	/**
	 * @return string[]
	 */
	public function depends_on(): array {
		return array();
	}

	public function activate() {
		// Nothing to schedule: delivery is driven by the alert pipeline, not
		// by a cron of its own.
	}

	public function deactivate() {
		// Settings are deliberately KEPT. Switching a channel off and on again
		// should not cost the store its webhook URL.
	}

	/**
	 * One of this addon's stored settings.
	 *
	 * @param string $name    Setting key.
	 * @param mixed  $fallback Returned when unset.
	 * @return mixed
	 */
	protected function setting( string $name, $fallback = '' ) {
		$settings = Options::addon_settings( $this->key() );

		return $settings[ $name ] ?? $fallback;
	}
}
