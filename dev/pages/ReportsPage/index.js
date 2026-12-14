import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { __ } from '@wordpress/i18n';
import { LuSend } from 'react-icons/lu';
import { fetchAddons, testAddon } from '@Redux/Slices/addonsSlice/addonsSlice';
import { fetchStats } from '@Redux/Slices/statsSlice/statsSlice';
import AddonBadge from '@Components/AddonBadge';
import Button from '@Components/Button';
import { go } from '../../router';

const ADDON_KEY = 'reports';

/**
 * Reports.
 *
 * A gated PAGE gets a short honest message and a way forward — never a dimmed
 * fake UI. That is the opposite of a locked PANEL inside a working screen,
 * where a preview is the point; here there is nothing real behind the glass, so
 * showing a mock would be a lie about what is installed.
 */
const ReportsPage = () => {
	const dispatch = useDispatch();
	const { items, active, busy } = useSelector( ( state ) => state.addons );
	const { series, range, status } = useSelector( ( state ) => state.stats );

	const isActive = active.includes( ADDON_KEY );
	const addon = items.find( ( entry ) => entry.key === ADDON_KEY );

	useEffect( () => {
		dispatch( fetchAddons() );
	}, [ dispatch ] );

	useEffect( () => {
		if ( isActive ) {
			dispatch( fetchStats( range ) );
		}
	}, [ dispatch, isActive, range ] );

	if ( ! isActive ) {
		return (
			<div className="lsaw-panel px-7 py-10 text-center">
				<h2 className="mb-2 mt-0 text-15 font-semibold tracking-snugger text-ink">
					{ __(
						'Reports aren’t available yet',
						'wc-low-stock-alert'
					) }
				</h2>
				<p className="mx-auto mb-5 mt-0 max-w-[440px] text-13 leading-relaxed text-muted">
					{ __(
						'Scheduled stock reports and alert trends come from the Reports & Analytics add-on. Activate it to see this screen.',
						'wc-low-stock-alert'
					) }
				</p>
				<Button
					className="lsaw-btn--primary"
					label={ __( 'Go to Add-ons', 'wc-low-stock-alert' ) }
					onClick={ () => go( '/addons' ) }
				/>
			</div>
		);
	}

	/*
	 * `addon.settings` is the SCHEMA — { title, blurb, fields } — not a map of
	 * values, so reading `settings.frequency` off it was always undefined and
	 * this header silently fell back to its placeholder text. The current value
	 * lives on each field.
	 */
	const values = ( addon?.settings?.fields || [] ).reduce(
		( acc, field ) => ( { ...acc, [ field.key ]: field.value } ),
		{}
	);
	const frequencyLabel = ( addon?.settings?.fields || [] )
		.find( ( field ) => 'frequency' === field.key )
		?.options?.find(
			( option ) => option.value === values.frequency
		)?.label;

	const max = Math.max( 1, ...series.map( ( d ) => d.low + d.out + d.back ) );

	return (
		<>
			<div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-card border border-addon-border bg-surface px-5 py-4">
				<div className="min-w-0">
					<div className="mb-1 flex items-center gap-2">
						<h2 className="lsaw-section-title">
							{ __(
								'Scheduled reports are on',
								'wc-low-stock-alert'
							) }
						</h2>
						<AddonBadge />
					</div>
					<p className="m-0 text-12.5 text-muted">
						{ frequencyLabel ||
							__(
								'Schedule set in the add-on’s settings.',
								'wc-low-stock-alert'
							) }
						{ values.send_to
							? ` → ${ values.send_to }`
							: ` → ${ __(
									'your alert recipients',
									'wc-low-stock-alert'
							  ) }` }
					</p>
				</div>
				<div className="flex gap-2.5">
					<Button
						className="lsaw-btn--tint"
						label={ __( 'Report settings', 'wc-low-stock-alert' ) }
						onClick={ () => go( `/settings/${ ADDON_KEY }` ) }
					/>
					{ /* Was a dead button — no onClick at all. */ }
					<Button
						className="lsaw-btn--addon"
						icon={ <LuSend size={ 14 } /> }
						label={ __( 'Send now', 'wc-low-stock-alert' ) }
						loadingLabel={ __( 'Sending…', 'wc-low-stock-alert' ) }
						isLoading={ busy === ADDON_KEY }
						onClick={ () => dispatch( testAddon( ADDON_KEY ) ) }
					/>
				</div>
			</div>

			<div className="lsaw-panel">
				<div className="mb-1 flex items-center gap-2">
					<h3 className="lsaw-section-title">
						{ __( 'Stock trend', 'wc-low-stock-alert' ) }
					</h3>
					<span className="text-11 text-muted">
						{ __( 'live data', 'wc-low-stock-alert' ) }
					</span>
				</div>
				<p className="lsaw-section-sub mb-4">
					{ __(
						'Total alerts per bucket over the selected range.',
						'wc-low-stock-alert'
					) }
				</p>

				{ 'loading' === status ? (
					<div className="lsaw-skeleton h-[150px]" />
				) : (
					<div className="flex h-[150px] items-end gap-2.5 border-b border-line pb-1.5">
						{ series.map( ( bucket ) => (
							<span
								key={ bucket.label }
								title={ `${ bucket.label }: ${
									bucket.low + bucket.out + bucket.back
								}` }
								className="flex-1 rounded-t-control"
								style={ {
									background: 'var(--lsaw-addon-ink)',
									height: `${ Math.round(
										( ( bucket.low +
											bucket.out +
											bucket.back ) /
											max ) *
											140
									) }px`,
								} }
							/>
						) ) }
					</div>
				) }
			</div>
		</>
	);
};

ReportsPage.displayName = 'ReportsPage';

export default ReportsPage;
