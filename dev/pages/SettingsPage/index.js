import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { __, sprintf } from '@wordpress/i18n';
import {
	LuSettings2,
	LuMail,
	LuBellRing,
	LuPalette,
	LuKeyRound,
	LuPuzzle,
} from 'react-icons/lu';
import {
	fetchSettings,
	saveSettings,
} from '@Redux/Slices/settingsSlice/settingsSlice';
import { fetchAddons } from '@Redux/Slices/addonsSlice/addonsSlice';
import AddonBadge from '@Components/AddonBadge';
import Button from '@Components/Button';
import LicensePanel from '@Components/LicensePanel';
import LockedPanel from '@Components/LockedPanel';
import ProBadge from '@Components/ProBadge';
import Switch from '@Components/Switch';
import Tabs from '@Components/Tabs';
import { cooldownOptions, proActive } from '@Utils/helper';
import { licenseConnected } from '@Utils/license';
import { go } from '../../router';

/** One labelled field with its helper line. */
const Field = ( { id, label, hint, children } ) => (
	<div className="min-w-0">
		<label htmlFor={ id } className="lsaw-input-title mb-1.5 block">
			{ label }
		</label>
		{ children }
		{ hint && (
			<span className="lsaw-fine-print mt-1.5 block">{ hint }</span>
		) }
	</div>
);

/** A toggle row: switch, label, helper line. */
const ToggleField = ( {
	id,
	label,
	hint,
	checked,
	onChange,
	disabled = false,
} ) => (
	<div className="flex items-start gap-3">
		<Switch
			id={ id }
			checked={ checked }
			onChange={ onChange }
			disabled={ disabled }
			label={ label }
		/>
		<span>
			<span className="block text-12.5 font-medium text-ink">
				{ label }
			</span>
			{ hint && (
				<span className="block text-11.5 text-muted">{ hint }</span>
			) }
		</span>
	</div>
);

/**
 * A settings panel with its own local draft and a Save button.
 *
 * Each tab posts ONLY its own section, so saving Email cannot clobber a
 * concurrent change to Alerts.
 */
const Panel = ( { title, blurb, section, initial, render, notice = null } ) => {
	const dispatch = useDispatch();
	const saving = useSelector( ( state ) => state.settings.saving );
	const [ draft, setDraft ] = useState( initial );

	useEffect( () => {
		setDraft( initial );
		// Keyed on the serialised section so a refetch hydrates the form without
		// stomping a draft on every unrelated store update.
	}, [ JSON.stringify( initial ) ] );

	const set = ( key, value ) =>
		setDraft( ( current ) => ( { ...current, [ key ]: value } ) );

	return (
		<div className="lsaw-panel">
			<h2 className="lsaw-section-title">{ title }</h2>
			<p className="lsaw-section-sub mb-5">{ blurb }</p>

			{ notice }

			<div className="flex flex-col gap-5">{ render( draft, set ) }</div>

			<div className="mt-6 flex justify-end border-t border-line pt-4.5">
				<Button
					className="lsaw-btn--primary"
					label={ __( 'Save changes', 'wc-low-stock-alert' ) }
					loadingLabel={ __( 'Saving…', 'wc-low-stock-alert' ) }
					isLoading={ saving }
					onClick={ () =>
						dispatch( saveSettings( { [ section ]: draft } ) )
					}
				/>
			</div>
		</div>
	);
};

