import React from 'react';
import { __ } from '@wordpress/i18n';
import { twMerge } from 'tailwind-merge';
import Button from '@Components/Button';
import EmptyState from '@Components/EmptyState';

/**
 * The table every screen uses.
 *
 * Five screens have tables. Written per-screen that is five subtly different
 * implementations of horizontal scrolling, minimum width and three
 * non-populated states — and five bugs. This owns all of it:
 *
 *   - wrapper scrolls, table keeps an 880px floor (squeezing columns shatters
 *     cell content and clips the Actions column off the right edge)
 *   - loading renders shimmer ROWS, so the layout does not jump when data lands
 *   - error explains and offers a retry, rather than showing an empty table
 *   - empty gets a real EmptyState with a CTA
 *
 * `status` comes straight off the slice: idle | loading | succeeded | failed.
 */
const DataTable = ( {
	columns,
	rows,
	renderRow,
	status = 'succeeded',
	error = '',
	onRetry = null,
	empty = null,
	rowKey = ( row, index ) => row?.id ?? index,
	skeletonRows = 5,
	minWidth = 880,
	className = '',
} ) => {
	if ( 'loading' === status ) {
		return (
			<div
				className="flex flex-col gap-2.5"
				aria-busy="true"
				aria-live="polite"
			>
				{ Array.from( { length: skeletonRows } ).map( ( _, index ) => (
					// eslint-disable-next-line react/no-array-index-key
					<div key={ index } className="lsaw-skeleton" />
				) ) }
			</div>
		);
	}

	if ( 'failed' === status ) {
		return (
			<div className="lsaw-notice lsaw-notice--danger" role="alert">
				<span className="mb-1 block text-13 font-semibold text-danger-ink">
					{ __( 'Couldn’t load this list', 'wc-low-stock-alert' ) }
				</span>
				<span className="mb-3 block text-12.5 leading-relaxed">
					{ error ||
						__(
							'The request failed. Your alerts are still being recorded.',
							'wc-low-stock-alert'
						) }
				</span>
				{ onRetry && (
					<Button
						className="lsaw-btn--danger-outline"
						label={ __( 'Try again', 'wc-low-stock-alert' ) }
						onClick={ onRetry }
					/>
				) }
			</div>
		);
	}

	if ( ! rows || 0 === rows.length ) {
		return (
			empty || (
				<EmptyState
					title={ __( 'Nothing to show yet', 'wc-low-stock-alert' ) }
				/>
			)
		);
	}

	return (
		<div className={ twMerge( 'lsaw-table-wrap', className ) }>
			<table
				className="lsaw-table"
				style={ { minWidth: `${ minWidth }px` } }
			>
				<thead>
					<tr>
						{ columns.map( ( column ) => (
							<th
								key={ column.key }
								scope="col"
								style={
									column.width
										? { width: column.width }
										: undefined
								}
								className={
									column.align === 'right'
										? 'text-right'
										: undefined
								}
							>
								{ column.label }
							</th>
						) ) }
					</tr>
				</thead>
				<tbody>
					{ rows.map( ( row, index ) =>
						renderRow( row, index, rowKey( row, index ) )
					) }
				</tbody>
			</table>
		</div>
	);
};

DataTable.displayName = 'DataTable';

export default DataTable;
