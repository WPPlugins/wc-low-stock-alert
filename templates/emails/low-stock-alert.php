<?php
/**
 * Low-stock alert email (HTML).
 *
 * Uses WooCommerce's standard email header/footer so the store branding — logo
 * and colours from WooCommerce > Settings > Emails — is inherited.
 *
 * @package WC_Low_Stock_Alert
 *
 * @var string      $email_heading
 * @var \WC_Product $product
 * @var string      $state        low_stock | out_of_stock | back_in_stock | on_backorder
 * @var string      $state_label  Translated label for $state.
 * @var int         $stock
 * @var int         $threshold
 * @var string      $rule_name
 * @var string      $body         The Email settings tab's message, placeholders resolved.
 * @var \WC_Email   $email
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

do_action( 'woocommerce_email_header', $email_heading, $email );

$lsaw_messages = array(
	'low_stock'     => __( 'The following product has dropped to or below its low-stock threshold.', 'wc-low-stock-alert' ),
	'out_of_stock'  => __( 'The following product is now out of stock.', 'wc-low-stock-alert' ),
	'back_in_stock' => __( 'The following product is back in stock.', 'wc-low-stock-alert' ),
	'on_backorder'  => __( 'The following product is now on backorder.', 'wc-low-stock-alert' ),
);

// The store's own message wins when one is configured; the built-in line is the
// fallback so an unconfigured install still sends something that reads well.
$lsaw_intro = '' !== trim( (string) $body )
	? $body
	: ( $lsaw_messages[ $state ] ?? __( 'A product has reached a stock level that needs your attention.', 'wc-low-stock-alert' ) );

$lsaw_name = $product instanceof \WC_Product
	? ( $product->is_type( 'variation' ) ? wc_get_formatted_variation( $product, true ) : $product->get_name() )
	: '';
$lsaw_sku  = $product instanceof \WC_Product ? $product->get_sku() : '';
$lsaw_edit = $product instanceof \WC_Product ? get_edit_post_link( $product->get_id() ) : '';
?>

<p><?php echo wp_kses_post( $lsaw_intro ); ?></p>

<table cellspacing="0" cellpadding="6" style="width:100%; border:1px solid #e5e5e5;" border="1">
	<tbody>
		<tr>
			<th scope="row" style="text-align:left; width:35%;"><?php esc_html_e( 'Product', 'wc-low-stock-alert' ); ?></th>
			<td style="text-align:left;"><?php echo esc_html( $lsaw_name ); ?></td>
		</tr>
		<?php if ( $lsaw_sku ) : ?>
		<tr>
			<th scope="row" style="text-align:left;"><?php esc_html_e( 'SKU', 'wc-low-stock-alert' ); ?></th>
			<td style="text-align:left;"><?php echo esc_html( $lsaw_sku ); ?></td>
		</tr>
		<?php endif; ?>
		<tr>
			<th scope="row" style="text-align:left;"><?php esc_html_e( 'Stock remaining', 'wc-low-stock-alert' ); ?></th>
			<td style="text-align:left;"><?php echo esc_html( $stock ); ?></td>
		</tr>
		<tr>
			<th scope="row" style="text-align:left;"><?php esc_html_e( 'Threshold', 'wc-low-stock-alert' ); ?></th>
			<td style="text-align:left;"><?php echo esc_html( $threshold ); ?></td>
		</tr>
		<tr>
			<th scope="row" style="text-align:left;"><?php esc_html_e( 'Status', 'wc-low-stock-alert' ); ?></th>
			<td style="text-align:left;"><?php echo esc_html( $state_label ); ?></td>
		</tr>
		<?php if ( $rule_name ) : ?>
		<tr>
			<th scope="row" style="text-align:left;"><?php esc_html_e( 'Triggered by rule', 'wc-low-stock-alert' ); ?></th>
			<td style="text-align:left;"><?php echo esc_html( $rule_name ); ?></td>
		</tr>
		<?php endif; ?>
	</tbody>
</table>

<?php if ( $lsaw_edit ) : ?>
<p style="margin-top:16px;">
	<a href="<?php echo esc_url( $lsaw_edit ); ?>"><?php esc_html_e( 'Edit product stock', 'wc-low-stock-alert' ); ?></a>
</p>
<?php endif; ?>

<?php
do_action( 'woocommerce_email_footer', $email );
