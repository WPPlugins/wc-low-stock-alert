<?php
/**
 * A delivery channel.
 *
 * THE FREE↔PRO SEAM. Adding a channel from the Pro plugin must be exactly three
 * things: a class implementing this interface, one `lsaw_register_channels`
 * registration, and a settings schema entry on its addon. If a channel needs
 * anything more than that, the seam is wrong — widen the seam rather than
 * patching a free file.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Channels;

use LSAW\Domain\Alerts\Alert_Context;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

interface Channel {

	/**
	 * @return string Stable channel id, stored in the log's `channel` column.
	 */
	public function id(): string;

	/**
	 * @return string Translated human label.
	 */
	public function label(): string;

	/**
	 * @return bool Whether this channel can deliver right now (addon active and configured).
	 */
	public function is_available(): bool;

	/**
	 * Deliver one alert to one recipient.
	 *
	 * Return a WP_Error rather than throwing: the dispatcher records the
	 * message on the log row so the Logs drawer can show the provider's own
	 * error text.
	 *
	 * @param Alert_Context $context   The alert being delivered.
	 * @param string        $recipient Resolved recipient for this channel.
	 * @return bool|\WP_Error
	 */
	public function send( Alert_Context $context, string $recipient );
}
