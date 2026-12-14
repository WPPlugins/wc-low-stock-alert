<?php
/**
 * Fans one alert out over the enabled channels and records the outcome.
 *
 * Writes ONE LOG ROW PER RECIPIENT PER CHANNEL, so a failed Slack send and a
 * successful email send from the same alert are independently visible in the
 * Logs screen and independently retryable.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Domain\Alerts;

use LSAW\Channels\Broadcast_Channel;
use LSAW\Channels\Channel_Registry;
use LSAW\Domain\Notifications\Recipient_Resolver;
use LSAW\Logging\Log_Entry;
use LSAW\Logging\Log_Repository;
use LSAW\Support\Options;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Dispatcher {

	/** @var Channel_Registry */
	private $channels;

	/** @var Recipient_Resolver */
	private $recipients;

	/** @var Log_Repository */
	private $logs;

	public function __construct( Channel_Registry $channels, Recipient_Resolver $recipients, Log_Repository $logs ) {
		$this->channels   = $channels;
		$this->recipients = $recipients;
		$this->logs       = $logs;
	}

	/**
	 * @param Alert_Context $context The alert to deliver.
	 * @return int Number of delivery attempts made.
	 */
	public function dispatch( Alert_Context $context ): int {
		$rule       = $context->rule();
		$recipients = $this->recipients->resolve( $rule, $context->product() );
		$wanted     = $rule ? $rule->channels() : array( 'email' );
		$logging    = (bool) Options::get( 'advanced.logging_enabled', true );
		$attempts   = 0;

		/**
		 * Fires immediately before an alert is delivered on any channel.
		 *
		 * @param \WC_Product $product
		 * @param string      $state
		 * @param int         $stock
		 * @param int         $threshold
		 */
		do_action( 'lsaw_before_send_alert', $context->product(), $context->state(), $context->stock(), $context->threshold() );

		/**
		 * Retained for backward compatibility with 2.x listeners.
		 *
		 * The branded WC_Email no longer sends itself off this action —
		 * Email_Channel drives delivery one recipient at a time so each gets
		 * its own log row and its own retry — but the action still fires with
		 * its original signature so third-party integrations keep working.
		 *
		 * @param \WC_Product $product
		 * @param string      $state
		 * @param int         $stock
		 * @param int         $threshold
		 */
		do_action( 'lsaw_send_low_stock_email', $context->product(), $context->state(), $context->stock(), $context->threshold() );

		foreach ( $wanted as $channel_id ) {
			$channel = $this->channels->get( $channel_id );

			if ( ! $channel || ! $channel->is_available() || ! $this->accepts( $channel, $context ) ) {
				continue;
			}

			/*
			 * A Slack or Discord webhook posts to one destination, not to a
			 * person, so looping the recipients would deliver the identical
			 * message once per email address on the alert. Its target label
			 * stands in as the log row's recipient so the Logs screen still
			 * shows where the message went.
			 */
			$targets = $channel instanceof Broadcast_Channel ? array( $channel->target() ) : $recipients;

			foreach ( $targets as $recipient ) {
				// A channel that blows up must not take the others down with
				// it — one misconfigured webhook should never stop the emails.
				try {
					$result = $channel->send( $context, $recipient );
				} catch ( \Throwable $e ) {
					$result = new \WP_Error( 'lsaw_channel_exception', $e->getMessage() );
				}

				++$attempts;

				if ( $logging ) {
					$this->logs->insert( Log_Entry::from_context( $context, $channel_id, $recipient, $result ) );
				}
			}
		}

		/**
		 * Fires after an alert has been delivered and logged.
		 *
		 * @param \WC_Product $product
		 * @param string      $state
		 * @param int         $stock
		 */
		do_action( 'lsaw_after_alert_sent', $context->product(), $context->state(), $context->stock() );

		return $attempts;
	}

	/**
	 * A channel may opt out of an alert (an event filter, "out of stock only").
	 * Skipping here means no log row claims a delivery that never happened.
	 */
	private function accepts( $channel, Alert_Context $context ): bool {
		return ! method_exists( $channel, 'accepts' ) || $channel->accepts( $context );
	}

	/**
	 * Deliver a queued batch: one summary email per recipient, and each alert
	 * individually on the other channels.
	 *
	 * @param \LSAW\Domain\Rules\Rule $rule  Rule the batch belongs to.
	 * @param Alert_Context[]          $items Queued alerts.
	 */
	public function dispatch_digest( $rule, array $items ) {
		$logging = (bool) Options::get( 'advanced.logging_enabled', true );
		$mail    = array();

		foreach ( $rule->channels() as $channel_id ) {
			$channel = $this->channels->get( $channel_id );

			if ( ! $channel || ! $channel->is_available() ) {
				continue;
			}

			foreach ( $items as $context ) {
				if ( ! $this->accepts( $channel, $context ) ) {
					continue;
				}

				if ( 'email' === $channel_id ) {
					foreach ( $this->recipients->resolve( $rule, $context->product() ) as $recipient ) {
						$mail[ $recipient ][] = $context;
					}
					continue;
				}

				$targets = $channel instanceof Broadcast_Channel
					? array( $channel->target() )
					: $this->recipients->resolve( $rule, $context->product() );

				foreach ( $targets as $recipient ) {
					try {
						$result = $channel->send( $context, $recipient );
					} catch ( \Throwable $e ) {
						$result = new \WP_Error( 'lsaw_channel_exception', $e->getMessage() );
					}

					if ( $logging ) {
						$this->logs->insert( Log_Entry::from_context( $context, $channel_id, $recipient, $result ) );
					}
				}
			}
		}

		foreach ( $mail as $recipient => $contexts ) {
			$result = $this->send_digest_email( $rule, $recipient, $contexts );

			if ( $logging ) {
				foreach ( $contexts as $context ) {
					$this->logs->insert( Log_Entry::from_context( $context, 'email', $recipient, $result ) );
				}
			}
		}
	}

	/**
	 * @return true|\WP_Error
	 */
	private function send_digest_email( $rule, string $recipient, array $contexts ) {
		$title = sprintf(
			/* translators: %s: rule name. */
			__( 'Stock alert summary: %s', 'wc-low-stock-alert' ),
			$rule->name()
		);

		$body = '<ul>';

		foreach ( $contexts as $context ) {
			$body .= '<li><a href="' . esc_url( (string) get_edit_post_link( $context->product_id(), '' ) ) . '">'
				. esc_html( $context->product_name() ) . '</a> — '
				. esc_html(
					sprintf(
						/* translators: 1: alert type, 2: stock, 3: threshold. */
						__( '%1$s (stock %2$d, threshold %3$d)', 'wc-low-stock-alert' ),
						$context->state_label(),
						$context->stock(),
						$context->threshold()
					)
				)
				. '</li>';
		}

		$body .= '</ul>';

		$headers = array( 'Content-Type: text/html; charset=UTF-8' );
		$from    = (string) Options::get( 'email.from_address', '' );

		if ( $from && is_email( $from ) ) {
			$name      = (string) Options::get( 'email.from_name', '' );
			$name      = '' !== $name ? $name : get_bloginfo( 'name' );
			$headers[] = 'From: ' . str_replace( array( "\r", "\n" ), '', wp_specialchars_decode( $name, ENT_QUOTES ) ) . ' <' . $from . '>';
		}

		if ( function_exists( 'WC' ) && WC()->mailer() ) {
			$body = WC()->mailer()->wrap_message( $title, $body );
		}

		return wp_mail( $recipient, $title . ' — ' . get_bloginfo( 'name' ), $body, $headers )
			? true
			: new \WP_Error( 'lsaw_digest_failed', __( 'WordPress could not send the summary email.', 'wc-low-stock-alert' ) );
	}
}
