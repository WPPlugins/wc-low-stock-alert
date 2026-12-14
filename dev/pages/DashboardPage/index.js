import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { __, _n, sprintf } from '@wordpress/i18n';
import { LuChartColumn, LuPackageSearch } from 'react-icons/lu';
import { fetchStats, setRange } from '@Redux/Slices/statsSlice/statsSlice';
import { fetchLogs, setLogFilter } from '@Redux/Slices/logsSlice/logsSlice';
import Badge from '@Components/Badge';
import Button from '@Components/Button';
import DataTable from '@Components/DataTable';
import Drawer from '@Components/Drawer';
import EmptyState from '@Components/EmptyState';
import Toolbar, { ToolbarSearch, ToolbarSelect } from '@Components/Toolbar';
import LogDetail from '@Pages/LogsPage/LogDetail';
import {
	alertTypeLabel,
	formatDateTime,
	proActive,
	statusLabel,
} from '@Utils/helper';
import { go, goPricing } from '../../router';

const RANGES = [ 7, 30, 90 ];

/**
 * The overview chart.
 *
 * Flex spans with computed heights, not a chart library: twenty-one bars do not
 * justify shipping Recharts inside a WordPress admin bundle, and the design's
 * grouped bars are three spans in a row.
 */
const Chart = ( { series } ) => {
	// Scaled against max × 1.15 so the tallest bar never touches the top of the
	// plot — a bar flush with the ceiling reads as clipped data.
	const max =
		Math.max( 1, ...series.flatMap( ( d ) => [ d.low, d.out, d.back ] ) ) *
		1.15;
	const barWidth = series.length > 6 ? 11 : 15;

	const bar = ( value, color ) => ( {
		width: `${ barWidth }px`,
		height: `${ Math.round( ( value / max ) * 150 ) }px`,
		borderRadius: '3px 3px 0 0',
		background: `var(${ color })`,
	} );

	const totals = {
		low: series.reduce( ( sum, d ) => sum + d.low, 0 ),
		out: series.reduce( ( sum, d ) => sum + d.out, 0 ),
		back: series.reduce( ( sum, d ) => sum + d.back, 0 ),
	};

	const low = __( 'Low stock', 'wc-low-stock-alert' );
	const out = __( 'Out of stock', 'wc-low-stock-alert' );
	const back = __( 'Back in stock', 'wc-low-stock-alert' );

	const legend = [
		[ low, '--lsaw-series-low', totals.low ],
		[ out, '--lsaw-series-out', totals.out ],
		[ back, '--lsaw-series-back', totals.back ],
	];

	return (
		<>
			<div className="flex h-[170px] items-end gap-[18px] border-b border-line pb-2">
				{ series.map( ( day ) => (
					<div
						key={ day.label }
						className="flex h-full flex-1 flex-col items-center justify-end gap-1.5 rounded-t-control transition-colors hover:bg-tint-weak"
						/* The only read-out this chart has. Three unlabelled bars
						   per day are a shape, not a figure — on hover the day
						   states its own numbers rather than making the user
						   measure a bar against a legend. */
						title={ `${ day.label } — ${ low }: ${ day.low }, ${ out }: ${ day.out }, ${ back }: ${ day.back }` }
					>
						<div className="flex w-full items-end justify-center gap-[3px]">
							<span
								style={ bar( day.low, '--lsaw-series-low' ) }
							/>
							<span
								style={ bar( day.out, '--lsaw-series-out' ) }
							/>
							<span
								style={ bar( day.back, '--lsaw-series-back' ) }
							/>
						</div>
					</div>
				) ) }
			</div>

			<div className="mt-2.5 flex gap-[18px]">
				{ series.map( ( day ) => (
					<span
						key={ day.label }
						className="flex-1 text-center text-11 text-muted"
					>
						{ day.label }
					</span>
				) ) }
			</div>

			<div className="mt-3.5 flex flex-wrap gap-[18px] border-t border-line pt-3.5">
				{ legend.map( ( [ label, token, total ] ) => (
					<span
						key={ label }
						className="flex items-center gap-[7px] text-12 text-muted"
					>
						<span
							className="h-[9px] w-[9px] rounded-control"
							style={ { background: `var(${ token })` } }
						/>
						{ label }
						<strong className="font-semibold tabular-nums text-ink">
							{ total }
						</strong>
					</span>
				) ) }
			</div>
		</>
	);
};

