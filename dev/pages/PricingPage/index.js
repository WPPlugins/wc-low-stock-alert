import React, { useEffect, useRef, useState } from 'react';
import { __, _n, sprintf } from '@wordpress/i18n';
import {
	LuArrowRight,
	LuBookOpen,
	LuCheck,
	LuFileText,
	LuKeyRound,
	LuLayoutGrid,
	LuLifeBuoy,
	LuPlus,
	LuRefreshCw,
	LuShoppingCart,
	LuSlidersHorizontal,
	LuSmartphone,
	LuStore,
	LuUsers,
	LuWarehouse,
	LuX,
	LuZap,
} from 'react-icons/lu';
import Button from '@Components/Button';
import {
	checkoutUrls,
	currencyCode,
	currencySymbol,
	imagesUrl,
	upgradeUrl,
	utmLink,
} from '@Utils/helper';
import { readLicense } from '@Utils/license';

/**
 * The upgrade screen (`#/pricing`). Reached only from an upgrade CTA, so it has
 * no submenu item of its own.
 *
 * Every claim here is checkable against the plugin: the Free limits are the ones
 * the PHP enforces, and anything not shipped yet says "coming soon".
 *
 * Styles live in assets/scss/upgrade.scss under `.lsaw-up`.
 */

/** Licences are sold in US dollars, whatever currency the store trades in. */
const LICENCE_CURRENCY = { code: 'USD', symbol: '$' };

const DOCS_URL = utmLink(
	'https://lowstock.vercel.app/documentation/installation/',
	'pricing-docs'
);
const SUPPORT_URL = utmLink(
	'https://wordpress.org/support/plugin/wc-low-stock-alert/',
	'pricing-support'
);

/**
 * The paid tiers. Prices are placeholders until the store is live. The Lifetime
 * switch appears only once EVERY tier has a `lifetime` price.
 */
const PLANS = () => [
	{
		id: 'single',
		icon: LuStore,
		name: __( 'Single site', 'wc-low-stock-alert' ),
		blurb: __(
			'One store. Everything in Pro, nothing held back.',
			'wc-low-stock-alert'
		),
		seats: 1,
		price: { yearly: 49, lifetime: null },
	},
	{
		id: 'growth',
		icon: LuWarehouse,
		name: __( 'Growth', 'wc-low-stock-alert' ),
		blurb: __(
			'For a brand running a few storefronts or a staging copy.',
			'wc-low-stock-alert'
		),
		seats: 5,
		price: { yearly: 99, lifetime: null },
	},
	{
		id: 'agency',
		icon: LuLayoutGrid,
		name: __( 'Agency', 'wc-low-stock-alert' ),
		blurb: __(
			'Put it on every client store you look after.',
			'wc-low-stock-alert'
		),
		seats: 25,
		price: { yearly: 199, lifetime: null },
	},
];

const siteCount = ( n ) =>
	sprintf(
		/* translators: %d: number of sites. */
		_n( '%d site', '%d sites', n, 'wc-low-stock-alert' ),
		n
	);

const INCLUDED = () => [
	__( 'Unlimited alert rules, priority-ordered', 'wc-low-stock-alert' ),
	__( 'Rules scoped by tag or single variation', 'wc-low-stock-alert' ),
	__( 'Products screen: bulk thresholds and muting', 'wc-low-stock-alert' ),
	__( 'Any role, unlimited and per-rule recipients', 'wc-low-stock-alert' ),
	__( 'Notification logs with retry and CSV export', 'wc-low-stock-alert' ),
	__( 'Twilio SMS and Custom Webhook Events add-ons', 'wc-low-stock-alert' ),
	__( 'Webhook retries, Discord mentions, Slack channel and prefix', 'wc-low-stock-alert' ),
	__( 'CSV attached to the report email', 'wc-low-stock-alert' ),
	__( 'Updates and priority support', 'wc-low-stock-alert' ),
];

const ALREADY_FREE = () => [
	__( 'Low stock, out of stock and backorder alerts', 'wc-low-stock-alert' ),
	__( 'Back in stock alerts', 'wc-low-stock-alert' ),
	__( 'One alert rule with AND / OR conditions', 'wc-low-stock-alert' ),
	__( 'WooCommerce per-product low stock threshold', 'wc-low-stock-alert' ),
	__( 'Instant, daily or weekly delivery', 'wc-low-stock-alert' ),
	__( 'Administrator, Shop Manager and 2 extra emails', 'wc-low-stock-alert' ),
	__( 'Email, Slack, Discord and Webhooks', 'wc-low-stock-alert' ),
	__( 'Reports & Analytics add-on', 'wc-low-stock-alert' ),
	__( 'Stock dashboard and inventory list', 'wc-low-stock-alert' ),
];

