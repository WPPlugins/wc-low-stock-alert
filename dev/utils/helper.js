import axios from 'axios';
import { __ } from '@wordpress/i18n';

/**
 * The ONE module allowed to read `window.LSAWGlobal`.
 *
 * Everything else imports the named exports below. That is the seam that makes
 * the app testable and gives a renamed bootstrap key exactly one place to
 * change — so keep it that way.
 */
const G = window.LSAWGlobal || {};

const {
	rest_url = '',
	nonce = '',
	rest_namespace = 'lsaw/v1',
	settings = {},
	version = '',
	logs_url = '',
	initial_route = '',
	checkout_urls = {},
	pro_active = false,
	upgrade_url = '',
	capabilities = {},
	license = {},
	active_addons = [],
	addons = [],
	channels = [],
	roles = {},
	admin_url = '',
	currency = '$',
	currency_code = '',
	menu_slug = 'low-stock',
	menu_items = [],
	theme = 'light',
	date_format = 'M j, Y',
	time_format = 'H:i',
} = G;

export {
	rest_namespace,
	settings as bootstrapSettings,
	version,
	logs_url as logsUrl,
	initial_route as initialRoute,
	pro_active as proActive,
	upgrade_url as upgradeUrl,
	checkout_urls as checkoutUrls,
	active_addons as bootstrapActiveAddons,
	addons as bootstrapAddons,
	channels as bootstrapChannels,
	roles as roleLabels,
	admin_url as adminUrl,
	currency as currencySymbol,
	currency_code as currencyCode,
	menu_slug as menuSlug,
	menu_items as menuItems,
	theme as bootstrapTheme,
	date_format as dateFormat,
	time_format as timeFormat,
	license as bootstrapLicense,
};

/** True when the current user may manage the plugin at all. */
export const canManage = capabilities?.manage !== false;

/**
 * Shared axios instance. baseURL is the WP REST root; the nonce header is what
 * lets cookie-authenticated admin requests through.
 */
export const API = axios.create( {
	baseURL: rest_url,
	headers: {
		'content-type': 'application/json',
		'X-WP-Nonce': nonce,
	},
} );

/** Prefix a plugin route with the namespace, so callers pass `/rules`. */
/** Where the plugin's own images are served from. */
export const imagesUrl = G.images_url || '';

export const route = ( path ) => `${ rest_namespace }${ path }`;

/**
 * Normalize an axios/WP error into a display string.
 *
 * @param {*} e Caught error.
 * @return {string} Human-readable message.
 */
export const resolveError = ( e ) =>
	e?.response?.data?.message ||
	e?.message ||
	__( 'Something went wrong. Please try again.', 'wc-low-stock-alert' );

/**
 * Read the pagination headers a list route sends.
 *
 * @param {Object} response Axios response.
 * @return {{total: number, totalPages: number}} Pagination state.
 */
export const readPagination = ( response ) => ( {
	total: Number( response?.headers?.[ 'x-wp-total' ] ?? 0 ),
	totalPages: Number( response?.headers?.[ 'x-wp-totalpages' ] ?? 1 ),
} );

/**
 * Format a MySQL datetime for display.
 *
 * The server sends site-local MySQL strings and lets the UI format them, so
 * the string is parsed as local rather than as UTC — appending a Z here would
 * shift every timestamp by the site's offset.
 *
 * @param {string} value MySQL datetime.
 * @return {string} Display string.
 */
export const formatDateTime = ( value ) => {
	if ( ! value ) {
		return '—';
	}

	const parsed = new Date( String( value ).replace( ' ', 'T' ) );

	if ( Number.isNaN( parsed.getTime() ) ) {
		return String( value );
	}

	return parsed.toLocaleString( undefined, {
		month: 'short',
		day: 'numeric',
		hour: '2-digit',
		minute: '2-digit',
	} );
};

