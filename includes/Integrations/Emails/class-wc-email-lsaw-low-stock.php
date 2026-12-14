<?php
/**
 * The branded low-stock WC_Email.
 *
 * A proper WooCommerce email rather than a raw wp_mail(), so alerts inherit the
 * store's email header/footer branding and can be styled from
 * WooCommerce > Settings > Emails.
 *
 * In 3.0.0 the class no longer sends itself off `lsaw_send_low_stock_email`.
 * Delivery is driven by Email_Channel, one call per recipient, so each
 * recipient gets its own log row and its own retry. The action still fires from
 * the dispatcher for third-party listeners.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Integrations\Emails;

use LSAW\Domain\Alerts\Alert_Context;
use LSAW\Support\Options;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

if ( ! class_exists( '\WC_Email' ) ) {
	return;
}

class WC_Email_LSAW_Low_Stock extends \WC_Email {

	/** @var Alert_Context|null Context of the message currently being sent. */
	private $context = null;

	public function __construct() {
		$this->id             = 'lsaw_low_stock';
		$this->title          = __( 'Low Stock Alert', 'wc-low-stock-alert' );
		$this->description    = __( 'Sent to configured recipients when a product stock level crosses the low-stock or out-of-stock threshold.', 'wc-low-stock-alert' );
		$this->template_html  = 'emails/low-stock-alert.php';
		$this->template_plain = 'emails/plain/low-stock-alert.php';
		$this->template_base  = LSAW_PLUGIN_PATH . 'templates/';
		$this->placeholders   = array(
			'{product_name}' => '',
			'{sku}'          => '',
			'{stock}'        => '',
			'{threshold}'    => '',
			'{alert_type}'   => '',
			'{state}'        => '',
		);

		parent::__construct();
	}

	/**
	 * Send one alert to one recipient.
	 *
	 * Returns NULL rather than false when the email is switched off, because
	 * "we never tried" and "we tried and wp_mail() said false" need different
	 * answers from the caller — the first is a settings problem, the second is
	 * a delivery problem, and collapsing them into one false loses that.
	 *
	 * @param Alert_Context $context   The alert being delivered.
	 * @param string        $recipient A single email address.
	 * @return bool|null wp_mail()'s verdict, or null when nothing was attempted.
	 */
	public function send_to( Alert_Context $context, string $recipient ): ?bool {
		if ( ! $this->is_enabled() ) {
			return null;
		}

		$this->context      = $context;
		$this->object       = $context->product();
		$this->placeholders = array_merge(
			$this->placeholders,
			$context->placeholders(),
			array( '{state}' => $context->state() )
		);
		$this->recipient    = $recipient;

		return (bool) $this->send(
			$recipient,
			$this->build_subject( $context ),
			$this->get_content(),
			$this->get_headers(),
			$this->get_attachments()
		);
	}

	/**
	 * Subject from the Email settings tab's template, falling back to the
	 * WooCommerce email settings field, then to a sensible default.
	 *
	 * @param Alert_Context $context The alert being delivered.
	 * @return string
	 */
	private function build_subject( Alert_Context $context ): string {
		$template = trim( (string) Options::get( 'email.subject', '' ) );

		if ( '' === $template ) {
			$template = (string) $this->get_option( 'subject', $this->get_default_subject() );
		}

		return $this->format_string( $template );
	}

	/**
	 * From-name override, so the Email settings tab actually takes effect.
	 *
	 * The optional $from_name parameter mirrors WC_Email::get_from_name() and
	 * must stay in the signature — PHP 8 raises a fatal on an incompatible
	 * override, which is enough to block activation of the whole plugin.
	 *
	 * @param string $from_name Name passed through by WooCommerce.
	 * @return string
	 */
	public function get_from_name( $from_name = '' ) {
		$name = trim( (string) Options::get( 'email.from_name', '' ) );

		return $name ? wp_specialchars_decode( $name, ENT_QUOTES ) : parent::get_from_name( $from_name );
	}

	/**
	 * @return string
	 */
	public function get_from_address( $from_email = '' ) {
		$address = trim( (string) Options::get( 'email.from_address', '' ) );

		return ( $address && is_email( $address ) )
			? sanitize_email( $address )
			: parent::get_from_address( $from_email );
	}

	/**
	 * Recipients resolved from plugin settings.
	 *
	 * Kept for the WooCommerce settings screen, which shows a recipient field
	 * for every email. Actual delivery uses Recipient_Resolver.
	 *
	 * @param \WC_Product|null $product Product in context, for Pro routing.
	 * @return string Comma-separated addresses.
	 */
	public function get_configured_recipients( $product = null ): string {
		$emails = Options::global_recipients();

		if ( ! $emails ) {
			$emails = array( (string) get_option( 'admin_email' ) );
		}

		/**
		 * Filter the resolved recipient list before sending.
		 *
		 * @param string[]         $emails
		 * @param \WC_Product|null $product
		 */
		$emails = apply_filters( 'lsaw_alert_recipients', $emails, $product );

		return implode( ',', array_unique( array_filter( array_map( 'sanitize_email', (array) $emails ) ) ) );
	}

	public function get_default_subject() {
		return __( '{alert_type}: {product_name}', 'wc-low-stock-alert' );
	}

	public function get_default_heading() {
		$headings = array(
			'out_of_stock'  => __( 'Out of stock alert', 'wc-low-stock-alert' ),
			'back_in_stock' => __( 'Back in stock', 'wc-low-stock-alert' ),
			'on_backorder'  => __( 'Backorder alert', 'wc-low-stock-alert' ),
		);

		$state = $this->context ? $this->context->state() : '';

		return $headings[ $state ] ?? __( 'Low stock alert', 'wc-low-stock-alert' );
	}

	/**
	 * A heading the store typed in WooCommerce wins; the stock one follows the
	 * alert type.
	 */
	public function get_heading() {
		$custom = trim( (string) $this->get_option( 'heading', '' ) );

		if ( '' === $custom || __( 'Low stock alert', 'wc-low-stock-alert' ) === $custom ) {
			$custom = $this->get_default_heading();
		}

		return apply_filters( 'woocommerce_email_heading_' . $this->id, $this->format_string( $custom ), $this->object, $this );
	}

	/**
	 * @return array<string,mixed>
	 */
	private function template_args( bool $plain ): array {
		$context = $this->context;

		return array(
			'email_heading' => $this->format_string( $this->get_heading() ),
			'product'       => $this->object,
			'state'         => $context ? $context->state() : '',
			'state_label'   => $context ? $context->state_label() : '',
			'stock'         => $context ? $context->stock() : 0,
			'threshold'     => $context ? $context->threshold() : 0,
			'rule_name'     => $context ? $context->rule_name() : '',
			'body'          => $this->format_string( (string) Options::get( 'email.message', '' ) ),
			'sent_to_admin' => false,
			'plain_text'    => $plain,
			'email'         => $this,
		);
	}

	public function get_content_html() {
		return wc_get_template_html( $this->template_html, $this->template_args( false ), '', $this->template_base );
	}

	public function get_content_plain() {
		return wc_get_template_html( $this->template_plain, $this->template_args( true ), '', $this->template_base );
	}
}