/** Each Free limit, what it costs, and what Pro does about it. */
const PAINS = () => [
	{
		icon: LuSlidersHorizontal,
		limit: __( 'Free: 1 rule', 'wc-low-stock-alert' ),
		title: __( 'One rule for your entire catalogue', 'wc-low-stock-alert' ),
		body: __(
			'A threshold of five makes sense for a pallet of mugs and is far too late for the product that carries your month. Free gives you exactly one rule, so one of those two is always wrong.',
			'wc-low-stock-alert'
		),
		fix: __(
			'Unlimited rules, ordered by priority. The first match wins.',
			'wc-low-stock-alert'
		),
		when: __( 'With Pro', 'wc-low-stock-alert' ),
	},
	{
		icon: LuUsers,
		limit: __( 'Free: 2 extra emails', 'wc-low-stock-alert' ),
		title: __(
			'Two people on the email, and one of them is on leave',
			'wc-low-stock-alert'
		),
		body: __(
			'The alert fires perfectly and lands in an inbox nobody opens until Monday. By then the listing has been out of stock all weekend.',
			'wc-low-stock-alert'
		),
		fix: __(
			'Unlimited recipients, any role, and a different list per rule.',
			'wc-low-stock-alert'
		),
		when: __( 'With Pro', 'wc-low-stock-alert' ),
	},
	{
		icon: LuSmartphone,
		limit: __( 'Free: no SMS', 'wc-low-stock-alert' ),
		title: __( 'You find out from a customer', 'wc-low-stock-alert' ),
		body: __(
			'Email is the wrong channel for the item that just hit zero on your best-selling size. The person who can reorder it has a phone in their pocket, not an inbox open.',
			'wc-low-stock-alert'
		),
		fix: __(
			'The Twilio SMS add-on texts whoever is on shift the moment stock hits zero.',
			'wc-low-stock-alert'
		),
		when: __( 'With Pro', 'wc-low-stock-alert' ),
	},
	{
		icon: LuFileText,
		limit: __( 'Free: no log screen', 'wc-low-stock-alert' ),
		title: __( 'No record of what was ever sent', 'wc-low-stock-alert' ),
		body: __(
			'Something went out of stock quietly and nobody can say whether an alert fired, to whom, or whether it bounced. You are debugging your inventory from memory.',
			'wc-low-stock-alert'
		),
		fix: __(
			'Every delivery logged with product, rule, channel and status. Retry or export it.',
			'wc-low-stock-alert'
		),
		when: __( 'With Pro', 'wc-low-stock-alert' ),
	},
	{
		icon: LuWarehouse,
		limit: __( 'Free: no locations', 'wc-low-stock-alert' ),
		title: __(
			'Stock per location lives in a spreadsheet',
			'wc-low-stock-alert'
		),
		body: __(
			'The warehouse is empty while the shop still shows twelve, so the order you accept today becomes the apology you write tomorrow.',
			'wc-low-stock-alert'
		),
		fix: __(
			'A Multi-warehouse add-on that tracks each location and suggests the transfer.',
			'wc-low-stock-alert'
		),
		when: __( 'Coming soon to Pro', 'wc-low-stock-alert' ),
	},
	{
		icon: LuShoppingCart,
		limit: __( 'Free: shared rule', 'wc-low-stock-alert' ),
		title: __(
			'Every stockout is a sale somebody else made',
			'wc-low-stock-alert'
		),
		body: __(
			'You already paid for the traffic, the listing and the ad that brought them to the page. The only thing missing was knowing in time.',
			'wc-low-stock-alert'
		),
		fix: __(
			'Separate rules and recipients for the products you cannot afford to miss.',
			'wc-low-stock-alert'
		),
		when: __( 'With Pro', 'wc-low-stock-alert' ),
	},
];