/** Human label for a stored alert type. */
export const alertTypeLabel = ( type ) =>
	( {
		low_stock: __( 'Low stock', 'wc-low-stock-alert' ),
		out_of_stock: __( 'Out of stock', 'wc-low-stock-alert' ),
		back_in_stock: __( 'Back in stock', 'wc-low-stock-alert' ),
		on_backorder: __( 'Backorder', 'wc-low-stock-alert' ),
		in_stock: __( 'Healthy', 'wc-low-stock-alert' ),
	} )[ type ] || __( 'Stock alert', 'wc-low-stock-alert' );

/**
 * Tag an outbound link, so the website's analytics can tell which button in
 * the plugin sent the visit. Nothing about the store or the user goes in it.
 *
 * @param {string} url     Destination without a query string.
 * @param {string} content Where in the plugin the link sits.
 * @return {string} URL with UTM parameters.
 */
export const utmLink = ( url, content ) =>
	`${ url }?${ new URLSearchParams( {
		utm_source: 'wc-low-stock-alert',
		utm_medium: 'plugin',
		utm_campaign: 'admin',
		utm_content: content,
	} ) }`;

/** Human label for a product's current stock state. */
export const stockStateLabel = ( state ) =>
	( {
		in_stock: __( 'In stock', 'wc-low-stock-alert' ),
		low_stock: __( 'Low stock', 'wc-low-stock-alert' ),
		out_of_stock: __( 'Out of stock', 'wc-low-stock-alert' ),
		on_backorder: __( 'Backorder', 'wc-low-stock-alert' ),
	} )[ state ] || state;

/** Human label for a delivery status. */
export const statusLabel = ( status ) =>
	( {
		sent: __( 'Sent', 'wc-low-stock-alert' ),
		failed: __( 'Failed', 'wc-low-stock-alert' ),
		pending: __( 'Pending', 'wc-low-stock-alert' ),
	} )[ status ] || status;

/**
 * Human label for a delivery channel id.
 *
 * The channel list is server-driven (`channels` is [{ id, label }], exported
 * as `bootstrapChannels`),
 * so the label is looked up there first and only falls back to title-casing
 * the id for a channel this build has never heard of. Printing the raw id was
 * how "email", "slack" and "webhooks" ended up in the Logs table and the rule
 * summary as lowercase slugs, beside filter dropdowns that spelled the same
 * channels properly.
 */
export const channelLabel = ( id ) => {
	const match = ( channels || [] ).find( ( channel ) => channel.id === id );

	if ( match?.label ) {
		return match.label;
	}

	return String( id || '' )
		.replace( /[_-]+/g, ' ' )
		.replace( /\b\w/g, ( c ) => c.toUpperCase() );
};

/**
 * Human label for a trigger source — what made the plugin evaluate the rule.
 * Unknown sources are humanised rather than hidden: a trigger added by an
 * add-on should still read as words.
 */
export const triggerLabel = ( source ) =>
	( {
		stock_change: __( 'Stock change', 'wc-low-stock-alert' ),
		order_paid: __( 'Order paid', 'wc-low-stock-alert' ),
		order_refunded: __( 'Order refunded', 'wc-low-stock-alert' ),
		manual: __( 'Manual', 'wc-low-stock-alert' ),
		cron: __( 'Scheduled check', 'wc-low-stock-alert' ),
		import: __( 'Product import', 'wc-low-stock-alert' ),
	} )[ source ] ||
	String( source || '' )
		.replace( /[_-]+/g, ' ' )
		.replace( /^\w/, ( c ) => c.toUpperCase() );

/** Cooldown options shared by the rule editor and the Alerts settings tab. */
export const cooldownOptions = () => [
	{ value: 0, label: __( 'No cooldown', 'wc-low-stock-alert' ) },
	{ value: 3600, label: __( '1 hour', 'wc-low-stock-alert' ) },
	{ value: 21600, label: __( '6 hours', 'wc-low-stock-alert' ) },
	{ value: 86400, label: __( '24 hours', 'wc-low-stock-alert' ) },
];