const SettingsPage = ( { tab, theme, setTheme } ) => {
	const dispatch = useDispatch();
	const settings = useSelector( ( state ) => state.settings.data );
	const { items: addons, active } = useSelector( ( state ) => state.addons );

	useEffect( () => {
		dispatch( fetchSettings() );
		dispatch( fetchAddons() );
	}, [ dispatch ] );

	const activeAddons = addons.filter( ( addon ) =>
		active.includes( addon.key )
	);

	/*
	 * Add-ons this build cannot run but can describe. They get a tab of their
	 * own so the Settings rail has the SAME shape on free as on Pro: upgrading
	 * unlocks the tabs that were already there instead of growing the
	 * navigation, and nobody has to discover a screen they have never seen.
	 * The server decides what is previewable — `locked` comes from
	 * Addon_Registry, so the client cannot widen it.
	 */
	const lockedAddons = addons.filter(
		( addon ) => addon.locked && ( addon.settings?.fields || [] ).length > 0
	);

	const tabs = [
		{
			slug: 'general',
			title: __( 'General', 'wc-low-stock-alert' ),
			subTitle: __( 'Master switch & defaults', 'wc-low-stock-alert' ),
			icon: LuSettings2,
			content: (
				<Panel
					title={ __( 'General', 'wc-low-stock-alert' ) }
					blurb={ __(
						'Applies to every rule unless a rule overrides it.',
						'wc-low-stock-alert'
					) }
					section="general"
					initial={ settings.general }
					render={ ( draft, set ) => (
						<>
							<ToggleField
								id="lsaw-set-enabled"
								label={ __(
									'Enable stock notifications',
									'wc-low-stock-alert'
								) }
								hint={ __(
									'Master switch. Rules stay saved while it is off.',
									'wc-low-stock-alert'
								) }
								checked={ Boolean( draft.enabled ) }
								onChange={ ( value ) =>
									set( 'enabled', value )
								}
							/>
							<Field
								id="lsaw-set-threshold"
								label={ __(
									'Default threshold',
									'wc-low-stock-alert'
								) }
								hint={ __(
									'Used by the global fallback rule and by any product without its own override.',
									'wc-low-stock-alert'
								) }
							>
								<input
									id="lsaw-set-threshold"
									type="number"
									min="0"
									value={ draft.default_threshold }
									onChange={ ( e ) =>
										set(
											'default_threshold',
											Number( e.target.value )
										)
									}
									className="lsaw-input lsaw-input--sm"
								/>
							</Field>
							<Field
								id="lsaw-set-recipients"
								label={ __(
									'Default recipients',
									'wc-low-stock-alert'
								) }
								hint={ __(
									'Comma-separated email addresses. Manage roles on the Notifications screen.',
									'wc-low-stock-alert'
								) }
							>
								<input
									id="lsaw-set-recipients"
									value={ (
										draft.default_recipients || []
									).join( ', ' ) }
									onChange={ ( e ) =>
										set(
											'default_recipients',
											e.target.value
												.split( ',' )
												.map( ( entry ) =>
													entry.trim()
												)
										)
									}
									className="lsaw-input"
								/>
							</Field>
						</>
					) }
				/>
			),
		},
		{
			slug: 'email',
			title: __( 'Email', 'wc-low-stock-alert' ),
			subTitle: __( 'Sender & template', 'wc-low-stock-alert' ),
			icon: LuMail,
			content: (
				<Panel
					title={ __( 'Email', 'wc-low-stock-alert' ) }
					blurb={ __(
						'Sender identity and message wording.',
						'wc-low-stock-alert'
					) }
					section="email"
					initial={ settings.email }
					render={ ( draft, set ) => (
						<>
							<Field
								id="lsaw-set-fromname"
								label={ __(
									'From name',
									'wc-low-stock-alert'
								) }
							>
								<input
									id="lsaw-set-fromname"
									value={ draft.from_name }
									onChange={ ( e ) =>
										set( 'from_name', e.target.value )
									}
									className="lsaw-input"
								/>
							</Field>
							<Field
								id="lsaw-set-fromaddr"
								label={ __(
									'From address',
									'wc-low-stock-alert'
								) }
								hint={ __(
									'Leave blank to use the WooCommerce email sender.',
									'wc-low-stock-alert'
								) }
							>
								<input
									id="lsaw-set-fromaddr"
									type="email"
									value={ draft.from_address }
									onChange={ ( e ) =>
										set( 'from_address', e.target.value )
									}
									className="lsaw-input"
								/>
							</Field>
							<Field
								id="lsaw-set-subject"
								label={ __( 'Subject', 'wc-low-stock-alert' ) }
								hint={ __(
									'Placeholders: {product_name} {sku} {stock} {threshold} {alert_type}',
									'wc-low-stock-alert'
								) }
							>
								<input
									id="lsaw-set-subject"
									value={ draft.subject }
									onChange={ ( e ) =>
										set( 'subject', e.target.value )
									}
									className="lsaw-input"
								/>
							</Field>
							<Field
								id="lsaw-set-message"
								label={ __( 'Message', 'wc-low-stock-alert' ) }
								hint={ __(
									'Wrapped in your store’s WooCommerce email template.',
									'wc-low-stock-alert'
								) }
							>
								<input
									id="lsaw-set-message"
									value={ draft.message }
									onChange={ ( e ) =>
										set( 'message', e.target.value )
									}
									className="lsaw-input"
								/>
							</Field>
						</>
					) }
				/>
			),
		},
		{
			slug: 'alerts',
			title: __( 'Alerts', 'wc-low-stock-alert' ),
			subTitle: __( 'Duplicates & cooldown', 'wc-low-stock-alert' ),
			icon: LuBellRing,
			content: (
				<Panel
					title={ __( 'Alerts', 'wc-low-stock-alert' ) }
					blurb={ __(
						'How often the same product may alert you.',
						'wc-low-stock-alert'
					) }
					section="alerts"
					initial={ settings.alerts }
					render={ ( draft, set ) => (
						<>
							<ToggleField
								id="lsaw-set-dedup"
								label={ __(
									'Prevent duplicate alerts',
									'wc-low-stock-alert'
								) }
								hint={ __(
									'Alert only when the stock state changes.',
									'wc-low-stock-alert'
								) }
								checked={ Boolean( draft.prevent_duplicates ) }
								onChange={ ( value ) =>
									set( 'prevent_duplicates', value )
								}
							/>
							<Field
								id="lsaw-set-cooldown"
								label={ __(
									'Default cooldown',
									'wc-low-stock-alert'
								) }
								hint={ __(
									'Minimum gap between two alerts for the same product.',
									'wc-low-stock-alert'
								) }
							>
								<select
									id="lsaw-set-cooldown"
									value={ draft.default_cooldown }
									onChange={ ( e ) =>
										set(
											'default_cooldown',
											Number( e.target.value )
										)
									}
									className="lsaw-input lsaw-input--sm"
								>
									{ cooldownOptions().map( ( option ) => (
										<option
											key={ option.value }
											value={ option.value }
										>
											{ option.label }
										</option>
									) ) }
								</select>
							</Field>
							<ToggleField
								id="lsaw-set-back"
								label={ __(
									'Alert on back in stock',
									'wc-low-stock-alert'
								) }
								hint={ __(
									'Also notify when a product recovers above its threshold.',
									'wc-low-stock-alert'
								) }
								checked={ Boolean( draft.alert_back_in_stock ) }
								onChange={ ( value ) =>
									set( 'alert_back_in_stock', value )
								}
							/>
						</>
					) }
				/>
			),
		},
		{
			slug: 'appearance',
			title: __( 'Appearance', 'wc-low-stock-alert' ),
			subTitle: __( 'Light or dark', 'wc-low-stock-alert' ),
			icon: LuPalette,
			content: (
				<div className="lsaw-panel">
					<h2 className="lsaw-section-title">
						{ __( 'Appearance', 'wc-low-stock-alert' ) }
					</h2>
					<p className="lsaw-section-sub mb-5">
						{ __(
							'Applies instantly and follows your account across browsers — there is nothing to save here.',
							'wc-low-stock-alert'
						) }
					</p>

					{ /* The only place literal hexes belong: each card previews the
					    OTHER theme's palette, so reading them from tokens would paint
					    both swatches in whichever theme is currently active. */ }
					<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
						{ [
							[
								'light',
								__( 'Light', 'wc-low-stock-alert' ),
								'#ffffff',
								'#f6f7f8',
								'#1e1e1e',
							],
							[
								'dark',
								__( 'Dark', 'wc-low-stock-alert' ),
								'#1b2431',
								'#141a24',
								'#e6eaef',
							],
						].map( ( [ value, label, surface, body, ink ] ) => (
							<button
								key={ value }
								type="button"
								aria-pressed={ theme === value }
								onClick={ () => setTheme( value ) }
								className={ `rounded-card border p-4 text-left ${
									theme === value
										? 'border-primary bg-tint'
										: 'border-line bg-surface'
								}` }
							>
								<span
									className="mb-3 block h-16 w-full rounded-control border"
									style={ {
										background: body,
										borderColor: '#dcdcde',
									} }
								>
									<span
										className="m-2 block h-8 rounded-control"
										style={ {
											background: surface,
											border: '1px solid #dcdcde',
										} }
									>
										<span
											className="ml-2 mt-2 block h-1.5 w-16 rounded-pill"
											style={ {
												background: ink,
												opacity: 0.55,
											} }
										/>
									</span>
								</span>
								<span className="text-13 font-semibold text-ink">
									{ label }
								</span>
							</button>
						) ) }
					</div>
				</div>
			),
		},
		// Only once a licensing backend is wired up — until then there is no key
		// to enter, and asking for one on an unlocked Pro install is a dead end.
		...( proActive && ! licenseConnected()
			? []
			: [
					{
						slug: 'license',
						title: __( 'License', 'wc-low-stock-alert' ),
						subTitle: __(
							'Key & entitlement',
							'wc-low-stock-alert'
						),
						icon: LuKeyRound,
						content: <LicensePanel />,
					},
			  ] ),
		// One tab per ACTIVE addon. The rail is driven by the addon registry, so
		// the Pro plugin adds a settings section without editing a free file.
		...activeAddons.map( ( addon ) => ( {
			slug: addon.key,
			title: addon.name,
			subTitle: __( 'Addon settings', 'wc-low-stock-alert' ),
			icon: LuPuzzle,
			badge: <AddonBadge />,
			content: (
				<AddonSettings
					addon={ addon }
					missingDependency={ ( addon.requires || [] ).find(
						( key ) => ! active.includes( key )
					) }
				/>
			),
		} ) ),
		// Locked tabs sit last: what you can change comes before what you
		// cannot, and the PRO chip marks the difference down the rail.
		...lockedAddons.map( ( addon ) => ( {
			slug: addon.key,
			title: addon.name,
			subTitle: __( 'Pro add-on', 'wc-low-stock-alert' ),
			icon: LuPuzzle,
			badge: <ProBadge />,
			content: <AddonSettings addon={ addon } />,
		} ) ),
	];

	const activeSlug = tabs.some( ( entry ) => entry.slug === tab )
		? tab
		: 'general';

	return (
		<Tabs
			tabs={ tabs }
			activeSlug={ activeSlug }
			onSelect={ ( slug ) => go( `/settings/${ slug }` ) }
		/>
	);
};

