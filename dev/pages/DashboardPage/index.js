import React, { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { __, _n, sprintf } from '@wordpress/i18n';
import { LuChartColumn, LuPlus } from 'react-icons/lu';
import { fetchStats, setRange } from '@Redux/Slices/statsSlice/statsSlice';
import Button from '@Components/Button';
import EmptyState from '@Components/EmptyState';
import { proActive } from '@Utils/helper';
import { go } from '../../router';
import AttentionList from './AttentionList';
import InventoryTable from './InventoryTable';
import RecentAlerts from './RecentAlerts';
import StatCards from './StatCards';
import StatusDonut from './StatusDonut';
import TrendChart from './TrendChart';

const RANGES = [ 7, 30, 90 ];

const RangePicker = ( { range, onChange } ) => (
	<div
		className="flex gap-1"
		role="group"
		aria-label={ __( 'Date range', 'wc-low-stock-alert' ) }
	>
		{ RANGES.map( ( value ) => (
			<button
				key={ value }
				type="button"
				aria-pressed={ range === value }
				onClick={ () => onChange( value ) }
				className={ `cursor-pointer rounded-pill border border-solid px-3 py-1.5 text-11.5 ${
					range === value
						? 'border-primary bg-tint font-semibold text-primary-ink'
						: 'border-line bg-surface font-medium text-muted'
				}` }
			>
				{ sprintf(
					/* translators: %d: number of days. */
					_n( '%d day', '%d days', value, 'wc-low-stock-alert' ),
					value
				) }
			</button>
		) ) }
	</div>
);

const LinkButton = ( { onClick, children } ) => (
	<button
		type="button"
		onClick={ onClick }
		className="cursor-pointer border-0 bg-transparent p-0 text-12.5 font-medium text-primary-ink hover:underline"
	>
		{ children }
	</button>
);

const TopProducts = ( { products } ) => {
	const max = Math.max( 1, ...products.map( ( p ) => p.count ) );

	if ( ! products.length ) {
		return (
			<p className="m-0 flex flex-1 items-center justify-center py-8 text-center text-12.5 text-muted">
				{ __(
					'Nothing yet — this fills in as alerts are sent.',
					'wc-low-stock-alert'
				) }
			</p>
		);
	}

	return (
		<div className="flex flex-col gap-3.5">
			{ products.map( ( product ) => (
				<div key={ `${ product.product_id }-${ product.name }` }>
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
									( product.count / max ) * 100
								) }%`,
							} }
						/>
					</div>
				</div>
			) ) }
		</div>
	);
};

const DashboardPage = () => {
	const dispatch = useDispatch();
	const {
		range,
		cards,
		previous,
		stock,
		attention,
		series,
		topProducts,
		status,
		error,
	} = useSelector( ( state ) => state.stats );
	const [ tab, setTab ] = useState( '' );
	const inventory = useRef( null );

	useEffect( () => {
		dispatch( fetchStats( range ) );
	}, [ dispatch, range ] );

	// Buckets exist once any request has succeeded; keep showing the last
	// figures while another range loads.
	const loaded = series.length > 0;
	const hasAlerts = series.some( ( day ) => day.low || day.out || day.back );

	const showStock = ( value ) => {
		setTab( value );
		inventory.current?.scrollIntoView( {
			behavior: 'smooth',
			block: 'start',
		} );
	};

	return (
		<>
			<div className="mb-5 flex flex-wrap items-center justify-between gap-3">
				<div>
					<h1 className="m-0 p-0 text-19 font-semibold tracking-tight text-ink">
						{ __( 'Stock overview', 'wc-low-stock-alert' ) }
					</h1>
					<p className="m-0 mt-1 text-12.5 text-muted">
						{ __(
							'What needs restocking, and which alerts went out.',
							'wc-low-stock-alert'
						) }
					</p>
				</div>
				<div className="flex flex-wrap items-center gap-2.5">
					<Button
						className="lsaw-btn--primary"
						label={ __( 'Add rule', 'wc-low-stock-alert' ) }
						icon={ <LuPlus size={ 15 } /> }
						onClick={ () => go( '/rules/new' ) }
					/>
				</div>
			</div>

			{ 'failed' === status && (
				<div
					className="lsaw-notice lsaw-notice--danger mb-5"
					role="alert"
				>
					<span className="mb-1 block font-semibold text-danger-ink">
						{ __(
							'Couldn’t load the dashboard',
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
						label={ __( 'Try again', 'wc-low-stock-alert' ) }
						onClick={ () => dispatch( fetchStats( range ) ) }
					/>
				</div>
			) }

			{ ! loaded && 'failed' !== status && (
				<div aria-busy="true">
					<div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
						{ [ 0, 1, 2, 3 ].map( ( n ) => (
							<div
								key={ n }
								className="lsaw-skeleton h-[104px]"
							/>
						) ) }
					</div>
					<div className="lsaw-skeleton h-[300px]" />
				</div>
			) }

			{ loaded && (
				<>
					<StatCards
						cards={ cards }
						previous={ previous }
						series={ series }
						range={ range }
						onShowStock={ showStock }
						onShowLogs={
							proActive ? () => go( '/logs' ) : undefined
						}
					/>

					<div className="mb-5 grid grid-cols-1 gap-5 xl:grid-cols-[1.55fr_1fr]">
						<div className="lsaw-panel min-w-0">
							<div className="mb-4 flex flex-wrap items-center justify-between gap-3">
								<h2 className="lsaw-section-title">
									{ __(
										'Alerts over time',
										'wc-low-stock-alert'
									) }
								</h2>
								<RangePicker
									range={ range }
									onChange={ ( value ) =>
										dispatch( setRange( value ) )
									}
								/>
							</div>
							{ hasAlerts ? (
								<TrendChart series={ series } />
							) : (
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
						<div className="lsaw-panel flex min-w-0 flex-col">
							<h2 className="lsaw-section-title mb-4">
								{ __(
									'Stock status overview',
									'wc-low-stock-alert'
								) }
							</h2>
							<StatusDonut stock={ stock } />
						</div>
					</div>

					<div className="mb-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
						<div className="lsaw-panel flex min-w-0 flex-col">
							<div className="mb-2 flex items-center justify-between gap-3">
								<h2 className="lsaw-section-title">
									{ __(
										'Needs attention',
										'wc-low-stock-alert'
									) }
								</h2>
								{ proActive && (
									<LinkButton
										onClick={ () => go( '/products' ) }
									>
										{ __(
											'Manage products',
											'wc-low-stock-alert'
										) }
									</LinkButton>
								) }
							</div>
							<AttentionList items={ attention } />
						</div>
						<div className="lsaw-panel flex min-w-0 flex-col">
							<h2 className="lsaw-section-title mb-4">
								{ __(
									'Top alert products',
									'wc-low-stock-alert'
								) }
							</h2>
							<TopProducts products={ topProducts } />
						</div>
					</div>
				</>
			) }

			<div className="lsaw-panel mb-5 scroll-mt-24" ref={ inventory }>
				<h2 className="lsaw-section-title mb-3">
					{ __( 'Inventory', 'wc-low-stock-alert' ) }
				</h2>
				<InventoryTable tab={ tab } onTab={ setTab } counts={ stock } />
			</div>

			{ proActive && <RecentAlerts /> }
		</>
	);
};

DashboardPage.displayName = 'DashboardPage';

export default DashboardPage;
