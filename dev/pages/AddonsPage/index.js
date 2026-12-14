import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { __, sprintf } from '@wordpress/i18n';
import {
	LuWebhook,
	LuListChecks,
	LuWarehouse,
	LuChartColumn,
	LuLayers,
} from 'react-icons/lu';
import { FaDiscord } from 'react-icons/fa6';
import {
	fetchAddons,
	toggleAddon,
	setAddonFilter,
	setAddonSearch,
} from '@Redux/Slices/addonsSlice/addonsSlice';
import AddonBadge from '@Components/AddonBadge';
import { SlackMark, TwilioMark } from '@Components/BrandMarks';
import Button from '@Components/Button';
import EmptyState from '@Components/EmptyState';
import ProBadge from '@Components/ProBadge';
import Switch from '@Components/Switch';
import Toolbar, { ToolbarSearch } from '@Components/Toolbar';
import { proActive } from '@Utils/helper';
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

/* These keep a neutral tile so the brand colours stay true. */
const BRANDS = [ 'slack', 'discord', 'twilio' ];

/*
 * No "All" chip: an empty filter IS "all", shown by no chip being selected.
 * Clicking the active chip clears back to that state, so nothing is
 * unreachable without it.
 */
const FILTERS = () => [
	{ key: 'free', label: __( 'Free', 'wc-low-stock-alert' ) },
	{ key: 'pro', label: __( 'Pro', 'wc-low-stock-alert' ) },
	{ key: 'active', label: __( 'Active', 'wc-low-stock-alert' ) },
	{ key: 'inactive', label: __( 'Inactive', 'wc-low-stock-alert' ) },
];

const matches = ( addon, key ) => {
	switch ( key ) {
		case 'free':
			return ! addon.pro;
		case 'pro':
			return Boolean( addon.pro );
		case 'active':
			return Boolean( addon.active );
		case 'inactive':
			return ! addon.active;
		default:
			return true;
	}
};

