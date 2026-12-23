import React, { useState } from 'react';
import { __ } from '@wordpress/i18n';
import { stockStateLabel } from '@Utils/helper';

const SIZE = 260;
const C = SIZE / 2;
const R = 96;
const WIDTH = 34;
const WIDTH_ACTIVE = 42;
/* How far the hovered slice slides out. Half the extra width, so its inner edge
 * stays put and the pointer never falls off it. */
const LIFT = ( WIDTH_ACTIVE - WIDTH ) / 2;
const LENGTH = 2 * Math.PI * R;
/* The tooltip hangs off the hovered slice's outer edge. */
const TIP_R = R + WIDTH / 2 + 8;

const SEGMENTS = [
	[ 'in_stock', '--lsaw-series-ok' ],
	[ 'low_stock', '--lsaw-series-low' ],
	[ 'out_of_stock', '--lsaw-series-out' ],
	[ 'on_backorder', '--lsaw-series-backorder' ],
];

const StatusDonut = ( { stock } ) => {
	const [ active, setActive ] = useState( null );
	let offset = 0;

	const slices = SEGMENTS.map( ( [ key, token ] ) => {
		const count = stock[ key ];
		const share = stock.total ? count / stock.total : 0;
		const start = offset;
		offset += share;
		// Middle of the slice, measured clockwise from twelve o'clock.
		const angle = ( start + share / 2 ) * 2 * Math.PI - Math.PI / 2;

		return {
			key,
			token,
			count,
			share,
			start,
			percent: Math.round( share * 100 ),
			x: Math.cos( angle ),
			y: Math.sin( angle ),
		};
	} );

	const shown = slices.find( ( s ) => s.key === active && s.share );
	const clear = () => setActive( null );

	return (
		<div className="flex flex-1 flex-wrap items-center justify-center gap-6">
			<div
				className="relative w-full max-w-[200px]"
				onMouseLeave={ clear }
			>
				<svg
					viewBox={ `0 0 ${ SIZE } ${ SIZE }` }
					className="block h-auto w-full overflow-visible"
					role="img"
				>
					<title>
						{ __( 'Stock status overview', 'wc-low-stock-alert' ) }
					</title>
					<circle
						cx={ C }
						cy={ C }
						r={ R }
						fill="none"
						stroke="var(--lsaw-rule)"
						strokeWidth={ WIDTH }
					/>
					{ slices.map( ( s ) => {
						if ( ! s.share ) {
							return null;
						}

						const on = active === s.key;

						return (
							<g
								key={ s.key }
								className="cursor-pointer transition-all duration-200"
								style={ {
									transform: on
										? `translate(${ s.x * LIFT }px, ${
												s.y * LIFT
										  }px)`
										: 'translate(0, 0)',
									opacity: shown && ! on ? 0.45 : 1,
								} }
								onMouseEnter={ () => setActive( s.key ) }
								onClick={ () => setActive( s.key ) }
							>
								<circle
									cx={ C }
									cy={ C }
									r={ R }
									fill="none"
									stroke={ `var(${ s.token })` }
									strokeDasharray={ `${ s.share * LENGTH } ${
										LENGTH - s.share * LENGTH
									}` }
									strokeDashoffset={ -s.start * LENGTH }
									transform={ `rotate(-90 ${ C } ${ C })` }
									className="transition-all duration-200"
									style={ {
										strokeWidth: on ? WIDTH_ACTIVE : WIDTH,
									} }
								/>
							</g>
						);
					} ) }
					<text
						x={ C }
						y={ C + 4 }
						textAnchor="middle"
						fontSize="44"
						fontWeight="600"
						fill="var(--lsaw-text-color)"
					>
						{ stock.total }
					</text>
					<text
						x={ C }
						y={ C + 28 }
						textAnchor="middle"
						fontSize="14"
						fill="var(--lsaw-subtitle-color)"
					>
						{ __( 'tracked items', 'wc-low-stock-alert' ) }
					</text>
				</svg>

				{ shown && (
					<div
						role="tooltip"
						className="pointer-events-none absolute z-10 whitespace-nowrap rounded-float border border-solid border-line bg-surface px-3.5 py-2.5 shadow-float"
						style={ {
							left: `${
								( ( C + shown.x * TIP_R ) / SIZE ) * 100
							}%`,
							top: `${
								( ( C + shown.y * TIP_R ) / SIZE ) * 100
							}%`,
							// Grows away from the ring, whichever side the slice is on.
							transform: `translate(${ ( shown.x - 1 ) * 50 }%, ${
								( shown.y - 1 ) * 50
							}%)`,
						} }
					>
						<span className="flex items-center gap-2 text-12 font-medium text-muted">
							<span
								className="h-[9px] w-[9px] rounded-pill"
								style={ {
									background: `var(${ shown.token })`,
								} }
							/>
							{ stockStateLabel( shown.key ) }
						</span>
						<span className="mt-1 flex items-baseline gap-2">
							<strong className="text-19 font-semibold tabular-nums text-ink">
								{ shown.count }
							</strong>
							<span className="text-12 tabular-nums text-muted">
								{ shown.percent }%
							</span>
						</span>
					</div>
				) }
			</div>

			<ul className="m-0 min-w-[180px] flex-1 list-none p-0">
				{ slices.map( ( s ) => (
					<li
						key={ s.key }
						className={ `m-0 flex items-center gap-2 rounded-control px-2 py-1.5 text-12.5 text-muted ${
							active === s.key ? 'bg-surface-2' : ''
						}` }
						onMouseEnter={ () => setActive( s.key ) }
						onMouseLeave={ clear }
					>
						<span
							className="h-[10px] w-[10px] rounded-pill"
							style={ { background: `var(${ s.token })` } }
						/>
						{ stockStateLabel( s.key ) }
						<span className="ml-auto whitespace-nowrap tabular-nums">
							<strong className="font-semibold text-ink">
								{ s.count }
							</strong>{ ' ' }
							({ s.percent }%)
						</span>
					</li>
				) ) }
			</ul>
		</div>
	);
};

StatusDonut.displayName = 'StatusDonut';

export default StatusDonut;
