<?php
/**
 * Shared sanitizers referenced from REST `args` declarations, so a controller's
 * argument schema stays declarative instead of growing closures.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Support;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class Sanitizer {

	/** Alert states the engine, the log table and the UI all share. */
	const ALERT_TYPES = array( 'low_stock', 'out_of_stock', 'back_in_stock', 'on_backorder' );

	/** Delivery outcomes. `pending` doubles as the digest queue. */
	const STATUSES = array( 'sent', 'failed', 'pending' );

	/** Rule scope kinds, matching the editor's five scope cards. */
	const SCOPES = array( 'all', 'products', 'categories', 'tags', 'variations' );

	/** Condition fields the evaluator implements. The UI must offer exactly these. */
	const CONDITION_FIELDS = array( 'stock_quantity', 'product_category', 'product_tag', 'stock_status', 'price' );

	/** Condition operators the evaluator implements. */
	const CONDITION_OPERATORS = array( 'lt', 'lte', 'gt', 'gte', 'eq', 'is', 'is_not' );

	/**
	 * Filter a list down to valid, unique, lowercase email addresses.
	 *
	 * @param mixed $value Raw list.
	 * @return string[]
	 */
	public static function email_list( $value ): array {
		$out = array();

		foreach ( (array) $value as $entry ) {
			$entry = trim( (string) $entry );
			if ( '' === $entry || ! is_email( $entry ) ) {
				continue;
			}
			$out[] = strtolower( sanitize_email( $entry ) );
		}

		return array_values( array_unique( $out ) );
	}

	/**
	 * Reject a list containing any non-blank invalid email, naming the offender.
	 *
	 * Used on write paths where silently dropping a typo would leave the user
	 * believing they had saved a recipient.
	 *
	 * @param mixed $value Raw list.
	 * @return string[]|\WP_Error
	 */
	public static function strict_email_list( $value ) {
		$out = array();

		foreach ( (array) $value as $entry ) {
			$entry = trim( (string) $entry );
			if ( '' === $entry ) {
				continue;
			}
			if ( ! is_email( $entry ) ) {
				return new \WP_Error(
					'lsaw_invalid_email',
					/* translators: %s: the offending email address. */
					sprintf( __( '"%s" is not a valid email address.', 'wc-low-stock-alert' ), $entry ),
					array( 'status' => 400 )
				);
			}
			$out[] = strtolower( sanitize_email( $entry ) );
		}

		return array_values( array_unique( $out ) );
	}

	/**
	 * @param mixed $value Raw value.
	 * @param int   $min   Lower bound.
	 * @param int   $max   Upper bound.
	 * @return int
	 */
	public static function int_range( $value, int $min, int $max ): int {
		return max( $min, min( $max, (int) $value ) );
	}

	/**
	 * @param mixed    $value   Raw value.
	 * @param string[] $allowed Allowed values.
	 * @param string   $fallback Fallback when the value is not allowed.
	 * @return string
	 */
	public static function enum( $value, array $allowed, string $fallback ): string {
		$value = is_scalar( $value ) ? (string) $value : '';

		return in_array( $value, $allowed, true ) ? $value : $fallback;
	}

	/**
	 * A `Y-m-d` or `Y-m-d H:i:s` date, or '' when unparseable.
	 *
	 * @param mixed $value Raw value.
	 * @return string
	 */
	public static function date_string( $value, bool $end_of_day = false ): string {
		$value = trim( (string) $value );

		if ( '' === $value ) {
			return '';
		}

		// A bare date as an upper bound means "including that day", not
		// "up to its first second".
		if ( $end_of_day && preg_match( '/^\d{4}-\d{2}-\d{2}$/', $value ) ) {
			$value .= ' 23:59:59';
		}

		$ts = strtotime( $value );

		return $ts ? gmdate( 'Y-m-d H:i:s', $ts ) : '';
	}

	/**
	 * Normalise a rule's config blob into the exact shape the evaluator reads.
	 *
	 * Anything unrecognised is dropped rather than stored: a config that can
	 * hold a field the evaluator does not implement is a rule that silently
	 * never fires.
	 *
	 * @param mixed $value Raw config.
	 * @return array
	 */
	public static function rule_config( $value ): array {
		$value = is_array( $value ) ? $value : array();

		$items = array();
		foreach ( (array) ( $value['conditions']['items'] ?? array() ) as $item ) {
			$field    = self::enum( $item['field'] ?? '', self::CONDITION_FIELDS, '' );
			$operator = self::enum( $item['operator'] ?? '', self::CONDITION_OPERATORS, '' );

			if ( '' === $field || '' === $operator ) {
				continue;
			}

			$items[] = array(
				'field'    => $field,
				'operator' => $operator,
				'value'    => sanitize_text_field( (string) ( $item['value'] ?? '' ) ),
			);
		}

		$recipients = array();
		foreach ( (array) ( $value['recipients'] ?? array() ) as $recipient ) {
			$type = self::enum( $recipient['type'] ?? '', array( 'role', 'email' ), 'email' );
			$raw  = trim( (string) ( $recipient['value'] ?? '' ) );

			if ( '' === $raw ) {
				continue;
			}
			if ( 'email' === $type && ! is_email( $raw ) ) {
				continue;
			}

			$recipients[] = array(
				'type'  => $type,
				'value' => 'email' === $type ? strtolower( sanitize_email( $raw ) ) : sanitize_key( $raw ),
			);
		}

		return array(
			'conditions'         => array(
				'join'  => self::enum( $value['conditions']['join'] ?? 'AND', array( 'AND', 'OR' ), 'AND' ),
				'items' => $items,
			),
			'channels'           => array_values( array_filter( array_map( 'sanitize_key', (array) ( $value['channels'] ?? array( 'email' ) ) ) ) ),
			'recipients'         => $recipients,
			'cooldown'           => self::int_range( $value['cooldown'] ?? 21600, 0, YEAR_IN_SECONDS ),
			'frequency'          => self::enum( $value['frequency'] ?? 'instant', array( 'instant', 'daily', 'weekly' ), 'instant' ),
			'prevent_duplicates' => ! empty( $value['prevent_duplicates'] ),
		);
	}

	/**
	 * Clean an add-on's settings against the fields it declares. Keys the
	 * add-on does not declare are dropped.
	 *
	 * @param array $fields   Field declarations from the add-on's settings schema.
	 * @param array $settings Raw values.
	 * @return array
	 */
	public static function addon_settings( array $fields, array $settings ): array {
		$clean = array();

		foreach ( $fields as $field ) {
			$key = $field['key'] ?? '';

			if ( '' === $key || ! array_key_exists( $key, $settings ) ) {
				continue;
			}

			$value = $settings[ $key ];

			if ( 'toggle' === ( $field['type'] ?? '' ) ) {
				$clean[ $key ] = rest_sanitize_boolean( $value );
				continue;
			}

			$value = is_scalar( $value ) ? trim( (string) $value ) : '';

			if ( 'select' === ( $field['type'] ?? '' ) ) {
				$clean[ $key ] = self::enum( $value, array_column( (array) ( $field['options'] ?? array() ), 'value' ), (string) ( $field['value'] ?? '' ) );
			} elseif ( in_array( $key, array( 'webhook_url', 'endpoint_url' ), true ) ) {
				$clean[ $key ] = esc_url_raw( $value, array( 'http', 'https' ) );
			} elseif ( in_array( $key, array( 'secret', 'auth_token', 'mention' ), true ) ) {
				// Credentials and Discord's <@&id> syntax must survive intact,
				// which sanitize_text_field() would not allow.
				$clean[ $key ] = (string) preg_replace( '/[\x00-\x1F\x7F]/', '', $value );
			} else {
				$clean[ $key ] = sanitize_text_field( $value );
			}
		}

		return $clean;
	}
}
