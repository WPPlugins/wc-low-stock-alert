import React, { useEffect, useState } from 'react';
import { __ } from '@wordpress/i18n';
import { LuPackageSearch } from 'react-icons/lu';
import Badge from '@Components/Badge';
import DataTable from '@Components/DataTable';
import EmptyState from '@Components/EmptyState';
import Pagination, { PAGE_SIZES } from '@Components/Pagination';
import Toolbar, { ToolbarSearch } from '@Components/Toolbar';
import {
	API,
	readPagination,
	resolveError,
	route,
	stockStateLabel,
} from '@Utils/helper';

const TABS = [
	[ '', 'total' ],
	[ 'low_stock', 'low_stock' ],
	[ 'out_of_stock', 'out_of_stock' ],
	[ 'on_backorder', 'on_backorder' ],
	[ 'in_stock', 'in_stock' ],
];

/**
 * Stock-managed products, read-only. Search, tabs and paging all happen on the
 * server. The open tab is owned by the page, so the stat cards can set it.
 */
const InventoryTable = ( { tab, onTab, counts } ) => {
	const [ search, setSearch ] = useState( '' );
	const [ query, setQuery ] = useState( { q: '', page: 1 } );
	const [ perPage, setPerPage ] = useState( PAGE_SIZES[ 0 ] );
	const [ attempt, setAttempt ] = useState( 0 );
	const [ data, setData ] = useState( {
		items: [],
		total: 0,
		totalPages: 1,
		status: 'loading',
		error: '',
	} );

	// Wait for a pause in typing before asking the server.
	useEffect( () => {
		const timer = setTimeout(
			() =>
				setQuery( ( prev ) =>
					prev.q === search ? prev : { q: search, page: 1 }
				),
			300
		);

		return () => clearTimeout( timer );
	}, [ search ] );

	useEffect( () => {
		// A slow earlier response must not overwrite a newer one.
		let stale = false;

		setData( ( prev ) => ( { ...prev, status: 'loading' } ) );

		API.get( route( '/stats/inventory' ), {
			params: {
				status: tab,
				q: query.q,
				page: query.page,
				per_page: perPage,
			},
		} )
			.then( ( response ) => {
				if ( ! stale ) {
					setData( {
						items: response.data.items,
						...readPagination( response ),
						status: 'succeeded',
						error: '',
					} );
				}
			} )
			.catch( ( e ) => {
				if ( ! stale ) {
					setData( ( prev ) => ( {
						...prev,
						status: 'failed',
						error: resolveError( e ),
					} ) );
				}
			} );

		return () => {
			stale = true;
		};
	}, [ tab, query, perPage, attempt ] );

	const goToPage = ( page ) => setQuery( ( prev ) => ( { ...prev, page } ) );

	const columns = [
		{ key: 'product', label: __( 'Product', 'wc-low-stock-alert' ) },
		{ key: 'sku', label: __( 'SKU', 'wc-low-stock-alert' ) },
		{ key: 'category', label: __( 'Category', 'wc-low-stock-alert' ) },
		{ key: 'stock', label: __( 'Stock', 'wc-low-stock-alert' ) },
		{ key: 'threshold', label: __( 'Threshold', 'wc-low-stock-alert' ) },
		{ key: 'status', label: __( 'Status', 'wc-low-stock-alert' ) },
	];

	return (
		<>
			<div
				className="mb-4 flex gap-5 overflow-x-auto border-b border-line"
				role="group"
				aria-label={ __( 'Stock status', 'wc-low-stock-alert' ) }
			>
				{ TABS.map( ( [ value, countKey ] ) => (
					<button
						key={ countKey }
						type="button"
						aria-pressed={ tab === value }
						onClick={ () => {
							onTab( value );
							goToPage( 1 );
						} }
						className={ `-mb-px shrink-0 cursor-pointer border-0 border-b-2 bg-transparent px-0 pb-2.5 text-12.5 ${
							tab === value
								? 'border-primary font-semibold text-ink'
								: 'border-transparent font-medium text-muted'
						}` }
					>
						{ value
							? stockStateLabel( value )
							: __( 'All', 'wc-low-stock-alert' ) }{ ' ' }
						<span className="tabular-nums">
							{ counts[ countKey ] }
						</span>
					</button>
				) ) }
			</div>

			<Toolbar className="mb-4">
				<ToolbarSearch
					id="lsaw-inventory-search"
					value={ search }
					onChange={ setSearch }
					placeholder={ __(
						'Search product or SKU…',
						'wc-low-stock-alert'
					) }
				/>
			</Toolbar>

			<DataTable
				columns={ columns }
				rows={ data.items }
				status={ data.status }
				error={ data.error }
				minWidth={ 720 }
				onRetry={ () => setAttempt( ( n ) => n + 1 ) }
				empty={
					<EmptyState
						icon={ <LuPackageSearch size={ 18 } /> }
						title={
							query.q || tab
								? __( 'No matching products', 'wc-low-stock-alert' )
								: __( 'No tracked products', 'wc-low-stock-alert' )
						}
						description={
							query.q || tab
								? __(
										'Try another search or show every product.',
										'wc-low-stock-alert'
								  )
								: __(
										'Turn on “Track stock quantity” for a product and it appears here.',
										'wc-low-stock-alert'
								  )
						}
						action={
							query.q || tab
								? {
										label: __(
											'Show everything',
											'wc-low-stock-alert'
										),
										onClick: () => {
											setSearch( '' );
											setQuery( { q: '', page: 1 } );
											onTab( '' );
										},
								  }
								: null
						}
					/>
				}
				renderRow={ ( row ) => (
					<tr key={ row.id }>
						<td>
							<span className="flex items-center gap-2.5">
								<img
									src={ row.image }
									alt=""
									className="h-8 w-8 shrink-0 rounded-control border border-line object-cover"
								/>
								<a
									href={ row.edit_url }
									className="font-medium text-ink no-underline hover:underline"
								>
									{ row.name }
								</a>
							</span>
						</td>
						<td className="lsaw-mono whitespace-nowrap text-muted">
							{ row.sku || '—' }
						</td>
						<td className="text-muted">{ row.category || '—' }</td>
						<td className="font-semibold tabular-nums">
							{ row.stock }
						</td>
						<td className="tabular-nums text-muted">
							{ row.threshold }
						</td>
						<td>
							<Badge variant={ row.state }>
								{ stockStateLabel( row.state ) }
							</Badge>
						</td>
					</tr>
				) }
			/>

			<Pagination
				page={ query.page }
				totalPages={ data.totalPages }
				total={ data.total }
				perPage={ perPage }
				onPage={ goToPage }
				onPerPage={ ( size ) => {
					setPerPage( size );
					goToPage( 1 );
				} }
			/>
		</>
	);
};

InventoryTable.displayName = 'InventoryTable';

export default InventoryTable;
