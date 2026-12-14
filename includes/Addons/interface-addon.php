<?php
/**
 * An optional, separately licensed module.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Addons;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

interface Addon {

	/**
	 * @return string Stable key, used in `lsaw_active_addons` and in URLs.
	 */
	public function key(): string;

	/**
	 * @return string Translated display name.
	 */
	public function name(): string;

	/**
	 * @return string One-line description for the Add-ons card.
	 */
	public function description(): string;

	/**
	 * @return string[] Up to three feature bullets.
	 */
	public function bullets(): array;

	/**
	 * @return bool Whether an active Pro licence is required.
	 */
	public function requires_pro(): bool;

	/**
	 * @return string[] Keys of addons that must be active first.
	 */
	public function depends_on(): array;

	/**
	 * @return array Settings schema rendered as this addon's Settings tab.
	 */
	public function settings_schema(): array;

	/**
	 * Called when the addon is switched on — schedule crons, seed defaults.
	 */
	public function activate();

	/**
	 * Called when the addon is switched off — clear crons, release resources.
	 */
	public function deactivate();
}