/** The tier matrix, mirroring the limits the PHP enforces. */
const MATRIX = () => [
	{
		group: __( 'Detection and alerts', 'wc-low-stock-alert' ),
		rows: [
			[
				__( 'Detects stock changes from any source', 'wc-low-stock-alert' ),
				true,
				true,
			],
			[
				__( 'Low stock, out of stock and backorder alerts', 'wc-low-stock-alert' ),
				true,
				true,
			],
			[
				__( 'Back in stock alerts', 'wc-low-stock-alert' ),
				true,
				true,
			],
			[
				__( 'One alert per state change, with a cooldown', 'wc-low-stock-alert' ),
				true,
				true,
			],
			[
				__( 'Instant, daily or weekly delivery', 'wc-low-stock-alert' ),
				true,
				true,
			],
			[
				__( 'Stock dashboard and inventory list', 'wc-low-stock-alert' ),
				true,
				true,
			],
		],
	},
	{
		group: __( 'Rules', 'wc-low-stock-alert' ),
		rows: [
			[
				__( 'Alert rules', 'wc-low-stock-alert' ),
				__( '1 global fallback', 'wc-low-stock-alert' ),
				__( 'Unlimited, priority-ordered', 'wc-low-stock-alert' ),
			],
			[
				__( 'Scope by all, products or categories', 'wc-low-stock-alert' ),
				true,
				true,
			],
			[
				__( 'Scope by tag or variation', 'wc-low-stock-alert' ),
				false,
				true,
			],
			[
				__( 'AND / OR conditions', 'wc-low-stock-alert' ),
				true,
				true,
			],
			[
				__( 'WooCommerce per-product low stock threshold', 'wc-low-stock-alert' ),
				true,
				true,
			],
			[
				__( 'Products screen: bulk thresholds and muting', 'wc-low-stock-alert' ),
				false,
				true,
			],
		],
	},
	{
		group: __( 'Recipients', 'wc-low-stock-alert' ),
		rows: [
			[
				__( 'Extra email recipients', 'wc-low-stock-alert' ),
				__( 'Up to 2', 'wc-low-stock-alert' ),
				__( 'Unlimited', 'wc-low-stock-alert' ),
			],
			[
				__( 'Role-based recipients', 'wc-low-stock-alert' ),
				__( 'Admin + Shop Manager', 'wc-low-stock-alert' ),
				__( 'Any role, including custom', 'wc-low-stock-alert' ),
			],
			[
				__( 'Per-rule recipients', 'wc-low-stock-alert' ),
				false,
				true,
			],
		],
	},
	{
		group: __( 'Channels and add-ons', 'wc-low-stock-alert' ),
		rows: [
			[
				__( 'Email, Slack, Discord and Webhooks', 'wc-low-stock-alert' ),
				true,
				true,
			],
			[
				__( 'Reports & Analytics add-on', 'wc-low-stock-alert' ),
				true,
				true,
			],
			[
				__( 'Twilio SMS add-on', 'wc-low-stock-alert' ),
				false,
				true,
			],
			[
				__( 'Custom Webhook Events add-on', 'wc-low-stock-alert' ),
				false,
				true,
			],
			[
				__( 'Automatic webhook retries', 'wc-low-stock-alert' ),
				false,
				true,
			],
			[
				__( 'Discord role mention and Slack channel settings', 'wc-low-stock-alert' ),
				false,
				true,
			],
			[
				__( 'CSV attached to the report email', 'wc-low-stock-alert' ),
				false,
				true,
			],
			[
				__( 'Multi-warehouse add-on', 'wc-low-stock-alert' ),
				false,
				__( 'Coming soon', 'wc-low-stock-alert' ),
			],
		],
	},
	{
		group: __( 'Logs and support', 'wc-low-stock-alert' ),
		rows: [
			[
				__( 'Notification logs', 'wc-low-stock-alert' ),
				false,
				true,
			],
			[
				__( 'Retry a failed notification', 'wc-low-stock-alert' ),
				false,
				true,
			],
			[
				__( 'CSV export of logs', 'wc-low-stock-alert' ),
				false,
				true,
			],
			[
				__( 'Priority support', 'wc-low-stock-alert' ),
				false,
				true,
			],
		],
	},
];

/** Objections, in the order they actually occur to someone about to pay. */
const FAQS = () => [
	{
		q: __(
			'What happens to my current setup if I upgrade?',
			'wc-low-stock-alert'
		),
		a: __(
			'Nothing moves. Pro activates on top of the free plugin — your rule, recipients, thresholds and settings stay exactly where they are, and the limits simply lift.',
			'wc-low-stock-alert'
		),
	},
	{
		q: __( 'Do I lose anything if I stop renewing?', 'wc-low-stock-alert' ),
		a: __(
			'Everything free keeps working, and your rules, settings and logs are kept. Pro features pause when the licence lapses, and renewing brings them back.',
			'wc-low-stock-alert'
		),
	},
	{
		q: __( 'Is the free version going away?', 'wc-low-stock-alert' ),
		a: __(
			'No. Email alerts, one rule, and the Slack, Discord, Webhooks and Reports add-ons stay free. Pro is for stores that have outgrown one rule, not a toll gate on the basics.',
			'wc-low-stock-alert'
		),
	},
	{
		q: __( 'How long does setup take after I buy?', 'wc-low-stock-alert' ),
		a: __(
			'Install the Pro plugin, paste your key into Settings → License, and every locked panel you have already seen becomes live. There is no migration and no re-entering what you built on free.',
			'wc-low-stock-alert'
		),
	},
	{
		q: __(
			'Can I move the licence to another site?',
			'wc-low-stock-alert'
		),
		a: __(
			'Yes. Deactivate it on the old site and activate it on the new one — the seat is freed immediately, which is what makes the Agency tier practical for client work.',
			'wc-low-stock-alert'
		),
	},
];

/**
 * Checkout link tagged with the plan and cycle. `upgradeUrl` is filterable, so
 * a value that will not parse falls back to the bare link. Empty when this
 * user has nowhere to buy from.
 */
const checkoutUrl = ( plan, cycle ) => {
	// Freemius checkout inside wp-admin. PHP publishes it to administrators
	// only, because the SDK serves its checkout to no one else. Yearly only.
	if ( checkoutUrls?.[ plan ] ) {
		return checkoutUrls[ plan ];
	}

	// Anyone else needs a public store, which only exists if a site filters
	// `lsaw_upgrade_url` to one.
	if ( ! upgradeUrl ) {
		return '';
	}

	try {
		const url = new URL( upgradeUrl, window.location.origin );

		url.searchParams.set( 'plan', plan );
		url.searchParams.set( 'billing', cycle );

		return url.toString();
	} catch ( e ) {
		return upgradeUrl;
	}
};

/**
 * Props for a buy button: a link to the checkout, or a disabled button when
 * this user cannot buy from here (the note under the plans says why).
 */
const buyProps = ( plan, cycle ) => {
	const link = checkoutUrl( plan, cycle );

	return link
		? { type: 'link', link, target: '_blank' }
		: { type: 'button', isDisabled: true };
};

/** False when no buy button on this screen leads anywhere for this user. */
const canBuy = () =>
	Boolean( upgradeUrl ) || Object.keys( checkoutUrls || {} ).length > 0;

