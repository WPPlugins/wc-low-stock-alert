import React, { useEffect, useRef, useState } from 'react';
import { __ } from '@wordpress/i18n';

const HEIGHT = 220;
const LEFT = 28;
const TOP = 8;
const BOTTOM = 22;

/**
 * Alerts over time, one line per type.
 *
 * Hand-drawn SVG: three lines do not justify shipping a chart library inside a
 * WordPress admin bundle. The width is measured rather than stretched with
 * preserveAspectRatio, which would distort the dots and the labels.
 */
const TrendChart = ( { series } ) => {
	const box = useRef( null );
	const [ width, setWidth ] = useState( 600 );
	const [ active, setActive ] = useState( null );

	useEffect( () => {
		const observer = new window.ResizeObserver( ( [ entry ] ) =>
			setWidth( Math.max( 240, entry.contentRect.width ) )
		);
		observer.observe( box.current );

		return () => observer.disconnect();
	}, [] );

	const lines = [
		[ 'low', __( 'Low stock', 'wc-low-stock-alert' ), '--lsaw-series-low' ],
		[
			'out',
			__( 'Out of stock', 'wc-low-stock-alert' ),
			'--lsaw-series-out',
		],
		[
			'back',
			__( 'Back in stock', 'wc-low-stock-alert' ),
			'--lsaw-series-back',
		],
	];

	// Alerts are whole numbers, so the axis steps in fours of a whole number.
	const peak = Math.max(
		...series.flatMap( ( d ) => [ d.low, d.out, d.back ] )
	);
	const step = Math.max( 1, Math.ceil( peak / 4 ) );
	const max = step * 4;

	const slot = ( width - LEFT ) / series.length;
	const x = ( i ) => LEFT + slot * i + slot / 2;
	const y = ( v ) => TOP + ( 1 - v / max ) * ( HEIGHT - TOP - BOTTOM );
	const shown = null === active ? null : series[ active ];

	return (
		<>
			<div ref={ box }>
				<svg
					width="100%"
					height={ HEIGHT }
					viewBox={ `0 0 ${ width } ${ HEIGHT }` }
					role="img"
					aria-label={ __(
						'Alerts by type over the selected range.',
						'wc-low-stock-alert'
					) }
					onMouseLeave={ () => setActive( null ) }
				>
					{ [ 0, 1, 2, 3, 4 ].map( ( n ) => (
						<g key={ n }>
							<line
								x1={ LEFT }
								x2={ width }
								y1={ y( n * step ) }
								y2={ y( n * step ) }
								stroke="var(--lsaw-rule)"
							/>
							<text
								x="0"
								y={ y( n * step ) + 4 }
								fontSize="10"
								fill="var(--lsaw-subtitle-color)"
							>
								{ n * step }
							</text>
						</g>
					) ) }

					{ null !== active && (
						<line
							x1={ x( active ) }
							x2={ x( active ) }
							y1={ TOP }
							y2={ HEIGHT - BOTTOM }
							stroke="var(--lsaw-border-strong)"
							strokeDasharray="3 3"
						/>
					) }

					{ lines.map( ( [ key, , token ] ) => (
						<g key={ key }>
							<polyline
								points={ series
									.map(
										( d, i ) => `${ x( i ) },${ y( d[ key ] ) }`
									)
									.join( ' ' ) }
								fill="none"
								stroke={ `var(${ token })` }
								strokeWidth="2"
								strokeLinejoin="round"
							/>
							{ series.map( ( d, i ) => (
								<circle
									key={ d.label }
									cx={ x( i ) }
									cy={ y( d[ key ] ) }
									r={ active === i ? 4 : 2.5 }
									fill={ `var(${ token })` }
								/>
							) ) }
						</g>
					) ) }

					{ series.map( ( d, i ) => (
						<g key={ d.label }>
							<text
								x={ x( i ) }
								y={ HEIGHT - 4 }
								textAnchor="middle"
								fontSize="11"
								fill="var(--lsaw-subtitle-color)"
							>
								{ d.label }
							</text>
							<rect
								x={ LEFT + slot * i }
								y="0"
								width={ slot }
								height={ HEIGHT }
								fill="transparent"
								onMouseEnter={ () => setActive( i ) }
								onClick={ () => setActive( i ) }
							/>
						</g>
					) ) }
				</svg>
			</div>

			{ /* Totals for the range, or the hovered bucket's own figures. */ }
			<div className="mt-3 flex flex-wrap items-center gap-x-[18px] gap-y-1 border-t border-line pt-3">
				{ lines.map( ( [ key, label, token ] ) => (
					<span
						key={ key }
						className="flex items-center gap-[7px] text-12 text-muted"
					>
						<span
							className="h-[9px] w-[9px] rounded-pill"
							style={ { background: `var(${ token })` } }
						/>
						{ label }
						<strong className="font-semibold tabular-nums text-ink">
							{ shown
								? shown[ key ]
								: series.reduce( ( sum, d ) => sum + d[ key ], 0 ) }
						</strong>
					</span>
				) ) }
				{ shown && (
					<span className="ml-auto text-12 font-medium text-ink">
						{ shown.label }
					</span>
				) }
			</div>
		</>
	);
};

TrendChart.displayName = 'TrendChart';

export default TrendChart;
