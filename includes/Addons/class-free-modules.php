<?php
/**
 * Registers the add-on modules the FREE plugin ships.
 *
 * Slack, Discord and Webhooks used to be catalogue copy only: the card was
 * visible, the Activate button was dead, and Addon_Registry answered a POST
 * with "part of the Pro plugin, which is not installed". They now ship here, so
 * a free store can switch them on.
 *
 * Registration goes through the SAME public filters Pro uses — no free file has
 * a hard-coded list of modules — and at priority 5, before the default 10, so a
 * Pro build that still ships one of these keys assigns over it and wins.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Addons;

use LSAW\Addons\Modules\Discord_Addon;
use LSAW\Addons\Modules\Reports_Addon;
use LSAW\Addons\Modules\Slack_Addon;
use LSAW\Addons\Modules\Webhooks_Addon;
use LSAW\Channels\Discord_Channel;
use LSAW\Channels\Slack_Channel;
use LSAW\Channels\Webhooks_Channel;
use LSAW\Logging\Log_Repository;
use LSAW\Reports\Report_Sender;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class Free_Modules {

	public function register() {
		add_filter( 'lsaw_register_addons', array( $this, 'addons' ), 5 );
		add_filter( 'lsaw_register_channels', array( $this, 'channels' ), 5 );

		// Always attached, never conditionally: an event scheduled while the
		// module was on must still find a handler after it is switched off, or
		// wp-cron logs a missing-callback warning on every run. The handler
		// checks the active list itself.
		add_action( Report_Sender::CRON_HOOK, array( $this, 'send_scheduled_report' ) );
	}

	public function send_scheduled_report() {
		( new Report_Sender( new Log_Repository() ) )->maybe_send_scheduled();
	}

	/**
	 * Replace the catalogue placeholders with the real modules, by key.
	 *
	 * @param array $addons Registered addons keyed by addon key.
	 * @return array
	 */
	public function addons( $addons ) {
		$addons = (array) $addons;

		$addons['slack']    = new Slack_Addon();
		$addons['discord']  = new Discord_Addon();
		$addons['webhooks'] = new Webhooks_Addon();
		$addons['reports']  = new Reports_Addon();

		return $addons;
	}

	/**
	 * Channels are registered unconditionally; `is_available()` is what gates
	 * delivery on the module being active and configured. Registering only when
	 * active would hide the checkbox in the rule editor, leaving no way to opt
	 * a rule into a channel you have just switched on.
	 *
	 * @param array $channels Registered channels keyed by channel id.
	 * @return array
	 */
	public function channels( $channels ) {
		$channels = (array) $channels;

		$channels['slack']    = new Slack_Channel();
		$channels['discord']  = new Discord_Channel();
		$channels['webhooks'] = new Webhooks_Channel();

		return $channels;
	}
}
