<?php
/**
 * A catalogue placeholder: an addon the store can SEE but not RUN.
 *
 * The free plugin ships descriptions of every module so the Add-ons screen is a
 * catalogue rather than an empty page, but it ships none of their code. This
 * class carries the copy and nothing else — every behavioural method is inert,
 * and Addon_Registry refuses to activate an instance of it.
 *
 * When the Pro plugin is installed it registers the real module under the SAME
 * key, which replaces the placeholder in the registry. Nothing here is ever the
 * thing that actually delivers an alert.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Addons;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class Catalog_Addon implements Addon {

	/** @var array<string,mixed> */
	private $data;

	/**
	 * @param array<string,mixed> $data key, name, description, bullets, requires_pro, depends_on.
	 */
	public function __construct( array $data ) {
		$this->data = $data;
	}

	public function key(): string {
		return (string) ( $this->data['key'] ?? '' );
	}

	public function name(): string {
		return (string) ( $this->data['name'] ?? '' );
	}

	public function description(): string {
		return (string) ( $this->data['description'] ?? '' );
	}

	/**
	 * @return string[]
	 */
	public function bullets(): array {
		return array_values( (array) ( $this->data['bullets'] ?? array() ) );
	}

	public function requires_pro(): bool {
		return (bool) ( $this->data['requires_pro'] ?? false );
	}

	/**
	 * @return string[]
	 */
	public function depends_on(): array {
		return array_values( (array) ( $this->data['depends_on'] ?? array() ) );
	}

	/**
	 * No schema: a placeholder has nothing to configure, and returning fields
	 * here would render a Settings tab that saves into a void.
	 *
	 * @return array
	 */
	/**
	 * The PREVIEW schema, not a working one.
	 *
	 * A placeholder backs no code, so these fields can never be saved — the
	 * settings route rejects any write to an add-on that is not active, and
	 * `Addon_Registry::to_rest()` marks this payload `locked` so the admin app
	 * renders it inside a disabled fieldset. The point is that a free store can
	 * SEE the shape of a Pro add-on's settings before paying for it, instead of
	 * reading three bullets and guessing.
	 *
	 * It lives in the free catalogue rather than behind a Pro hook because the
	 * preview has to render when the Pro plugin is not installed at all, which
	 * is exactly when no Pro hook exists to supply it. When Pro IS installed it
	 * registers the real module over this key and the real schema wins.
	 */
	public function settings_schema(): array {
		return (array) ( $this->data['preview'] ?? array() );
	}

	public function activate() {
		// Unreachable by design — Addon_Registry::activate() rejects a
		// placeholder before it gets this far. Present only to satisfy Addon.
	}

	public function deactivate() {
		// As above.
	}
}
