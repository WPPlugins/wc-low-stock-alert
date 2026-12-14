import React from 'react';
import { __, _x, sprintf } from '@wordpress/i18n';
import { LuChevronLeft, LuChevronRight } from 'react-icons/lu';
import Button from '@Components/Button';

export const PAGE_SIZES = [ 10, 20, 50 ];

/**
 * The page numbers to show: first, last, and the current page with its
 * neighbours. A zero marks a gap.
 */
const pageList = ( page, totalPages ) => {
	const wanted = [ 1, page - 1, page, page + 1, totalPages ].filter(
		( n ) => n >= 1 && n <= totalPages
	);
	const sorted = [ ...new Set( wanted ) ].sort( ( a, b ) => a - b );

	return sorted.reduce( ( list, n, i ) => {
		if ( i && n - sorted[ i - 1 ] > 1 ) {
			list.push( 0 );
		}

		list.push( n );

		return list;
	}, [] );
};

/**
 * Table footer: row range, page size and page numbers.
 */
const Pagination = ( {
	page,
	totalPages,
	total,
	perPage,
	onPage,
	onPerPage,
} ) => {
	if ( ! total ) {
		return null;
	}

	const pages = Math.max( 1, totalPages );

	return (
		<div className="mt-4 flex flex-wrap items-center justify-between gap-3">
			<span className="text-12 text-muted">
				{ sprintf(
					/* translators: 1: first row, 2: last row, 3: total rows. */
					__( 'Showing %1$d–%2$d of %3$d', 'wc-low-stock-alert' ),
					Math.min( total, ( page - 1 ) * perPage + 1 ),
					Math.min( total, page * perPage ),
					total
				) }
			</span>

			<div className="flex flex-wrap items-center gap-3">
				<label
					htmlFor="lsaw-per-page"
					className="flex items-center gap-2 text-12 text-muted"
				>
					{ _x( 'Per page', 'table footer', 'wc-low-stock-alert' ) }
					<select
						id="lsaw-per-page"
						className="lsaw-control"
						value={ perPage }
						onChange={ ( e ) =>
							onPerPage( Number( e.target.value ) )
						}
					>
						{ PAGE_SIZES.map( ( size ) => (
							<option key={ size } value={ size }>
								{ size }
							</option>
						) ) }
					</select>
				</label>

				<nav
					className="flex items-center gap-1.5"
					aria-label={ __( 'Pagination', 'wc-low-stock-alert' ) }
				>
					<Button
						className="lsaw-btn--ghost lsaw-btn--icon"
						ariaLabel={ __(
							'Previous page',
							'wc-low-stock-alert'
						) }
						icon={ <LuChevronLeft size={ 15 } /> }
						isDisabled={ page <= 1 }
						onClick={ () => onPage( page - 1 ) }
					/>
					{ pageList( page, pages ).map( ( n, i ) =>
						n ? (
							<Button
								key={ n }
								className={ `${
									n === page
										? 'lsaw-btn--primary'
										: 'lsaw-btn--ghost'
								} lsaw-btn--icon` }
								ariaLabel={ sprintf(
									/* translators: %d: page number. */
									__( 'Page %d', 'wc-low-stock-alert' ),
									n
								) }
								label={ String( n ) }
								aria-current={ n === page ? 'page' : undefined }
								onClick={ () => n !== page && onPage( n ) }
							/>
						) : (
							// eslint-disable-next-line react/no-array-index-key
							<span
								key={ `gap-${ i }` }
								className="px-1 text-12 text-muted"
							>
								…
							</span>
						)
					) }
					<Button
						className="lsaw-btn--ghost lsaw-btn--icon"
						ariaLabel={ __( 'Next page', 'wc-low-stock-alert' ) }
						icon={ <LuChevronRight size={ 15 } /> }
						isDisabled={ page >= pages }
						onClick={ () => onPage( page + 1 ) }
					/>
				</nav>
			</div>
		</div>
	);
};

Pagination.displayName = 'Pagination';

export default Pagination;
