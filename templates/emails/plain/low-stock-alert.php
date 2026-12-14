<?php
/**
 * Low-stock alert email (plain text).
 *
 * @package WC_Low_Stock_Alert
 *
 * @var string      $email_heading
 * @var \WC_Product $product
 * @var string      $state
 * @var string      $state_label
 * @var int         $stock
 * @var int         $threshold
 * @var string      $rule_name
 * @var string      $body
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

$lsaw_name = $product instanceof \WC_Product
	? ( $product->is_type( 'variation' ) ? wc_get_formatted_variation( $product, true ) : $product->get_name() )
	: '';
$lsaw_sku  = $product instanceof \WC_Product ? $product->get_sku() : '';
$lsaw_edit = $product instanceof \WC_Product ? get_edit_post_link( $product->get_id(), '' ) : '';

echo '= ' . esc_html( wp_strip_all_tags( $email_heading ) ) . " =\n\n";

if ( '' !== trim( (string) $body ) ) {
	echo esc_html( wp_strip_all_tags( $body ) ) . "\n\n";
}

echo esc_html__( 'Product', 'wc-low-stock-alert' ) . ': ' . esc_html( $lsaw_name ) . "\n";

if ( $lsaw_sku ) {
	echo esc_html__( 'SKU', 'wc-low-stock-alert' ) . ': ' . esc_html( $lsaw_sku ) . "\n";
}

echo esc_html__( 'Stock remaining', 'wc-low-stock-alert' ) . ': ' . esc_html( $stock ) . "\n";
echo esc_html__( 'Threshold', 'wc-low-stock-alert' ) . ': ' . esc_html( $threshold ) . "\n";
echo esc_html__( 'Status', 'wc-low-stock-alert' ) . ': ' . esc_html( $state_label ) . "\n";

if ( $rule_name ) {
	echo esc_html__( 'Triggered by rule', 'wc-low-stock-alert' ) . ': ' . esc_html( $rule_name ) . "\n";
}

if ( $lsaw_edit ) {
	echo "\n" . esc_html__( 'Edit product stock', 'wc-low-stock-alert' ) . ': ' . esc_url_raw( $lsaw_edit ) . "\n";
}

echo "\n" . esc_html( apply_filters( 'woocommerce_email_footer_text', get_option( 'woocommerce_email_footer_text' ) ) ) . "\n";