// Whole amounts stay bare; anything with cents shows both digits.
const number = ( n ) => {
	const rounded = Math.round( n * 100 ) / 100;

	return rounded.toLocaleString( undefined, {
		minimumFractionDigits: Number.isInteger( rounded ) ? 0 : 2,
		maximumFractionDigits: 2,
	} );
};

/** A licence price. */
const price = ( n ) => `${ LICENCE_CURRENCY.symbol }${ number( n ) }`;

/** An amount in the store's own currency. */
const storeMoney = ( n ) =>
	`${ currencySymbol || LICENCE_CURRENCY.symbol }${ number( n ) }`;

const reducedMotion = () =>
	window.matchMedia?.( '(prefers-reduced-motion: reduce)' ).matches;

const scrollToPlans = () => {
	const el = document.getElementById( 'lsaw-up-plans' );

	if ( el ) {
		el.scrollIntoView( {
			behavior: reducedMotion() ? 'auto' : 'smooth',
			block: 'start',
		} );
		el.focus( { preventScroll: true } );
	}
};

const SectionHead = ( { id, kicker, title, children } ) => (
	<div className="lsaw-up__head">
		<span className="lsaw-up__kicker">{ kicker }</span>
		<h2 id={ id }>{ title }</h2>
		{ children && <p>{ children }</p> }
	</div>
);

/** Says which edition a feature belongs to. */
const Tag = ( { pro = false } ) => (
	<span className={ `lsaw-up__tag${ pro ? ' lsaw-up__tag--pro' : '' }` }>
		{ pro
			? __( 'Pro', 'wc-low-stock-alert' )
			: __( 'Free', 'wc-low-stock-alert' ) }
	</span>
);

const Tick = () => (
	<span className="lsaw-up__tick" aria-hidden="true">
		<LuCheck size={ 11 } strokeWidth={ 3.5 } />
	</span>
);

/** A slider with a typeable value, so any store currency or volume fits. */
const Slider = ( { id, label, value, onChange, min, max, step = 1, unit } ) => {
	const fill = Math.min(
		100,
		Math.max( 0, ( ( value - min ) / ( max - min ) ) * 100 )
	);

	return (
		<div className="lsaw-up__field">
			<div className="lsaw-up__field-top">
				<label htmlFor={ id }>{ label }</label>
				<span className="lsaw-up__value">
					<input
						type="number"
						min={ min }
						value={ value || '' }
						aria-label={ label }
						onChange={ ( e ) =>
							onChange( Math.max( 0, Number( e.target.value ) ) )
						}
					/>
					<span aria-hidden="true">{ unit }</span>
				</span>
			</div>
			<input
				id={ id }
				type="range"
				min={ min }
				max={ max }
				step={ step }
				value={ Math.min( value, max ) }
				style={ { '--fill': `${ fill }%` } }
				onChange={ ( e ) => onChange( Number( e.target.value ) ) }
			/>
		</div>
	);
};

const Calculator = ( { plan, cost } ) => {
	const [ order, setOrder ] = useState( 35 );
	const [ perDay, setPerDay ] = useState( 8 );
	const [ days, setDays ] = useState( 3 );

	const lost = order * perDay * days;
	// A licence in dollars against orders in another currency would be a
	// made-up number, so the payback line needs the two to match.
	const comparable = currencyCode === LICENCE_CURRENCY.code;
	const payback = order > 0 ? Math.max( 1, Math.ceil( cost / order ) ) : 0;

	return (
		<div className="lsaw-up__calc">
			<div className="lsaw-up__loss" aria-live="polite">
				<h3>
					{ __( 'One stockout costs you', 'wc-low-stock-alert' ) }
				</h3>
				<strong>{ storeMoney( lost ) }</strong>
				<p>
					{ sprintf(
						/* translators: %s: number of orders. */
						__(
							'%s lost orders, from one product running out once.',
							'wc-low-stock-alert'
						),
						number( perDay * days )
					) }
				</p>
			</div>

			<p className="lsaw-up__calc-sub">
				{ __(
					'Try it with your best seller’s numbers:',
					'wc-low-stock-alert'
				) }
			</p>

			<Slider
				id="lsaw-up-order"
				label={ __( 'Average order value', 'wc-low-stock-alert' ) }
				value={ order }
				onChange={ setOrder }
				min={ 5 }
				max={ 300 }
				step={ 5 }
				unit={ currencySymbol }
			/>
			<Slider
				id="lsaw-up-per-day"
				label={ __(
					'Orders per day for that product',
					'wc-low-stock-alert'
				) }
				value={ perDay }
				onChange={ setPerDay }
				min={ 1 }
				max={ 60 }
				unit={ __( 'orders', 'wc-low-stock-alert' ) }
			/>
			<Slider
				id="lsaw-up-days"
				label={ __(
					'Days until you notice and restock',
					'wc-low-stock-alert'
				) }
				value={ days }
				onChange={ setDays }
				min={ 1 }
				max={ 14 }
				unit={ __( 'days', 'wc-low-stock-alert' ) }
			/>

			<p className="lsaw-up__payback">
				<LuZap size={ 16 } aria-hidden="true" />
				<span>
					{ comparable && payback
						? sprintf(
								/* translators: 1: plan name, 2: price, 3: number of orders. */
								_n(
									'The %1$s licence costs %2$s. It pays for itself after %3$d saved order.',
									'The %1$s licence costs %2$s. It pays for itself after %3$d saved orders.',
									payback,
									'wc-low-stock-alert'
								),
								plan,
								price( cost ),
								payback
						  )
						: sprintf(
								/* translators: 1: plan name, 2: price. */
								__(
									'The %1$s licence costs %2$s. Set that against the figure above.',
									'wc-low-stock-alert'
								),
								plan,
								price( cost )
						  ) }
				</span>
			</p>
		</div>
	);
};

