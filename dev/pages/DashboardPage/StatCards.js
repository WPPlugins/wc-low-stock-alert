import React from 'react';
import { __, _n, sprintf } from '@wordpress/i18n';
import {
	LuBell,
	LuPackageMinus,
	LuPackageX,
	LuSend,
	LuTrendingDown,
	LuTrendingUp,
} from 'react-icons/lu';

const Sparkline = ( { values, token } ) => {
	const max = Math.max( ...values );

	// A flat line at zero says nothing the number does not.
	if ( values.length < 2 || ! max ) {
		return null;
	}

	const points = values
		.map(
			( v, i ) =>
				`${ ( i / ( values.length - 1 ) ) * 70 },${
					28 - ( v / max ) * 26
				}`
		)
		.join( ' ' );

	return (
		<svg width="70" height="30" aria-hidden="true" className="shrink-0">
			<polyline
				points={ points }
				fill="none"
				stroke={ `var(${ token })` }
				strokeWidth="2"
				strokeLinecap="round"
				strokeLinejoin="round"
			/>
		</svg>
	);
};

/** Change against the window before this one; nothing when it cannot be known. */
const Trend = ( { current, previous } ) => {
	if ( ! previous ) {
		return null;
	}

	const change = Math.round( ( ( current - previous ) / previous ) * 100 );
	const Icon = change < 0 ? LuTrendingDown : LuTrendingUp;

	return (
		<span className="mr-1.5 inline-flex items-center gap-1 font-semibold text-ink">
			{ 0 !== change && <Icon size={ 12 } aria-hidden="true" /> }
			{ change > 0 ? `+${ change }%` : `${ change }%` }
		</span>
	);
};

const StatCard = ( { tone, label, value, hint, visual, onClick } ) => {
	const Tag = onClick ? 'button' : 'div';

	return (
		<Tag
			type={ onClick ? 'button' : undefined }
			onClick={ onClick }
			className={ `lsaw-panel lsaw-stat lsaw-stat--${ tone }` }
		>
			<span className="min-w-0">
				<span className="mb-2 block text-12.5 font-medium text-ink">
					{ label }
				</span>
				<span className="block text-27 font-semibold leading-none tracking-tight tabular-nums text-ink">
					{ value }
				</span>
				<span className="mt-2 block text-11.5 text-muted">{ hint }</span>
			</span>
			{ visual }
		</Tag>
	);
};

const iconTile = ( Icon ) => (
	<span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-pill bg-surface text-ink">
		<Icon size={ 19 } aria-hidden="true" />
	</span>
);

const StatCards = ( {
	cards,
	previous,
	series,
	range,
	onShowStock,
	onShowLogs,
} ) => {
	const period = sprintf(
		/* translators: %d: number of days. */
		_n( 'last %d day', 'last %d days', range, 'wc-low-stock-alert' ),
		range
	);
	const alertSeries = series.map( ( d ) => d.low + d.out + d.back );
	const sentSeries = series.map( ( d ) => d.sent );

	return (
		<div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
			<StatCard
				tone="low"
				label={ __( 'Low stock', 'wc-low-stock-alert' ) }
				value={ cards.low_stock }
				hint={ __( 'at or below threshold', 'wc-low-stock-alert' ) }
				visual={ iconTile( LuPackageMinus ) }
				onClick={ () => onShowStock( 'low_stock' ) }
			/>
			<StatCard
				tone="out"
				label={ __( 'Out of stock', 'wc-low-stock-alert' ) }
				value={ cards.out_of_stock }
				hint={ __( 'need reorder now', 'wc-low-stock-alert' ) }
				visual={ iconTile( LuPackageX ) }
				onClick={ () => onShowStock( 'out_of_stock' ) }
			/>
			<StatCard
				tone="info"
				label={ __( 'Alerts triggered', 'wc-low-stock-alert' ) }
				value={ cards.alerts }
				hint={
					<>
						<Trend
							current={ cards.alerts }
							previous={ previous?.alerts }
						/>
						{ period }
					</>
				}
				visual={
					alertSeries.some( Boolean ) ? (
						<Sparkline
							values={ alertSeries }
							token="--lsaw-primary"
						/>
					) : (
						iconTile( LuBell )
					)
				}
				onClick={ onShowLogs }
			/>
			<StatCard
				tone="sent"
				label={ __( 'Notifications sent', 'wc-low-stock-alert' ) }
				value={ cards.sent }
				hint={
					<>
						<Trend
							current={ cards.sent }
							previous={ previous?.sent }
						/>
						{ cards.failed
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
							: period }
					</>
				}
				visual={
					sentSeries.some( Boolean ) ? (
						<Sparkline
							values={ sentSeries }
							token="--lsaw-series-ok"
						/>
					) : (
						iconTile( LuSend )
					)
				}
				onClick={ onShowLogs }
			/>
		</div>
	);
};

StatCards.displayName = 'StatCards';

export default StatCards;
