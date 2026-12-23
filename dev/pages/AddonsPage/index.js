import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { __, sprintf } from '@wordpress/i18n';
import {
	LuWebhook,
	LuListChecks,
	LuWarehouse,
	LuChartColumn,
	LuLayers,
	LuLock,
	LuSettings,
	LuExternalLink,
} from 'react-icons/lu';
import { FaDiscord } from 'react-icons/fa6';
import {
	fetchAddons,
	toggleAddon,
	setAddonSearch,
} from '@Redux/Slices/addonsSlice/addonsSlice';
import { SlackMark, TwilioMark } from '@Components/BrandMarks';
import EmptyState from '@Components/EmptyState';
import ProBadge from '@Components/ProBadge';
import Switch from '@Components/Switch';
import { ToolbarSearch, ToolbarSelect } from '@Components/Toolbar';
import { proActive, utmLink } from '@Utils/helper';
import { go, goPricing } from '../../router';

/**
 * Icon per addon key, falling back to the generic layers glyph. Add-ons that
 * integrate a named product show its own mark in its own colours.
 */
const ICONS = {
	slack: SlackMark,
	discord: ( props ) => <FaDiscord { ...props } color="#5865F2" />,
	twilio: TwilioMark,
	// House set. `LuWebhook` is the actual webhook mark rather than the generic
	// chain link that stood in for it.
	webhooks: LuWebhook,
	'webhook-events': LuListChecks,
	warehouse: LuWarehouse,
	reports: LuChartColumn,
};

/* Ring and glyph colour. Brand marks carry their own fill. */
const TONES = {
	slack: 'text-ink',
	discord: 'text-[#5865F2]',
	twilio: 'text-[#F22F46]',
	webhooks: 'text-[#2563eb]',
	'webhook-events': 'text-[#7c3aed]',
	warehouse: 'text-[#d97706]',
	reports: 'text-[#0d9488]',
};

/* Documentation slugs on the website. */
const DOCS = {
	slack: 'slack',
	discord: 'discord',
	twilio: 'twilio-sms',
	webhooks: 'webhooks',
	'webhook-events': 'custom-webhook-events',
	reports: 'reports',
};

const docsUrl = ( key ) =>
	utmLink(
		`https://lowstock.vercel.app/documentation/${ DOCS[ key ] || 'addons' }/`,
		`addon-${ key }`
	);

const PLANS = () => [
	{ value: '', label: __( 'All Plans', 'wc-low-stock-alert' ) },
	{ value: 'free', label: __( 'Free', 'wc-low-stock-alert' ) },
	{ value: 'pro', label: __( 'Pro', 'wc-low-stock-alert' ) },
];

const STATUSES = () => [
	{ value: '', label: __( 'All Status', 'wc-low-stock-alert' ) },
	{ value: 'active', label: __( 'Active', 'wc-low-stock-alert' ) },
	{ value: 'inactive', label: __( 'Inactive', 'wc-low-stock-alert' ) },
];

