<?php
/**
 * An alert rule, as a plain value object.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Domain\Rules;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class Rule {

	/** @var array<string,mixed> */
	private $data;

	/**
	 * @param array<string,mixed> $data Rule fields.
	 */
	public function __construct( array $data = array() ) {
		$this->data = array_merge(
			array(
				'id'                 => 0,
				'name'               => '',
				'description'        => '',
				'enabled'            => true,
				'priority'           => 0,
				'scope_type'         => 'all',
				'scope_ids'          => array(),
				'scope_labels'       => array(),
				'conditions'         => array(
					'join'  => 'AND',
					'items' => array(),
				),
				'channels'           => array( 'email' ),
				'recipients'         => array(),
				'cooldown'           => 21600,
				'frequency'          => 'instant',
				'prevent_duplicates' => true,
				'last_triggered'     => '',
			),
			$data
		);
	}

	public function id(): int {
		return (int) $this->data['id'];
	}

	public function name(): string {
		return (string) $this->data['name'];
	}

	public function enabled(): bool {
		return (bool) $this->data['enabled'];
	}

	public function priority(): int {
		return (int) $this->data['priority'];
	}

	public function scope_type(): string {
		return (string) $this->data['scope_type'];
	}

	/**
	 * @return int[]
	 */
	public function scope_ids(): array {
		return array_map( 'intval', (array) $this->data['scope_ids'] );
	}

	/**
	 * @return array{join:string,items:array}
	 */
	public function conditions(): array {
		return (array) $this->data['conditions'];
	}

	/**
	 * @return string[]
	 */
	public function channels(): array {
		$channels = array_values( array_filter( (array) $this->data['channels'] ) );

		return $channels ? $channels : array( 'email' );
	}

	/**
	 * @return array<int,array{type:string,value:string}>
	 */
	public function recipients(): array {
		return (array) $this->data['recipients'];
	}

	public function cooldown(): int {
		return (int) $this->data['cooldown'];
	}

	public function frequency(): string {
		return (string) $this->data['frequency'];
	}

	public function prevent_duplicates(): bool {
		return (bool) $this->data['prevent_duplicates'];
	}

	/**
	 * @param string $key     Field name.
	 * @param mixed  $fallback Fallback.
	 * @return mixed
	 */
	public function get( string $key, $fallback = null ) {
		return $this->data[ $key ] ?? $fallback;
	}

	/**
	 * @return array<string,mixed>
	 */
	public function to_array(): array {
		return $this->data;
	}

	/**
	 * Shape returned by the REST layer and consumed by the rule editor.
	 *
	 * @param int $matched_products Approximate product count in scope.
	 * @return array<string,mixed>
	 */
	public function to_rest( int $matched_products = 0 ): array {
		return array(
			'id'                 => $this->id(),
			'name'               => $this->name(),
			'description'        => (string) $this->data['description'],
			'enabled'            => $this->enabled(),
			'priority'           => $this->priority(),
			'scope'              => array(
				'type'   => $this->scope_type(),
				'ids'    => $this->scope_ids(),
				'labels' => array_values( (array) $this->data['scope_labels'] ),
			),
			'conditions'         => $this->conditions(),
			'channels'           => $this->channels(),
			'recipients'         => $this->recipients(),
			'cooldown'           => $this->cooldown(),
			'frequency'          => $this->frequency(),
			'prevent_duplicates' => $this->prevent_duplicates(),
			'last_triggered'     => (string) $this->data['last_triggered'],
			'matched_products'   => $matched_products,
		);
	}
}