/** Native radios, so arrow keys and screen readers work without extra code. */
const Segmented = ( { name, label, options, value, onChange } ) => (
	<fieldset className="lsaw-up__seg">
		<legend className="screen-reader-text">{ label }</legend>
		{ options.map( ( option ) => (
			<label
				key={ option.key }
				className={ value === option.key ? 'is-active' : '' }
			>
				<input
					type="radio"
					className="screen-reader-text"
					name={ name }
					checked={ value === option.key }
					onChange={ () => onChange( option.key ) }
				/>
				{ option.label }
			</label>
		) ) }
	</fieldset>
);

/**
 * "I already have a key". Freemius activates licences on its own screen, so
 * this explains the two steps and links there when this user can reach it.
 */
const LicenceDialog = ( { dialogRef } ) => {
	const { activateUrl } = readLicense();
	const close = () => dialogRef.current?.close();

	return (
		// eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
		<dialog
			ref={ dialogRef }
			className="lsaw-up__dialog"
			aria-labelledby="lsaw-up-key-title"
			onClick={ ( e ) => e.target === e.currentTarget && close() }
		>
			<div className="lsaw-up__dialog-head">
				<div>
					<h3 id="lsaw-up-key-title">
						{ __( 'Activate Pro', 'wc-low-stock-alert' ) }
					</h3>
					<p>
						{ activateUrl
							? __(
									'Enter the licence key from your purchase email on the activation screen.',
									'wc-low-stock-alert'
							  )
							: __(
									'Install the Pro plugin from your purchase email first. Its activation screen then asks for the licence key. A site administrator has to do both.',
									'wc-low-stock-alert'
							  ) }
					</p>
				</div>
				<Button
					className="lsaw-btn--icon"
					ariaLabel={ __( 'Close', 'wc-low-stock-alert' ) }
					icon={ <LuX size={ 16 } /> }
					onClick={ close }
				/>
			</div>

			<div className="lsaw-up__dialog-foot">
				<Button
					className="lsaw-btn--ghost"
					label={ __( 'Close', 'wc-low-stock-alert' ) }
					onClick={ close }
				/>
				{ activateUrl && (
					<Button
						type="link"
						link={ activateUrl }
						className="lsaw-up__btn"
						label={ __( 'Activate license', 'wc-low-stock-alert' ) }
					/>
				) }
			</div>
		</dialog>
	);
};

/** One comparison cell: a tick, a cross, or a phrase for a lesser version. */
const Cell = ( { value } ) => {
	if ( 'string' === typeof value ) {
		return value;
	}

	return (
		<span className={ value ? 'lsaw-up__yes' : 'lsaw-up__no' }>
			{ value ? (
				<LuCheck size={ 13 } strokeWidth={ 3 } aria-hidden="true" />
			) : (
				<LuX size={ 14 } aria-hidden="true" />
			) }
			<span className="screen-reader-text">
				{ value
					? __( 'Included', 'wc-low-stock-alert' )
					: __( 'Not included', 'wc-low-stock-alert' ) }
			</span>
		</span>
	);
};