const StatCard = ( { dot, label, value, hint } ) => (
	<div className="lsaw-panel">
		<div className="mb-2 flex items-center gap-[7px]">
			<span
				className="h-2 w-2 rounded-pill"
				style={ { background: `var(${ dot })` } }
			/>
			<span className="text-12 font-medium text-muted">{ label }</span>
		</div>
		<span className="block text-27 font-semibold leading-none tracking-tight tabular-nums text-ink">
			{ value }
		</span>
		<span className="mt-1.5 block text-11 text-muted">{ hint }</span>
	</div>
);

const DashboardPage = () => {
	const dispatch = useDispatch();
	const { range, cards, series, topProducts, status, error } = useSelector(
		( state ) => state.stats
	);
	const logs = useSelector( ( state ) => state.logs );
	const [ detail, setDetail ] = useState( null );

	useEffect( () => {
		dispatch( fetchStats( range ) );
	}, [ dispatch, range ] );

	useEffect( () => {
		// Free has no logs screen, and /logs returns 403 there — do not fire a
		// request whose only possible outcome is an error toast.
		if ( proActive ) {
			dispatch( fetchLogs() );
		}
	}, [ dispatch, logs.filters, logs.page ] );

	const topMax = Math.max( 1, ...topProducts.map( ( p ) => p.count ) );
	// Buckets always exist for the selected range; alerts may not.
	const hasAlerts = series.some( ( day ) => day.low || day.out || day.back );

	const columns = [
		{ key: 'product', label: __( 'Product', 'wc-low-stock-alert' ) },
		{ key: 'sku', label: __( 'SKU', 'wc-low-stock-alert' ) },
		{ key: 'stock', label: __( 'Stock', 'wc-low-stock-alert' ) },
		{ key: 'threshold', label: __( 'Threshold', 'wc-low-stock-alert' ) },
		{ key: 'type', label: __( 'Alert type', 'wc-low-stock-alert' ) },
		{ key: 'date', label: __( 'Date', 'wc-low-stock-alert' ) },
		{ key: 'status', label: __( 'Status', 'wc-low-stock-alert' ) },
	];

	return (
		<>
			<div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
				<StatCard
					dot="--lsaw-series-low"
					label={ __( 'Low stock products', 'wc-low-stock-alert' ) }
					value={ cards.low_stock }
					hint={ __(
						'currently below threshold',
						'wc-low-stock-alert'
					) }
				/>
				<StatCard
					dot="--lsaw-series-out"
					label={ __( 'Out of stock', 'wc-low-stock-alert' ) }
					value={ cards.out_of_stock }
					hint={ __( 'need reorder now', 'wc-low-stock-alert' ) }
				/>
				<StatCard
					dot="--lsaw-series-back"
					label={ __( 'Alerts triggered', 'wc-low-stock-alert' ) }
					value={ cards.alerts }
					hint={ sprintf(
						/* translators: %d: number of days in the selected range. */
						_n(
							'last %d day',
							'last %d days',
							range,
							'wc-low-stock-alert'
						),
						range
					) }
				/>
				<StatCard
					dot="--lsaw-addon-ink"
					label={ __( 'Notifications sent', 'wc-low-stock-alert' ) }
					value={ cards.sent }
					hint={
						cards.failed
							? sprintf(
									/* translators: %d: number of failed deliveries. */
									_n(
										'%d failed delivery',
										'%d failed deliveries',
										cards.failed,
										'wc-low-stock-alert'
									),
									cards.failed
							  )
							: __( 'no failures', 'wc-low-stock-alert' )
					}
				/>
			</div>

			<div className="mb-5 grid grid-cols-1 gap-5 xl:grid-cols-[1.55fr_1fr]">
				<div className="lsaw-panel">
					<div className="mb-1 flex items-center justify-between gap-3">
						<h2 className="lsaw-section-title">
							{ __(
								'Stock Alert Overview',
								'wc-low-stock-alert'
							) }
						</h2>
						<div className="flex gap-1">
							{ RANGES.map( ( value ) => (
								<button
									key={ value }
									type="button"
									aria-pressed={ range === value }
									onClick={ () =>
										dispatch( setRange( value ) )
									}
									className={ `rounded-pill border px-2.5 py-1 text-11.5 ${
										range === value
											? 'border-primary bg-tint font-semibold text-primary-ink'
											: 'border-line bg-surface font-medium text-muted'
									}` }
								>
									{ sprintf(
										/* translators: %d: number of days. */
										_n(
											'%d day',
											'%d days',
											value,
											'wc-low-stock-alert'
										),
										value
									) }
								</button>
							) ) }
						</div>
					</div>
					<p className="mb-4 mt-0 text-12 text-muted">
						{ __(
							'Alerts by type over the selected range.',
							'wc-low-stock-alert'
						) }
					</p>

					{ 'loading' === status && (
						<div className="lsaw-skeleton h-[220px]" />
					) }
					{ 'failed' === status && (
						<div
							className="lsaw-notice lsaw-notice--danger"
							role="alert"
						>
							<span className="mb-1 block font-semibold text-danger-ink">
								{ __(
									'Couldn’t load the chart',
									'wc-low-stock-alert'
								) }
							</span>
							<span className="mb-3 block">
								{ error ||
									__(
										'Your alerts are still being recorded.',
										'wc-low-stock-alert'
									) }
							</span>
							<Button
								className="lsaw-btn--danger-outline"
								label={ __(
									'Try again',
									'wc-low-stock-alert'
								) }
								onClick={ () =>
									dispatch( fetchStats( range ) )
								}
							/>
						</div>
					) }
					{ 'succeeded' === status && hasAlerts && (
						<Chart series={ series } />
					) }
					{ 'succeeded' === status && ! hasAlerts && (
						<EmptyState
							icon={ <LuChartColumn size={ 22 } /> }
							title={ __(
								'No alerts in this range',
								'wc-low-stock-alert'
							) }
							description={ __(
								'The chart fills in as products cross their thresholds. Try a longer range, or check that a rule is enabled.',
								'wc-low-stock-alert'
							) }
							action={ {
								label: __(
									'Review alert rules',
									'wc-low-stock-alert'
								),
								onClick: () => go( '/rules' ),
							} }
						/>
					) }
				</div>

				<div className="lsaw-panel flex flex-col">
					<h2 className="lsaw-section-title">
						{ __( 'Top Alert Products', 'wc-low-stock-alert' ) }
					</h2>
					<p className="mb-4 mt-1 text-12 text-muted">
						{ __(
							'Most alerts triggered in this range.',
							'wc-low-stock-alert'
						) }
					</p>
					{ topProducts.length ? (
						<div className="flex flex-col gap-3.5">
							{ topProducts.map( ( product ) => (
								<div
									key={ `${ product.product_id }-${ product.name }` }
								>
									<div className="mb-1.5 flex items-baseline justify-between gap-2.5">
										<span className="truncate text-12.5 font-medium text-ink">
											{ product.name }
										</span>
										<span className="shrink-0 text-12 tabular-nums text-muted">
											{ product.count }
										</span>
									</div>
									<div className="h-[5px] overflow-hidden rounded-pill bg-rule">
										<div
											className="h-full rounded-pill bg-primary"
											style={ {
												width: `${ Math.round(
													( product.count / topMax ) *
														100
												) }%`,
											} }
										/>
									</div>
								</div>
							) ) }
						</div>
					) : (
						<p className="m-0 flex flex-1 items-center justify-center pb-6 text-center text-12.5 text-muted">
							{ __(
								'Nothing yet — this fills in as alerts are sent.',
								'wc-low-stock-alert'
							) }
						</p>
					) }
				</div>
			</div>

			<div className="lsaw-panel">
				<div className="mb-3.5 flex items-center justify-between gap-3">
					<h2 className="lsaw-section-title">
						{ __( 'Recent Alerts', 'wc-low-stock-alert' ) }
					</h2>
					<button
						type="button"
						onClick={ () => go( '/logs' ) }
						className="border-0 bg-transparent p-0 text-12.5 font-medium text-primary-ink hover:underline"
					>
						{ __( 'View notification logs', 'wc-low-stock-alert' ) }
					</button>
				</div>

				{ proActive ? (
					<>
						<Toolbar className="mb-4">
							<ToolbarSearch
								id="lsaw-dash-search"
								value={ logs.filters.q }
								onChange={ ( q ) =>
									dispatch( setLogFilter( { q } ) )
								}
								placeholder={ __(
									'Search product or SKU…',
									'wc-low-stock-alert'
								) }
							/>
							<ToolbarSelect
								id="lsaw-dash-type"
								label={ __(
									'Alert type',
									'wc-low-stock-alert'
								) }
								value={ logs.filters.alert_type }
								onChange={ ( alert_type ) =>
									dispatch( setLogFilter( { alert_type } ) )
								}
								options={ [
									{
										value: '',
										label: __(
											'All alert types',
											'wc-low-stock-alert'
										),
									},
									{
										value: 'low_stock',
										label: alertTypeLabel( 'low_stock' ),
									},
									{
										value: 'out_of_stock',
										label: alertTypeLabel( 'out_of_stock' ),
									},
									{
										value: 'back_in_stock',
										label: alertTypeLabel(
											'back_in_stock'
										),
									},
								] }
							/>
							<ToolbarSelect
								id="lsaw-dash-status"
								label={ __( 'Status', 'wc-low-stock-alert' ) }
								value={ logs.filters.status }
								onChange={ ( value ) =>
									dispatch(
										setLogFilter( { status: value } )
									)
								}
								options={ [
									{
										value: '',
										label: __(
											'All statuses',
											'wc-low-stock-alert'
										),
									},
									{
										value: 'sent',
										label: statusLabel( 'sent' ),
									},
									{
										value: 'failed',
										label: statusLabel( 'failed' ),
									},
									{
										value: 'pending',
										label: statusLabel( 'pending' ),
									},
								] }
							/>
						</Toolbar>

						<DataTable
							columns={ columns }
							rows={ logs.items.slice( 0, 6 ) }
							status={ logs.status }
							error={ logs.error }
							onRetry={ () => dispatch( fetchLogs() ) }
							empty={
								<EmptyState
									icon={ <LuPackageSearch size={ 18 } /> }
									title={ __(
										'No alerts yet',
										'wc-low-stock-alert'
									) }
									description={ __(
										'Alerts appear here as soon as a product crosses a rule’s threshold.',
										'wc-low-stock-alert'
									) }
									action={ {
										label: __(
											'Create your first rule',
											'wc-low-stock-alert'
										),
										onClick: () => go( '/rules/new' ),
									} }
								/>
							}
							renderRow={ ( row ) => (
								<tr
									key={ row.id }
									className="is-clickable"
									onClick={ () => setDetail( row ) }
									onKeyDown={ ( e ) =>
										'Enter' === e.key && setDetail( row )
									}
									tabIndex={ 0 }
								>
									<td className="font-medium">
										{ row.product_name || '—' }
									</td>
									<td className="lsaw-mono whitespace-nowrap text-muted">
										{ row.sku || '—' }
									</td>
									<td>{ row.stock }</td>
									<td className="text-muted">
										{ row.threshold }
									</td>
									<td>
										<Badge variant={ row.alert_type }>
											{ alertTypeLabel( row.alert_type ) }
										</Badge>
									</td>
									<td className="whitespace-nowrap text-muted">
										{ formatDateTime( row.created_at ) }
									</td>
									<td>
										<Badge variant={ row.status }>
											{ statusLabel( row.status ) }
										</Badge>
									</td>
								</tr>
							) }
						/>
					</>
				) : (
					<EmptyState
						icon={ <LuPackageSearch size={ 18 } /> }
						title={ __(
							'Notification logs are a Pro feature',
							'wc-low-stock-alert'
						) }
						description={ __(
							'Pro records every notification with its delivery status, so you can see what was sent, to whom, and what failed.',
							'wc-low-stock-alert'
						) }
						action={ {
							label: __(
								'See what Pro adds',
								'wc-low-stock-alert'
							),
							onClick: goPricing,
						} }
					/>
				) }
			</div>

			<Drawer
				open={ Boolean( detail ) }
				onClose={ () => setDetail( null ) }
				title={ __( 'Notification detail', 'wc-low-stock-alert' ) }
				subtitle={ detail ? formatDateTime( detail.created_at ) : '' }
			>
				{ detail && <LogDetail row={ detail } /> }
			</Drawer>
		</>
	);
};

DashboardPage.displayName = 'DashboardPage';

export default DashboardPage;
