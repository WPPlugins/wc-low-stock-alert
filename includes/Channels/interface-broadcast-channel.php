<?php
/**
 * A channel that posts to ONE destination rather than to a person.
 *
 * The dispatcher fans an alert out over `channel × recipient`, which is right
 * for email — each person gets their own message, log row and retry. It is
 * wrong for a Slack or Discord webhook: the destination is the webhook itself,
 * so looping the recipients would post the identical message once per email
 * address on the alert.
 *
 * Implementing this marker tells the dispatcher to deliver once. It is a
 * separate interface rather than a method on Channel so that Pro's existing
 * channels keep working untouched.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Channels;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

interface Broadcast_Channel extends Channel {

	/**
	 * @return string Human label for the destination, stored in the log's
	 *                `recipient` column so the Logs screen still says where a
	 *                message went. Keep it under 191 characters.
	 */
	public function target(): string;
}