const PricingPage = () => {
	const [ picked, setPicked ] = useState( 'single' );
	const [ cycle, setCycle ] = useState( 'yearly' );
	const [ barShown, setBarShown ] = useState( false );

	const dialogRef = useRef( null );
	const plansRef = useRef( null );
	const closingRef = useRef( null );

	const plans = PLANS();
	const hasLifetime = plans.every( ( plan ) => plan.price.lifetime );
	const choice = plans.find( ( plan ) => plan.id === picked );
	const cheapest = Math.min(
		...plans.map( ( plan ) => plan.price[ cycle ] )
	);
	const bestPerSite = Math.min(
		...plans.map( ( plan ) => plan.price[ cycle ] / plan.seats )
	);
	const period =
		'lifetime' === cycle
			? __( 'once', 'wc-low-stock-alert' )
			: __( '/ year', 'wc-low-stock-alert' );

	const openDialog = () => dialogRef.current?.showModal();
	const getLabel = ( name ) =>
		sprintf(
			/* translators: %s: plan name. */
			__( 'Get %s', 'wc-low-stock-alert' ),
			name
		);

	// The buy bar fills the gap between the plan cards and the closing band,
	// the only stretch of the page with no buy button in view.
	useEffect( () => {
		const check = () => {
			if ( plansRef.current && closingRef.current ) {
				setBarShown(
					plansRef.current.getBoundingClientRect().bottom < 120 &&
						closingRef.current.getBoundingClientRect().top >
							window.innerHeight
				);
			}
		};

		window.addEventListener( 'scroll', check, { passive: true } );

		return () => window.removeEventListener( 'scroll', check );
	}, [] );

	return (
		<div className="lsaw-up">
			<section className="lsaw-up__hero" aria-labelledby="lsaw-up-title">
				<div>
					<span className="lsaw-up__pill">
						<img
							src={ `${ imagesUrl }icon.svg` }
							alt=""
							width="20"
							height="20"
						/>
						{ __( 'Low Stock Alert Pro', 'wc-low-stock-alert' ) }
					</span>
					<h2 id="lsaw-up-title">
						{ __( 'Restock in time.', 'wc-low-stock-alert' ) }
						<em>
							{ __( 'Stop losing sales.', 'wc-low-stock-alert' ) }
						</em>
					</h2>
					<p className="lsaw-up__lede">
						{ __(
							'Give every product its own alert rule, and get it to the right person before the shelf is empty.',
							'wc-low-stock-alert'
						) }
					</p>
					<ul className="lsaw-up__gains">
						<li>
							<Tick />
							{ __(
								'Unlimited rules and recipients',
								'wc-low-stock-alert'
							) }
							<Tag pro />
						</li>
						<li>
							<Tick />
							{ __(
								'SMS alerts with the Twilio add-on',
								'wc-low-stock-alert'
							) }
							<Tag pro />
						</li>
						<li>
							<Tick />
							{ __(
								'A log of every alert, with retry',
								'wc-low-stock-alert'
							) }
							<Tag pro />
						</li>
					</ul>
					<div className="lsaw-up__actions">
						<Button
							{ ...buyProps( choice.id, cycle ) }
							className="lsaw-up__btn lsaw-up__btn--white lsaw-up__btn--hero"
							label={ sprintf(
								/* translators: 1: price, 2: billing period. */
								__(
									'Get Pro for %1$s %2$s',
									'wc-low-stock-alert'
								),
								price( choice.price[ cycle ] ),
								period
							) }
							icon={ <LuArrowRight size={ 18 } /> }
							iconPosition="right"
						/>
						<Button
							className="lsaw-up__btn lsaw-up__btn--glass lsaw-up__btn--hero"
							label={ __(
								'Compare plans',
								'wc-low-stock-alert'
							) }
							onClick={ scrollToPlans }
						/>
					</div>
					<p className="lsaw-up__assure">
						<span>
							<LuRefreshCw size={ 15 } aria-hidden="true" />
							{ __(
								'Keeps your current setup',
								'wc-low-stock-alert'
							) }
						</span>
					</p>
					<button
						type="button"
						className="lsaw-up__keylink"
						onClick={ openDialog }
					>
						<LuKeyRound size={ 14 } aria-hidden="true" />
						{ __( 'I already have a key', 'wc-low-stock-alert' ) }
					</button>
				</div>

				<Calculator
					plan={ choice.name }
					cost={ choice.price[ cycle ] }
				/>
			</section>

			<section
				id="lsaw-up-plans"
				ref={ plansRef }
				tabIndex={ -1 }
				className="lsaw-up__section"
				aria-labelledby="lsaw-up-plans-title"
			>
				<SectionHead
					id="lsaw-up-plans-title"
					kicker={ __( 'Pick a licence', 'wc-low-stock-alert' ) }
					title={ __(
						'Every tier is the same Pro',
						'wc-low-stock-alert'
					) }
				>
					{ __(
						'The only difference is how many sites it covers.',
						'wc-low-stock-alert'
					) }
				</SectionHead>

				<div className="lsaw-up__controls">
					<span aria-hidden="true">
						{ __( 'How many sites?', 'wc-low-stock-alert' ) }
					</span>
					<Segmented
						name="lsaw-up-sites"
						label={ __( 'How many sites?', 'wc-low-stock-alert' ) }
						options={ plans.map( ( plan ) => ( {
							key: plan.id,
							label: siteCount( plan.seats ),
						} ) ) }
						value={ picked }
						onChange={ setPicked }
					/>
					{ hasLifetime && (
						<Segmented
							name="lsaw-up-cycle"
							label={ __(
								'Billing cycle',
								'wc-low-stock-alert'
							) }
							options={ [
								{
									key: 'yearly',
									label: __( 'Yearly', 'wc-low-stock-alert' ),
								},
								{
									key: 'lifetime',
									label: __(
										'Lifetime',
										'wc-low-stock-alert'
									),
								},
							] }
							value={ cycle }
							onChange={ setCycle }
						/>
					) }
				</div>

				<div className="lsaw-up__tiers">
					{ plans.map( ( plan ) => {
						const Icon = plan.icon;
						const active = picked === plan.id;
						const perSite = plan.price[ cycle ] / plan.seats;

						return (
							// The radios above are the keyboard path; the card click is a mouse shortcut.
							// eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
							<article
								key={ plan.id }
								className={ `lsaw-up__tier${
									active ? ' is-picked' : ''
								}` }
								onClick={ () => setPicked( plan.id ) }
							>
								{ active && (
									<span className="lsaw-up__flag">
										{ __(
											'Your pick',
											'wc-low-stock-alert'
										) }
									</span>
								) }
								<div className="lsaw-up__tier-head">
									<span className="lsaw-up__icon">
										<Icon size={ 20 } aria-hidden="true" />
									</span>
									<div>
										<h3>{ plan.name }</h3>
										<span className="lsaw-up__chip">
											{ siteCount( plan.seats ) }
										</span>
									</div>
								</div>
								<p className="lsaw-up__blurb">{ plan.blurb }</p>
								<p className="lsaw-up__price">
									<strong>
										{ price( plan.price[ cycle ] ) }
									</strong>
									<span>{ period }</span>
								</p>
								<p className="lsaw-up__unit">
									{ plan.seats > 1
										? sprintf(
												/* translators: %s: price per site. */
												__(
													'%s per site',
													'wc-low-stock-alert'
												),
												price( perSite )
										  )
										: __(
												'All Pro features',
												'wc-low-stock-alert'
										  ) }
									{ plan.seats > 1 &&
										perSite === bestPerSite && (
											<span className="lsaw-up__best">
												{ __(
													'Lowest per site',
													'wc-low-stock-alert'
												) }
											</span>
										) }
								</p>
								<Button
									{ ...buyProps( plan.id, cycle ) }
									className={ `lsaw-up__btn${
										active ? '' : ' lsaw-up__btn--outline'
									}` }
									label={ getLabel( plan.name ) }
								/>
								<p className="lsaw-up__note">
									{ 'lifetime' === cycle
										? __(
												'Pay once. No renewal.',
												'wc-low-stock-alert'
										  )
										: __(
												'Renews yearly. Cancel whenever you like.',
												'wc-low-stock-alert'
										  ) }
								</p>
							</article>
						);
					} ) }
				</div>

				{ ! canBuy() && (
					<p className="lsaw-up__note" role="note">
						{ __(
							'Only a site administrator can buy Pro from this screen.',
							'wc-low-stock-alert'
						) }
					</p>
				) }

				<div className="lsaw-up__included">
					<h3>
						{ __( 'Pro adds this to every tier', 'wc-low-stock-alert' ) }
					</h3>
					<ul>
						{ INCLUDED().map( ( item ) => (
							<li key={ item }>
								<Tick />
								<span>
									{ item }
									<Tag pro />
								</span>
							</li>
						) ) }
					</ul>
				</div>

				<div className="lsaw-up__included lsaw-up__included--free">
					<h3>
						{ __( 'Already yours for free', 'wc-low-stock-alert' ) }
					</h3>
					<ul>
						{ ALREADY_FREE().map( ( item ) => (
							<li key={ item }>
								<Tick />
								<span>
									{ item }
									<Tag />
								</span>
							</li>
						) ) }
					</ul>
				</div>
			</section>

			<section
				className="lsaw-up__section"
				aria-labelledby="lsaw-up-pain-title"
			>
				<SectionHead
					id="lsaw-up-pain-title"
					kicker={ __( 'Where Free runs out', 'wc-low-stock-alert' ) }
					title={ __(
						'What the free version is costing you',
						'wc-low-stock-alert'
					) }
				>
					{ __(
						'Where the free limits start to matter as a store grows.',
						'wc-low-stock-alert'
					) }
				</SectionHead>
				<div className="lsaw-up__pains">
					{ PAINS().map( ( pain ) => {
						const Icon = pain.icon;

						return (
							<article
								key={ pain.title }
								className="lsaw-up__pain"
							>
								<div className="lsaw-up__pain-body">
									<div className="lsaw-up__pain-top">
										<span className="lsaw-up__icon">
											<Icon
												size={ 20 }
												aria-hidden="true"
											/>
										</span>
										<span className="lsaw-up__chip">
											{ pain.limit }
										</span>
									</div>
									<h3>{ pain.title }</h3>
									<p>{ pain.body }</p>
								</div>
								<div className="lsaw-up__fix">
									<Tick />
									<p>
										<b>{ pain.when }</b>
										{ pain.fix }
									</p>
								</div>
							</article>
						);
					} ) }
				</div>
			</section>

			<section
				className="lsaw-up__section"
				aria-labelledby="lsaw-up-compare-title"
			>
				<SectionHead
					id="lsaw-up-compare-title"
					kicker={ __( 'Line by line', 'wc-low-stock-alert' ) }
					title={ __( 'Free against Pro', 'wc-low-stock-alert' ) }
				>
					{ __(
						'Where Free does a smaller version of something, it says so rather than showing a cross.',
						'wc-low-stock-alert'
					) }
				</SectionHead>
				<div className="lsaw-up__compare">
					<table>
						<thead>
							<tr>
								<th scope="col">
									{ __( 'Capability', 'wc-low-stock-alert' ) }
								</th>
								<th scope="col">
									<b>
										{ __( 'Free', 'wc-low-stock-alert' ) }
									</b>
									<span>
										{ __(
											'Current plan',
											'wc-low-stock-alert'
										) }
									</span>
								</th>
								<th scope="col">
									<b>{ __( 'Pro', 'wc-low-stock-alert' ) }</b>
									<span>
										{ sprintf(
											/* translators: 1: price, 2: billing period. */
											__(
												'from %1$s %2$s',
												'wc-low-stock-alert'
											),
											price( cheapest ),
											period
										) }
									</span>
								</th>
							</tr>
						</thead>
						{ MATRIX().map( ( { group, rows } ) => (
							<tbody key={ group }>
								<tr className="lsaw-up__group">
									<th colSpan={ 2 } scope="colgroup">
										{ group }
									</th>
									<td />
								</tr>
								{ rows.map( ( [ label, free, pro ] ) => (
									<tr key={ label }>
										<th scope="row">
											{ label }
											<Tag pro={ false === free } />
										</th>
										<td>
											<Cell value={ free } />
										</td>
										<td>
											<Cell value={ pro } />
										</td>
									</tr>
								) ) }
							</tbody>
						) ) }
						<tfoot>
							<tr>
								<td />
								<td />
								<td>
									<Button
										className="lsaw-up__btn"
										label={ __(
											'Choose a plan',
											'wc-low-stock-alert'
										) }
										onClick={ scrollToPlans }
									/>
								</td>
							</tr>
						</tfoot>
					</table>
				</div>
			</section>

			<section
				className="lsaw-up__section"
				aria-labelledby="lsaw-up-faq-title"
			>
				<SectionHead
					id="lsaw-up-faq-title"
					kicker={ __( 'Before you decide', 'wc-low-stock-alert' ) }
					title={ __(
						'Questions people ask first',
						'wc-low-stock-alert'
					) }
				/>
				<div className="lsaw-up__faq-wrap">
					<div className="lsaw-up__faq">
						{ FAQS().map( ( faq, index ) => (
							<details key={ faq.q } open={ 0 === index }>
								<summary>
									{ faq.q }
									<LuPlus size={ 16 } aria-hidden="true" />
								</summary>
								<p>{ faq.a }</p>
							</details>
						) ) }
					</div>
					<aside className="lsaw-up__help">
						<h3>
							{ __( 'Still deciding?', 'wc-low-stock-alert' ) }
						</h3>
						<p>
							{ __(
								'Read how Pro works in the docs, or ask the team that builds the plugin.',
								'wc-low-stock-alert'
							) }
						</p>
						<div>
							<Button
								type="link"
								link={ DOCS_URL }
								target="_blank"
								className="lsaw-btn--ghost"
								icon={ <LuBookOpen size={ 15 } /> }
								label={ __( 'Docs', 'wc-low-stock-alert' ) }
							/>
							<Button
								type="link"
								link={ SUPPORT_URL }
								target="_blank"
								className="lsaw-btn--ghost"
								icon={ <LuLifeBuoy size={ 15 } /> }
								label={ __( 'Support', 'wc-low-stock-alert' ) }
							/>
						</div>
					</aside>
				</div>
			</section>

			<section
				ref={ closingRef }
				className="lsaw-up__closing"
				aria-labelledby="lsaw-up-closing-title"
			>
				<div>
					<h2 id="lsaw-up-closing-title">
						{ __(
							'The next stockout is already on its way',
							'wc-low-stock-alert'
						) }
					</h2>
					<p>
						{ __(
							'Decide once, and the rules, the recipients and the logs are in place for every one after it.',
							'wc-low-stock-alert'
						) }
					</p>
					<div className="lsaw-up__actions">
						<Button
							className="lsaw-up__btn lsaw-up__btn--white"
							label={ __(
								'Choose a plan',
								'wc-low-stock-alert'
							) }
							icon={ <LuArrowRight size={ 16 } /> }
							iconPosition="right"
							onClick={ scrollToPlans }
						/>
						<Button
							className="lsaw-up__btn lsaw-up__btn--glass"
							label={ __(
								'Enter a licence key',
								'wc-low-stock-alert'
							) }
							icon={ <LuKeyRound size={ 16 } /> }
							onClick={ openDialog }
						/>
					</div>
				</div>
				{ /* An illustration of alerts, not data from this store. */ }
				<ul className="lsaw-up__stack" aria-hidden="true">
					<li>
						<b>
							{ __(
								'Low stock: Oat milk 1L',
								'wc-low-stock-alert'
							) }
						</b>
						<span>
							{ __(
								'4 left · Shop Manager',
								'wc-low-stock-alert'
							) }
						</span>
					</li>
					<li>
						<b>
							{ __(
								'Out of stock: Cold brew',
								'wc-low-stock-alert'
							) }
						</b>
						<span>
							{ __(
								'Posted to #stock-room',
								'wc-low-stock-alert'
							) }
						</span>
					</li>
					<li>
						<b>
							{ __(
								'Restocked: Cold brew',
								'wc-low-stock-alert'
							) }
						</b>
						<span>
							{ __(
								'Alert closed · 24 units in',
								'wc-low-stock-alert'
							) }
						</span>
					</li>
				</ul>
			</section>

			<div className={ `lsaw-up__bar${ barShown ? ' is-shown' : '' }` }>
				<div>
					<p>
						<b>
							{ choice.name } · { siteCount( choice.seats ) }
						</b>
						<span>
							{ price( choice.price[ cycle ] ) } { period }
						</span>
					</p>
					<Button
						{ ...buyProps( choice.id, cycle ) }
						className="lsaw-up__btn"
						label={ getLabel( choice.name ) }
					/>
				</div>
			</div>

			<LicenceDialog dialogRef={ dialogRef } />
		</div>
	);
};

PricingPage.displayName = 'PricingPage';

export default PricingPage;