/**
 * A settings panel rendered from an addon's declared schema.
 *
 * The schema is `[{ type, key, label, hint, value }]`; anything the addon does
 * not declare simply does not render, so a new addon field needs no change here.
 */
const AddonSettings = ( { addon, missingDependency } ) => {
	const dispatch = useDispatch();
	const saving = useSelector( ( state ) => state.settings.saving );
	const fields = addon.settings?.fields || [];

	const [ draft, setDraft ] = useState( () =>
		fields.reduce(
			( acc, field ) => ( { ...acc, [ field.key ]: field.value } ),
			{}
		)
	);

	if ( ! fields.length ) {
		return (
			<div className="lsaw-panel">
				<h2 className="lsaw-section-title">{ addon.name }</h2>
				<p className="lsaw-section-sub">
					{ __(
						'This add-on has no settings of its own.',
						'wc-low-stock-alert'
					) }
				</p>
			</div>
		);
	}

	const fieldNodes = (
		<div className="flex flex-col gap-5">
			{ fields.map( ( field ) => {
				const id = `lsaw-addon-${ addon.key }-${ field.key }`;

				if ( 'toggle' === field.type ) {
					return (
						<ToggleField
							key={ field.key }
							id={ id }
							label={ field.label }
							hint={ field.hint }
							checked={ Boolean( draft[ field.key ] ) }
							onChange={ ( value ) =>
								setDraft( ( current ) => ( {
									...current,
									[ field.key ]: value,
								} ) )
							}
						/>
					);
				}

				if ( 'select' === field.type ) {
					return (
						<Field
							key={ field.key }
							id={ id }
							label={ field.label }
							hint={ field.hint }
						>
							<select
								id={ id }
								value={ draft[ field.key ] ?? '' }
								onChange={ ( e ) =>
									setDraft( ( current ) => ( {
										...current,
										[ field.key ]: e.target.value,
									} ) )
								}
								className="lsaw-input"
							>
								{ ( field.options || [] ).map( ( option ) => (
									<option
										key={ option.value }
										value={ option.value }
									>
										{ option.label }
									</option>
								) ) }
							</select>
						</Field>
					);
				}

				return (
					<Field
						key={ field.key }
						id={ id }
						label={ field.label }
						hint={ field.hint }
					>
						<input
							id={ id }
							type={
								'password' === field.type ? 'password' : 'text'
							}
							autoComplete={
								'password' === field.type
									? 'new-password'
									: 'off'
							}
							value={ draft[ field.key ] ?? '' }
							placeholder={ field.placeholder || '' }
							onChange={ ( e ) =>
								setDraft( ( current ) => ( {
									...current,
									[ field.key ]: e.target.value,
								} ) )
							}
							className="lsaw-input"
						/>
					</Field>
				);
			} ) }
		</div>
	);

	/*
	 * Locked: the SAME renderer and the same fields, wrapped in LockedPanel's
	 * disabled fieldset, with no Save button — there is nothing behind the glass
	 * to save to, and the settings route rejects a write to an inactive add-on
	 * anyway. Reusing this renderer rather than hand-drawing a mock is the
	 * point: the preview cannot drift from the real form, because it IS the
	 * real form.
	 */
	if ( addon.locked ) {
		return (
			<LockedPanel
				title={ addon.settings?.title || addon.name }
				description={ addon.settings?.blurb || addon.description }
				note={
					// `requires_names` is the server's list of this add-on's
					// dependencies that are NOT active, so the note names them
					// instead of hardcoding a relationship that may change.
					( addon.requires_names || [] ).length
						? sprintf(
								/* translators: %s: add-on names that must be active first. */
								__(
									'Also needs %s switched on.',
									'wc-low-stock-alert'
								),
								( addon.requires_names || [] ).join( ', ' )
						  )
						: __(
								'Settings become editable as soon as a licence is active.',
								'wc-low-stock-alert'
						  )
				}
			>
				{ fieldNodes }
			</LockedPanel>
		);
	}

	return (
		<div className="lsaw-panel">
			<div className="mb-1 flex items-center gap-2">
				<h2 className="lsaw-section-title">
					{ addon.settings?.title || addon.name }
				</h2>
				<AddonBadge />
			</div>
			<p className="lsaw-section-sub mb-5">
				{ addon.settings?.blurb || addon.description }
			</p>

			{ missingDependency && (
				<div
					className="lsaw-notice lsaw-notice--warn mb-5"
					role="status"
				>
					{ __(
						'A add-on this one depends on is inactive, so these settings cannot take effect yet. Activate it on the Add-ons page first.',
						'wc-low-stock-alert'
					) }
				</div>
			) }

			{ fieldNodes }

			<div className="mt-6 flex justify-end border-t border-line pt-4.5">
				<Button
					className="lsaw-btn--primary"
					label={ __( 'Save changes', 'wc-low-stock-alert' ) }
					loadingLabel={ __( 'Saving…', 'wc-low-stock-alert' ) }
					isLoading={ saving }
					onClick={ () =>
						dispatch(
							saveSettings( {
								addon: { key: addon.key, settings: draft },
							} )
						)
					}
				/>
			</div>
		</div>
	);
};

SettingsPage.displayName = 'SettingsPage';

export default SettingsPage;