const AddonsPage = () => {
	const dispatch = useDispatch();
	const { items, search, busy, status } = useSelector(
		( state ) => state.addons
	);
	const [ plan, setPlan ] = useState( '' );
	const [ state, setState ] = useState( '' );

	useEffect( () => {
		dispatch( fetchAddons() );
	}, [ dispatch ] );

	const query = search.trim().toLowerCase();
	const visible = items.filter(
		( addon ) =>
			( ! plan || ( 'pro' === plan ) === Boolean( addon.pro ) ) &&
			( ! state || ( 'active' === state ) === Boolean( addon.active ) ) &&
			( ! query ||
				`${ addon.name } ${ addon.description }`
					.toLowerCase()
					.includes( query ) )
	);

	/** Why a card cannot be switched, if it cannot. Mirrors the server. */
	const lock = ( addon ) => {
		if ( addon.coming_soon ) {
			return { label: __( 'Coming soon', 'wc-low-stock-alert' ) };
		}

		// Only a Pro add-on gets the upgrade path.
		if ( addon.needs_pro ) {
			return {
				label: __( 'Upgrade to Pro', 'wc-low-stock-alert' ),
				upgrade: true,
			};
		}

		// Entitled, but the Pro plugin that carries the module is missing.
		if ( false === addon.installed ) {
			return {
				label: __(
					'Ships with the Pro plugin — not installed',
					'wc-low-stock-alert'
				),
			};
		}

		return null;
	};

	const card = ( addon ) => {
		const Icon = ICONS[ addon.key ] || LuLayers;
		const locked = lock( addon );

		return (
			<div
				key={ addon.key }
				className="flex min-h-[186px] flex-col rounded-card border border-line bg-surface p-5"
			>
				<div className="flex items-start justify-between gap-3">
					<span
						className={ `flex h-11 w-11 shrink-0 items-center justify-center rounded-pill border border-solid border-current ${
							TONES[ addon.key ] || 'text-ink'
						} ${ locked ? 'opacity-50' : '' }` }
					>
						<Icon size={ 19 } />
					</span>

					{ locked && locked.upgrade && (
						<button
							type="button"
							onClick={ goPricing }
							title={ locked.label }
							aria-label={ `${ addon.name }: ${ locked.label }` }
							className="flex h-8 w-8 items-center justify-center rounded-control border-0 bg-transparent p-0 text-muted hover:bg-tint hover:text-tint-ink"
						>
							<LuLock size={ 17 } aria-hidden="true" />
						</button>
					) }

					{ locked && ! locked.upgrade && (
						<span
							title={ locked.label }
							className="flex h-8 w-8 items-center justify-center text-muted"
						>
							<LuLock size={ 17 } aria-hidden="true" />
							<span className="sr-only">{ locked.label }</span>
						</span>
					) }

					{ ! locked && (
						<span className="flex items-center gap-2">
							{ addon.active && addon.has_settings && (
								<button
									type="button"
									onClick={ () =>
										go( `/settings/${ addon.key }` )
									}
									title={ __(
										'Configure',
										'wc-low-stock-alert'
									) }
									aria-label={ sprintf(
										/* translators: %s: add-on name. */
										__(
											'Configure %s',
											'wc-low-stock-alert'
										),
										addon.name
									) }
									className="flex h-8 w-8 items-center justify-center rounded-control border-0 bg-transparent p-0 text-muted hover:bg-tint hover:text-tint-ink"
								>
									<LuSettings size={ 16 } aria-hidden="true" />
								</button>
							) }
							<Switch
								id={ `lsaw-addon-${ addon.key }` }
								checked={ Boolean( addon.active ) }
								disabled={ addon.blocked || busy === addon.key }
								label={ sprintf(
									/* translators: %s: add-on name. */
									__( 'Activate %s', 'wc-low-stock-alert' ),
									addon.name
								) }
								onChange={ ( next ) =>
									dispatch(
										toggleAddon( {
											key: addon.key,
											activate: next,
										} )
									)
								}
							/>
						</span>
					) }
				</div>

				<div className="mt-4 flex flex-wrap items-center gap-2">
					<a
						href={ docsUrl( addon.key ) }
						target="_blank"
						rel="noreferrer"
						className={ `inline-flex items-center gap-1.5 text-15 font-semibold no-underline hover:text-tint-ink ${
							locked ? 'text-muted' : 'text-ink'
						}` }
					>
						{ addon.name }
						<LuExternalLink size={ 14 } aria-hidden="true" />
					</a>
					{ addon.pro && ! proActive && <ProBadge /> }
					{ addon.coming_soon && (
						<span className="text-11.5 font-semibold text-muted">
							{ __( 'Coming soon', 'wc-low-stock-alert' ) }
						</span>
					) }
				</div>

				<p
					className={ `mb-0 mt-2 text-13 leading-relaxed ${
						locked ? 'text-muted-2' : 'text-muted'
					}` }
				>
					{ addon.description }
				</p>

				{ ! locked && addon.blocked && (
					<p className="mb-0 mt-2 text-12 font-medium text-muted">
						{ sprintf(
							/* translators: %s: the add-on that must be activated first. */
							__( 'Activate %s first', 'wc-low-stock-alert' ),
							( addon.requires_names || [] ).join( ', ' )
						) }
					</p>
				) }
			</div>
		);
	};

	const empty = 'succeeded' === status && 0 === items.length;

	return (
		<>
			<div className="mb-4 flex flex-wrap items-center gap-2.5">
				<h2 className="m-0 mr-auto text-20 font-semibold text-ink">
					{ __( 'Add-ons', 'wc-low-stock-alert' ) }
				</h2>
				<ToolbarSelect
					id="lsaw-addons-plan"
					label={ __( 'Plan', 'wc-low-stock-alert' ) }
					value={ plan }
					onChange={ setPlan }
					options={ PLANS() }
				/>
				<ToolbarSelect
					id="lsaw-addons-status"
					label={ __( 'Status', 'wc-low-stock-alert' ) }
					value={ state }
					onChange={ setState }
					options={ STATUSES() }
				/>
				<div className="flex w-full max-w-[300px]">
					<ToolbarSearch
						id="lsaw-addons-search"
						value={ search }
						onChange={ ( value ) =>
							dispatch( setAddonSearch( value ) )
						}
						placeholder={ __(
							'Search Add-ons',
							'wc-low-stock-alert'
						) }
					/>
				</div>
			</div>

			{ 0 === visible.length ? (
				<div className="lsaw-panel">
					<EmptyState
						icon={ <LuLayers size={ 18 } /> }
						title={
							empty
								? __(
										'No add-ons available yet',
										'wc-low-stock-alert'
								  )
								: __( 'No add-ons match', 'wc-low-stock-alert' )
						}
						description={
							empty
								? __(
										'Add-ons ship with the Pro plugin. Once it is installed, its modules appear here.',
										'wc-low-stock-alert'
								  )
								: __(
										'Try a different search term or filter.',
										'wc-low-stock-alert'
								  )
						}
					/>
				</div>
			) : (
				<div className="grid grid-cols-[repeat(auto-fill,minmax(290px,1fr))] gap-4 rounded-card border border-line bg-surface p-4 sm:p-6">
					{ visible.map( card ) }
				</div>
			) }
		</>
	);
};

AddonsPage.displayName = 'AddonsPage';

export default AddonsPage;
