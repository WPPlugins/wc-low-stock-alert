<?php
/**
 * Email delivery, wrapping the branded WC_Email.
 *
 * Keeps firing `lsaw_send_low_stock_email` with its original signature, so the
 * WooCommerce > Settings > Emails screen, the store's email branding and any
 * third-party listener all keep working exactly as before.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Channels;

use LSAW\Domain\Alerts\Alert_Context;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Email_Channel implements Channel {

	public function id(): string {
		return 'email';
	}

	public function label(): string {
		return __( 'Email', 'wc-low-stock-alert' );
	}

	/**
	 * Email is always available — it is the one channel the free plugin owns.
	 */
	public function is_available(): bool {
		return true;
	}

	/**
	 * @param Alert_Context $context   The alert being delivered.
	 * @param string        $recipient Recipient email address.
	 * @return bool|\WP_Error
	 */
	public function send( Alert_Context $context, string $recipient ) {
		if ( ! is_email( $recipient ) ) {
			return new \WP_Error(
				'lsaw_invalid_recipient',
				/* translators: %s: the offending recipient. */
				sprintf( __( '"%s" is not a valid email address.', 'wc-low-stock-alert' ), $recipient )
			);
		}

		$mailer = function_exists( 'WC' ) ? WC()->mailer() : null;
		$emails = $mailer ? $mailer->get_emails() : array();
		$email  = $emails['WC_Email_LSAW_Low_Stock'] ?? null;

		if ( ! $email ) {
			return new \WP_Error(
				'lsaw_email_unavailable',
				__( 'The WooCommerce mailer is not available.', 'wc-low-stock-alert' )
			);
		}

		/*
		 * send_to() returns false for a disabled email too, which is not a
		 * delivery failure and has a completely different remedy. Separate it
		 * out before touching the mailer.
		 */
		if ( ! $email->is_enabled() ) {
			return new \WP_Error(
				'lsaw_email_disabled',
				__( 'The low-stock email is turned off in WooCommerce → Settings → Emails.', 'wc-low-stock-alert' )
			);
		}

		/*
		 * Capture what WordPress actually complained about. Without this every
		 * failure — no mail transport, a rejected sender, an SMTP timeout —
		 * collapsed into one generic "the mail server rejected the message",
		 * which is both wrong (PHP often never reaches a mail server) and
		 * unactionable. The real PHPMailer reason arrives on `wp_mail_failed`.
		 */
		$failure = null;

		$capture = static function ( $error ) use ( &$failure ) {
			$failure = $error;
		};

		add_action( 'wp_mail_failed', $capture );

		$sent = $email->send_to( $context, $recipient );

		remove_action( 'wp_mail_failed', $capture );

		// Switched off between the check above and the send — nothing was
		// attempted, so this is a settings problem, not a delivery failure.
		if ( null === $sent ) {
			return new \WP_Error(
				'lsaw_email_disabled',
				__( 'The low-stock email is turned off in WooCommerce → Settings → Emails.', 'wc-low-stock-alert' )
			);
		}

		if ( $sent ) {
			return true;
		}

		/*
		 * A falsy return is NOT, on its own, evidence of failure.
		 *
		 * Core's wp_mail() has exactly two `return false` paths and both fire
		 * `wp_mail_failed` immediately before returning — that action is the
		 * only failure signal WordPress has. Its one other early exit is
		 * `return $pre_wp_mail`, where an SMTP plugin has short-circuited
		 * delivery; such a plugin (or a replaced `woocommerce_mail_callback`)
		 * routinely hands back something falsy after queueing the message quite
		 * happily, and WooCommerce casts that to false.
		 *
		 * Believing the bool there marked DELIVERED mail as failed: the log
		 * filled with false failures, and retrying one sent the recipient a
		 * second copy of an email they already had.
		 *
		 * So the verdict follows the evidence: no `wp_mail_failed`, no failure.
		 */
		if ( ! $failure instanceof \WP_Error ) {
			/**
			 * Whether a send that reported no error counts as delivered.
			 *
			 * Return false to go back to treating an unconfirmed send as a
			 * failure — worth doing only if a mail stack is known to swallow
			 * errors without firing `wp_mail_failed`.
			 *
			 * @param bool          $delivered
			 * @param Alert_Context $context
			 * @param string        $recipient
			 */
			return (bool) apply_filters( 'lsaw_email_unconfirmed_is_sent', true, $context, $recipient );
		}

		return new \WP_Error(
			'lsaw_email_failed',
			sprintf(
				/* translators: %s: the error reported by WordPress or the mail server. */
				__( 'The email could not be sent: %s', 'wc-low-stock-alert' ),
				trim( $failure->get_error_message() )
			)
		);
	}
}