const AddonsPage = () => {
	const dispatch = useDispatch();
	const { items, filter, search, busy, status } = useSelector(
		( state ) => state.addons
	);

	useEffect( () => {
		dispatch( fetchAddons() );
	}, [ dispatch ] );

	const query = search.trim().toLowerCase();
	const visible = items.filter(
		( addon ) =>
			matches( addon, filter ) &&
			( ! query ||
				`${ addon.name } ${ addon.description }`
					.toLowerCase()
					.includes( query ) )
	);

	/** The card footer's switch state and note — mirrors the server's guards. */
	const action = ( addon ) => {
		/*
		 * Order matters, and it is the whole point of this screen: a PRO
		 * add-on gets the upgrade path, a free add-on never does. Showing
		 * "Upgrade to Pro" on a free card erases the one distinction the
		 * catalogue exists to make.
		 *
		 * Pro is the one case that is NOT a toggle — there is nothing to switch
		 * on until the licence exists — so it keeps a link beside a dead
		 * switch rather than pretending to be operable.
		 */
		if ( addon.coming_soon ) {
			return {
				disabled: true,
				note: __( 'Coming soon', 'wc-low-stock-alert' ),
			};
		}

		if ( addon.needs_pro ) {
			return {
				disabled: true,
				// Its settings form is previewable in Settings now, so say so:
				// "Requires Pro" alone tells the merchant the price and nothing
				// about what they would be buying.
				note: addon.has_settings
					? __(
							'Requires Pro · preview its settings in Settings',
							'wc-low-stock-alert'
					  )
					: __( 'Requires Pro', 'wc-low-stock-alert' ),
				// The pricing screen, not an outbound link: the card has just
				// told the merchant what they are missing, so the next step is
				// the comparison, one route away and one Back press from here.
				upgrade: true,
			};
		}

		/*
		 * Catalogue card with no module behind it. Since Free_Modules landed,
		 * Slack, Discord, Webhooks and Reports all ship in free, so the only
		 * uninstalled entries are the ones that live in the Pro plugin — and
		 * `needs_pro` above has already caught those unless an install has
		 * filtered the entitlement on without the plugin. Hence no upgrade
		 * button here: this is a missing plugin, not a missing licence.
		 */
		if ( false === addon.installed ) {
			return {
				disabled: true,
				note: __(
					'Ships with the Pro plugin — not installed',
					'wc-low-stock-alert'
				),
			};
		}

		if ( addon.blocked ) {
			return {
				disabled: true,
				note: sprintf(
					/* translators: %s: the add-on that must be activated first. */
					__( 'Activate %s first', 'wc-low-stock-alert' ),
					( addon.requires_names || [] ).join( ', ' )
				),
			};
		}

		if ( addon.active ) {
			return {
				note: __(
					'Active · configuration in Settings',
					'wc-low-stock-alert'
				),
			};
		}

		return { note: __( 'Not active', 'wc-low-stock-alert' ) };
	};

	return (
		<>
			<div className="mb-4 flex flex-wrap items-center gap-2.5 rounded-card border border-line bg-surface px-3.5 py-3">
				<div className="flex flex-wrap gap-1.5">
					{ FILTERS().map( ( entry ) => {
						const active = filter === entry.key;

						return (
							<button
								key={ entry.key }
								type="button"
								aria-pressed={ active }
								onClick={ () =>
									dispatch(
										setAddonFilter(
											active ? '' : entry.key
										)
									)
								}
								className={ `inline-flex min-h-9 items-center whitespace-nowrap rounded-control border px-3 text-12.5 ${
									active
										? 'border-primary bg-tint font-semibold text-tint-ink'
										: 'border-line bg-surface font-medium text-muted'
								}` }
							>
								{ entry.label }
							</button>
						);
					} ) }
				</div>

				<Toolbar className="ml-auto w-full max-w-[340px]">
					<ToolbarSearch
						id="lsaw-addons-search"
						value={ search }
						onChange={ ( value ) =>
							dispatch( setAddonSearch( value ) )
						}
						placeholder={ __(
							'Search add-ons…',
							'wc-low-stock-alert'
						) }
					/>
				</Toolbar>
			</div>

			{ 0 === visible.length ? (
				<div className="lsaw-panel">
					<EmptyState
						icon={ <LuLayers size={ 18 } /> }
						title={
							'succeeded' === status && 0 === items.length
								? __(
										'No add-ons available yet',
										'wc-low-stock-alert'
								  )
								: __( 'No add-ons match', 'wc-low-stock-alert' )
						}
						description={
							'succeeded' === status && 0 === items.length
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
				<div className="grid grid-cols-[repeat(auto-fit,minmax(300px,1fr))] gap-4">
					{ visible.map( ( addon ) => {
						const Icon = ICONS[ addon.key ] || LuLayers;
						const config = action( addon );

						return (
							<div
								key={ addon.key }
								className="relative flex flex-col overflow-hidden rounded-card border border-line bg-surface p-5"
							>
								{ /*
								 * No tint wash on inactive cards: it made every
								 * card that was merely off look faintly greyed
								 * out. `bg-surface` rather than a literal white
								 * so the dark theme still gets its own surface.
								 */ }
								<div className="relative flex flex-1 flex-col">
									<div className="mb-2.5 flex items-center gap-2.5">
										<span
											className={ `flex h-9 w-9 shrink-0 items-center justify-center rounded-control border ${
												BRANDS.includes( addon.key )
													? 'border-line bg-surface'
													: addon.active
													? 'border-addon-border bg-addon-ink text-white'
													: 'border-addon-border bg-addon text-addon-ink'
											}` }
										>
											<Icon size={ 18 } />
										</span>
										<span className="min-w-0 flex-1">
											<span className="flex items-center gap-2">
												<span className="text-13 font-semibold text-ink">
													{ addon.name }
												</span>
												{ addon.pro && ! proActive && (
													<ProBadge />
												) }
											</span>
											<span
												className={ `inline-flex items-center gap-1.5 text-11.5 font-semibold ${
													addon.active
														? 'text-addon-ink'
														: 'text-muted'
												}` }
											>
												<span
													className={ `h-[7px] w-[7px] rounded-pill ${
														addon.active
															? 'bg-addon-ink'
															: 'bg-muted-2'
													}` }
												/>
												{ addon.active
													? __(
															'Active',
															'wc-low-stock-alert'
													  )
													: __(
															'Inactive',
															'wc-low-stock-alert'
													  ) }
											</span>
										</span>
										<AddonBadge />
									</div>

									<p className="mb-3 mt-0 text-12.5 leading-relaxed text-muted">
										{ addon.description }
									</p>

									<ul className="mb-4 mt-0 list-disc pl-4 text-12 leading-relaxed text-muted">
										{ ( addon.bullets || [] ).map(
											( bullet ) => (
												<li key={ bullet }>
													{ bullet }
												</li>
											)
										) }
									</ul>

									<div className="mt-auto flex min-h-[88px] flex-wrap content-start items-center gap-x-2.5 gap-y-2 border-t border-rule pt-3.5">
										{ /*
										 * A switch, not a button: activation is
										 * a state you are in, not an action you
										 * fire, and the switch says which state
										 * that is without reading its label.
										 * Its new value IS the activate flag.
										 */ }
										<Switch
											id={ `lsaw-addon-${ addon.key }` }
											checked={ Boolean( addon.active ) }
											disabled={
												config.disabled ||
												busy === addon.key
											}
											label={ sprintf(
												/* translators: %s: add-on name. */
												__(
													'Activate %s',
													'wc-low-stock-alert'
												),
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

										{ config.upgrade && (
											<Button
												className="lsaw-btn--upgrade"
												label={ __(
													'Upgrade to Pro',
													'wc-low-stock-alert'
												) }
												onClick={ goPricing }
											/>
										) }

										{ addon.active &&
											addon.has_settings && (
												<Button
													className="lsaw-btn--tint"
													label={ __(
														'Configure',
														'wc-low-stock-alert'
													) }
													onClick={ () =>
														go(
															`/settings/${ addon.key }`
														)
													}
												/>
											) }

										<span className="text-11.5 text-muted">
											{ /*
											 * The button this replaced carried a
											 * spinner. A switch has nowhere to
											 * put one, so the note reports the
											 * in-flight state instead.
											 */ }
											{ busy === addon.key
												? __(
														'Working…',
														'wc-low-stock-alert'
												  )
												: config.note }
										</span>
									</div>
								</div>
							</div>
						);
					} ) }
				</div>
			) }
		</>
	);
};

AddonsPage.displayName = 'AddonsPage';

export default AddonsPage;
