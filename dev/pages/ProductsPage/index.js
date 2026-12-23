import React, { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { __, _n, sprintf } from '@wordpress/i18n';
import { LuPackage } from 'react-icons/lu';
import {
	fetchProducts,
	bulkUpdateProducts,
	setProductFilter,
	setProductPage,
	setProductPerPage,
	toggleBulkMode,
	toggleSelected,
	selectAll,
} from '@Redux/Slices/productsSlice/productsSlice';
import Badge from '@Components/Badge';
import Button from '@Components/Button';
import DataTable from '@Components/DataTable';
import Pagination from '@Components/Pagination';
import EmptyState from '@Components/EmptyState';
import LockedPanel from '@Components/LockedPanel';
import Switch from '@Components/Switch';
import Toolbar, { ToolbarSearch, ToolbarSelect } from '@Components/Toolbar';
import { alertTypeLabel, proActive } from '@Utils/helper';

/**
 * Select-all checkbox with a real indeterminate state.
 *
 * `indeterminate` is a DOM property, not an attribute, so React cannot set it
 * through JSX — it has to be written on the node via a ref. Without this the
 * box reads "none selected" while half the page is selected.
 */
const SelectAllBox = ( { checked, indeterminate, onChange } ) => {
	const ref = useRef( null );

	useEffect( () => {
		if ( ref.current ) {
			ref.current.indeterminate = indeterminate;
		}
	}, [ indeterminate ] );

	return (
		<input
			ref={ ref }
			type="checkbox"
			checked={ checked }
			onChange={ ( e ) => onChange( e.target.checked ) }
			aria-label={ __(
				'Select all products on this page',
				'wc-low-stock-alert'
			) }
		/>
	);
};

const ProductsPage = () => {
	const dispatch = useDispatch();
	const {
		items,
		status,
		error,
		filters,
		page,
		perPage,
		totalPages,
		total,
		bulkMode,
		selected,
		saving,
	} = useSelector( ( state ) => state.products );

	const [ bulkThreshold, setBulkThreshold ] = useState( '' );
	const [ bulkWatching, setBulkWatching ] = useState( 'unchanged' );

	useEffect( () => {
		if ( proActive ) {
			dispatch( fetchProducts() );
		}
	}, [ dispatch, filters, page, perPage ] );

	if ( ! proActive ) {
		return (
			<LockedPanel
				title={ __( 'Per-product thresholds', 'wc-low-stock-alert' ) }
				description={ __(
					'On Free every product uses the global threshold. Pro lets you set a threshold per product, mute products you no longer restock, and bulk-edit thresholds from one table.',
					'wc-low-stock-alert'
				) }
				note={ __(
					'Thresholds are stored in WooCommerce’s own field, so they also show on the product edit screen.',
					'wc-low-stock-alert'
				) }
			>
				<div className="lsaw-table-wrap">
					<table className="lsaw-table">
						<thead>
							<tr>
								<th>
									{ __( 'Product', 'wc-low-stock-alert' ) }
								</th>
								<th>{ __( 'Stock', 'wc-low-stock-alert' ) }</th>
								<th>
									{ __( 'Threshold', 'wc-low-stock-alert' ) }
								</th>
								<th>{ __( 'State', 'wc-low-stock-alert' ) }</th>
							</tr>
						</thead>
						<tbody>
							<tr>
								<td>
									{ __( 'Running Shoes — Size 9', 'wc-low-stock-alert' ) }
								</td>
								<td>1</td>
								<td>
									<input
										className="lsaw-control w-24"
										value="2"
										readOnly
									/>
								</td>
								<td>
									<Badge variant="low_stock">
										{ alertTypeLabel( 'low_stock' ) }
									</Badge>
								</td>
							</tr>
							<tr>
								<td>
									{ __( 'Canvas Tote Bag', 'wc-low-stock-alert' ) }
								</td>
								<td>0</td>
								<td>
									<input
										className="lsaw-control w-32"
										placeholder={ __(
											'Rule default',
											'wc-low-stock-alert'
										) }
										readOnly
									/>
								</td>
								<td>
									<Badge variant="out_of_stock">
										{ alertTypeLabel( 'out_of_stock' ) }
									</Badge>
								</td>
							</tr>
						</tbody>
					</table>
				</div>
			</LockedPanel>
		);
	}

	const allSelected = items.length > 0 && selected.length === items.length;
	const someSelected = selected.length > 0 && selected.length < items.length;

	const columns = [
		...( bulkMode ? [ { key: 'select', label: '', width: '34px' } ] : [] ),
		{ key: 'product', label: __( 'Product', 'wc-low-stock-alert' ) },
		{ key: 'sku', label: __( 'SKU', 'wc-low-stock-alert' ) },
		{ key: 'stock', label: __( 'Stock', 'wc-low-stock-alert' ) },
		{ key: 'threshold', label: __( 'Threshold', 'wc-low-stock-alert' ) },
		{ key: 'rule', label: __( 'Matched rule', 'wc-low-stock-alert' ) },
		{ key: 'state', label: __( 'State', 'wc-low-stock-alert' ) },
		{ key: 'watching', label: __( 'Watching', 'wc-low-stock-alert' ) },
	];

	const applyBulk = () => {
		const payload = { ids: selected };

		// Only send the fields the user actually touched. Sending `threshold`
		// unconditionally would clear every override in the selection the moment
		// somebody used the bar to mute products.
		if ( '' !== bulkThreshold ) {
			payload.threshold = bulkThreshold;
		}

		if ( 'unchanged' !== bulkWatching ) {
			payload.watching = bulkWatching;
		}

		dispatch( bulkUpdateProducts( payload ) ).then( () => {
			setBulkThreshold( '' );
			setBulkWatching( 'unchanged' );
			dispatch( fetchProducts() );
		} );
	};

	return (
		<div className="lsaw-panel">
			<Toolbar className="mb-4">
				<ToolbarSearch
					id="lsaw-products-search"
					value={ filters.q }
					onChange={ ( q ) => dispatch( setProductFilter( { q } ) ) }
					placeholder={ __(
						'Search product or SKU…',
						'wc-low-stock-alert'
					) }
				/>
				<ToolbarSelect
					id="lsaw-products-state"
					label={ __( 'Stock state', 'wc-low-stock-alert' ) }
					value={ filters.state }
					onChange={ ( state ) =>
						dispatch( setProductFilter( { state } ) )
					}
					options={ [
						{
							value: '',
							label: __(
								'All stock states',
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
							value: 'on_backorder',
							label: alertTypeLabel( 'on_backorder' ),
						},
						{
							value: 'in_stock',
							label: alertTypeLabel( 'in_stock' ),
						},
					] }
				/>
				<Button
					className={
						bulkMode ? 'lsaw-btn--tint' : 'lsaw-btn--ghost'
					}
					label={
						bulkMode
							? __( 'Done', 'wc-low-stock-alert' )
							: __( 'Bulk edit thresholds', 'wc-low-stock-alert' )
					}
					onClick={ () => dispatch( toggleBulkMode() ) }
				/>
			</Toolbar>

			{ bulkMode && (
				<div className="mb-3.5 flex flex-wrap items-center gap-3 rounded-control border border-tint-border bg-tint px-3.5 py-3">
					<span className="whitespace-nowrap text-12.5 font-semibold text-tint-ink">
						{ sprintf(
							/* translators: %d: number of selected products. */
							_n(
								'%d product selected',
								'%d products selected',
								selected.length,
								'wc-low-stock-alert'
							),
							selected.length
						) }
					</span>

					<span className="flex items-center gap-2">
						<label
							htmlFor="lsaw-bulk-threshold"
							className="text-12.5 text-tint-ink"
						>
							{ __( 'Set threshold', 'wc-low-stock-alert' ) }
						</label>
						<input
							id="lsaw-bulk-threshold"
							type="number"
							min="0"
							value={ bulkThreshold }
							placeholder={ __( 'e.g. 8', 'wc-low-stock-alert' ) }
							onChange={ ( e ) =>
								setBulkThreshold( e.target.value )
							}
							className="lsaw-control w-[88px]"
						/>
					</span>

					<span className="flex items-center gap-2">
						<label
							htmlFor="lsaw-bulk-watching"
							className="text-12.5 text-tint-ink"
						>
							{ __( 'Watching', 'wc-low-stock-alert' ) }
						</label>
						<select
							id="lsaw-bulk-watching"
							value={ bulkWatching }
							onChange={ ( e ) =>
								setBulkWatching( e.target.value )
							}
							className="lsaw-control"
						>
							{ /* "Leave unchanged" is the default on purpose: any other
							    default would silently un-mute every product in the
							    selection the first time somebody set a threshold. */ }
							<option value="unchanged">
								{ __(
									'Leave unchanged',
									'wc-low-stock-alert'
								) }
							</option>
							<option value="watch">
								{ __( 'Watch', 'wc-low-stock-alert' ) }
							</option>
							<option value="mute">
								{ __( 'Mute', 'wc-low-stock-alert' ) }
							</option>
						</select>
					</span>

					<span className="ml-auto flex items-center gap-2">
						<Button
							className="lsaw-btn--ghost"
							label={ __( 'Cancel', 'wc-low-stock-alert' ) }
							onClick={ () => dispatch( toggleBulkMode() ) }
						/>
						<Button
							className="lsaw-btn--primary"
							label={ sprintf(
								/* translators: %d: number of selected products. */
								__( 'Apply to %d', 'wc-low-stock-alert' ),
								selected.length
							) }
							loadingLabel={ __(
								'Applying…',
								'wc-low-stock-alert'
							) }
							isLoading={ saving }
							isDisabled={ 0 === selected.length }
							onClick={ applyBulk }
						/>
					</span>
				</div>
			) }

			<p className="mb-3.5 mt-0 text-12 text-muted">
				{ __(
					'A blank threshold inherits the rule that matches the product. Values here override it for that product only, and are stored in WooCommerce’s own low-stock field — so they also appear on the product edit screen.',
					'wc-low-stock-alert'
				) }
			</p>

			<DataTable
				columns={ columns }
				rows={ items }
				status={ status }
				error={ error }
				onRetry={ () => dispatch( fetchProducts() ) }
				empty={
					<EmptyState
						icon={ <LuPackage size={ 18 } /> }
						title={ __(
							'No products match',
							'wc-low-stock-alert'
						) }
						description={ __(
							'Only products that manage stock appear here. Try clearing the filters.',
							'wc-low-stock-alert'
						) }
					/>
				}
				renderRow={ ( product ) => (
					<tr
						key={ product.id }
						className={
							selected.includes( product.id ) ? 'is-selected' : ''
						}
					>
						{ bulkMode && (
							<td>
								<input
									type="checkbox"
									checked={ selected.includes( product.id ) }
									onChange={ () =>
										dispatch( toggleSelected( product.id ) )
									}
									aria-label={ sprintf(
										/* translators: %s: product name. */
										__( 'Select %s', 'wc-low-stock-alert' ),
										product.name
									) }
								/>
							</td>
						) }
						<td className="font-medium">{ product.name }</td>
						<td className="lsaw-mono whitespace-nowrap text-muted">
							{ product.sku || '—' }
						</td>
						<td>
							{ null === product.stock ? '—' : product.stock }
						</td>
						<td>
							{ /* Blank stays blank: substituting the inherited number
							    would make "set to 5" indistinguishable from
							    "inheriting 5". */ }
							<input
								type="number"
								min="0"
								defaultValue={ product.override }
								placeholder={ __(
									'Rule default',
									'wc-low-stock-alert'
								) }
								aria-label={ sprintf(
									/* translators: %s: product name. */
									__(
										'Threshold for %s',
										'wc-low-stock-alert'
									),
									product.name
								) }
								onBlur={ ( e ) => {
									if ( e.target.value !== product.override ) {
										dispatch(
											bulkUpdateProducts( {
												ids: [ product.id ],
												threshold: e.target.value,
											} )
										).then( () =>
											dispatch( fetchProducts() )
										);
									}
								} }
								className="lsaw-control w-[124px]"
							/>
						</td>
						<td className="text-12 text-muted">
							{ product.rule_name }
						</td>
						<td>
							<Badge variant={ product.state }>
								{ alertTypeLabel( product.state ) }
							</Badge>
						</td>
						<td>
							<Switch
								checked={ product.watching }
								label={ sprintf(
									/* translators: %s: product name. */
									__( 'Watch %s', 'wc-low-stock-alert' ),
									product.name
								) }
								onChange={ ( watching ) =>
									dispatch(
										bulkUpdateProducts( {
											ids: [ product.id ],
											watching: watching
												? 'watch'
												: 'mute',
										} )
									).then( () => dispatch( fetchProducts() ) )
								}
							/>
						</td>
					</tr>
				) }
			/>

			{ bulkMode && items.length > 0 && (
				<div className="mt-3 flex items-center gap-2">
					<SelectAllBox
						checked={ allSelected }
						indeterminate={ someSelected }
						onChange={ ( checked ) =>
							dispatch( selectAll( checked ) )
						}
					/>
					<span className="text-12 text-muted">
						{ __(
							'Select all on this page',
							'wc-low-stock-alert'
						) }
					</span>
				</div>
			) }

			<Pagination
				page={ page }
				totalPages={ totalPages }
				total={ total }
				perPage={ perPage }
				onPage={ ( next ) => dispatch( setProductPage( next ) ) }
				onPerPage={ ( next ) => dispatch( setProductPerPage( next ) ) }
			/>
		</div>
	);
};

ProductsPage.displayName = 'ProductsPage';

export default ProductsPage;
