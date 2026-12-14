<?php
/**
 * One alert, carried immutably through dedup, dispatch, channels and logging.
 *
 * Exists so "one log row per recipient per channel" is possible without
 * threading eight arguments through five methods, and so a log row can keep a
 * snapshot of the values as they were at send time.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Domain\Alerts;

use LSAW\Domain\Rules\Rule;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class Alert_Context {

	/** @var \WC_Product */
	private $product;

	/** @var string */
	private $state;

	/** @var int */
	private $stock;

	/** @var int */
	private $threshold;

	/** @var Rule|null */
	private $rule;

	/** @var string */
	private $source;

	/**
	 * @param \WC_Product $product   Product the alert is about.
	 * @param string      $state     Alert type.
	 * @param int         $stock     Stock at send time.
	 * @param int         $threshold Threshold at send time.
	 * @param Rule|null   $rule      Matched rule, when one applies.
	 * @param string      $source    Detection source.
	 */
	public function __construct( \WC_Product $product, string $state, int $stock, int $threshold, ?Rule $rule, string $source ) {
		$this->product   = $product;
		$this->state     = $state;
		$this->stock     = $stock;
		$this->threshold = $threshold;
		$this->rule      = $rule;
		$this->source    = $source;
	}

	public function product(): \WC_Product {
		return $this->product;
	}

	public function product_id(): int {
		return $this->product->get_id();
	}

	/**
	 * Variation-aware display name, so logs and emails read
	 * "Hoodie – Blue, Large" rather than just the parent product name.
	 *
	 * @return string
	 */
	public function product_name(): string {
		// get_name() already reads "Hoodie - Blue" for a variation. Titles are
		// stored entity-encoded, so decode here and escape where printed.
		return wp_specialchars_decode( $this->product->get_name(), ENT_QUOTES );
	}

	public function sku(): string {
		return (string) $this->product->get_sku();
	}

	public function state(): string {
		return $this->state;
	}

	public function stock(): int {
		return $this->stock;
	}

	public function threshold(): int {
		return $this->threshold;
	}

	public function rule(): ?Rule {
		return $this->rule;
	}

	public function rule_id(): int {
		return $this->rule ? $this->rule->id() : 0;
	}

	public function rule_name(): string {
		return $this->rule ? $this->rule->name() : __( 'Global fallback', 'wc-low-stock-alert' );
	}

	public function source(): string {
		return $this->source;
	}

	/**
	 * Human label for the alert type, used in subjects and message bodies.
	 *
	 * @return string
	 */
	public function state_label(): string {
		$labels = array(
			'low_stock'     => __( 'Low stock', 'wc-low-stock-alert' ),
			'out_of_stock'  => __( 'Out of stock', 'wc-low-stock-alert' ),
			'back_in_stock' => __( 'Back in stock', 'wc-low-stock-alert' ),
			'on_backorder'  => __( 'Backorder', 'wc-low-stock-alert' ),
		);

		return $labels[ $this->state ] ?? __( 'Stock alert', 'wc-low-stock-alert' );
	}

	/**
	 * Frozen values for the log row's `context` column.
	 *
	 * The log drawer renders from this, so it keeps showing what actually
	 * happened even after the product is renamed or deleted.
	 *
	 * @return array<string,mixed>
	 */
	public function snapshot(): array {
		return array(
			'product_id'   => $this->product_id(),
			'product_name' => $this->product_name(),
			'sku'          => $this->sku(),
			'stock'        => $this->stock,
			'threshold'    => $this->threshold,
			'state'        => $this->state,
			'state_label'  => $this->state_label(),
			'rule_id'      => $this->rule_id(),
			'rule_name'    => $this->rule_name(),
			'source'       => $this->source,
			'edit_url'     => get_edit_post_link( $this->product_id(), '' ),
			'sent_at'      => current_time( 'mysql' ),
		);
	}

	/**
	 * Placeholder map for the Email settings tab's subject and message fields.
	 *
	 * @return array<string,string>
	 */
	public function placeholders(): array {
		return array(
			'{product_name}' => $this->product_name(),
			'{sku}'          => $this->sku(),
			'{stock}'        => (string) $this->stock,
			'{threshold}'    => (string) $this->threshold,
			'{alert_type}'   => $this->state_label(),
			'{rule_name}'    => $this->rule_name(),
		);
	}
}
