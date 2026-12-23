import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { __ } from '@wordpress/i18n';
import { LuDownload, LuFileText } from 'react-icons/lu';
import {
	fetchLogs,
	setLogFilter,
	clearLogFilters,
	setLogPage,
	setLogPerPage,
	retryLog,
	exportLogs,
} from '@Redux/Slices/logsSlice/logsSlice';
import Badge from '@Components/Badge';
import Button from '@Components/Button';
import DataTable from '@Components/DataTable';
import Pagination from '@Components/Pagination';
import Drawer from '@Components/Drawer';
import EmptyState from '@Components/EmptyState';
import LockedPanel from '@Components/LockedPanel';
import Toolbar, { ToolbarSearch, ToolbarSelect } from '@Components/Toolbar';
import LogDetail from './LogDetail';
import {
	alertTypeLabel,
	bootstrapChannels,
	channelLabel,
	formatDateTime,
	proActive,
	statusLabel,
	triggerLabel,
} from '@Utils/helper';

/**
 * Notification logs.
 *
 * Every filter is a slice dispatch that refetches from the server. The 2.x
 * version pulled 200 rows and filtered them in the browser — that has been
 * removed entirely, and nothing here narrows an array client-side.
 */
const LogsPage = () => {
	const dispatch = useDispatch();
	const {
		items,
		status,
		error,
		page,
		perPage,
		totalPages,
		total,
		filters,
		exporting,
		retrying,
	} = useSelector( ( state ) => state.logs );
	const [ detail, setDetail ] = useState( null );
	const hasFilters = Object.values( filters ).some(
		( value ) => '' !== value && null !== value && undefined !== value
	);

	useEffect( () => {
		if ( proActive ) {
			dispatch( fetchLogs() );
		}
	}, [ dispatch, filters, page, perPage ] );

	if ( ! proActive ) {
		return (
			<LockedPanel
				title={ __( 'Notification Logs', 'wc-low-stock-alert' ) }
				description={ __(
					'Pro records every notification it attempts — product, rule, channel, recipient and delivery status — so you can prove an alert went out, see the provider’s error when one fails, and retry it.',
					'wc-low-stock-alert'
				) }
				note={ __(
					'Includes CSV export of any filtered view.',
					'wc-low-stock-alert'
				) }
			>
				<div className="lsaw-table-wrap">
					<table className="lsaw-table">
						<thead>
							<tr>
								<th>{ __( 'Date', 'wc-low-stock-alert' ) }</th>
								<th>
									{ __( 'Product', 'wc-low-stock-alert' ) }
								</th>
								<th>{ __( 'Rule', 'wc-low-stock-alert' ) }</th>
								<th>
									{ __( 'Channel', 'wc-low-stock-alert' ) }
								</th>
								<th>
									{ __( 'Status', 'wc-low-stock-alert' ) }
								</th>
							</tr>
						</thead>
						<tbody>
							<tr>
								<td>
									{ __( 'Aug 18, 09:14', 'wc-low-stock-alert' ) }
								</td>
								<td>
									{ __( 'Running Shoes — Size 9', 'wc-low-stock-alert' ) }
								</td>
								<td>
									{ __( 'Footwear — critical stock', 'wc-low-stock-alert' ) }
								</td>
								<td>
									{ __( 'Email', 'wc-low-stock-alert' ) }
								</td>
								<td>
									<Badge variant="sent">
										{ statusLabel( 'sent' ) }
									</Badge>
								</td>
							</tr>
							<tr>
								<td>
									{ __( 'Aug 18, 06:02', 'wc-low-stock-alert' ) }
								</td>
								<td>
									{ __( 'Canvas Tote Bag', 'wc-low-stock-alert' ) }
								</td>
								<td>
									{ __( 'Global fallback', 'wc-low-stock-alert' ) }
								</td>
								<td>
									{ __( 'Email', 'wc-low-stock-alert' ) }
								</td>
								<td>
									<Badge variant="failed">
										{ statusLabel( 'failed' ) }
									</Badge>
								</td>
							</tr>
						</tbody>
					</table>
				</div>
			</LockedPanel>
		);
	}

	const columns = [
		{ key: 'date', label: __( 'Date', 'wc-low-stock-alert' ) },
		{ key: 'product', label: __( 'Product', 'wc-low-stock-alert' ) },
		{ key: 'rule', label: __( 'Rule', 'wc-low-stock-alert' ) },
		{ key: 'channel', label: __( 'Channel', 'wc-low-stock-alert' ) },
		{ key: 'recipient', label: __( 'Recipient', 'wc-low-stock-alert' ) },
		{ key: 'trigger', label: __( 'Trigger', 'wc-low-stock-alert' ) },
		{ key: 'status', label: __( 'Status', 'wc-low-stock-alert' ) },
		{
			key: 'actions',
			label: __( 'Actions', 'wc-low-stock-alert' ),
			align: 'right',
		},
	];

	return (
		<div className="lsaw-panel">
			<Toolbar className="mb-4">
				<ToolbarSearch
					id="lsaw-logs-search"
					value={ filters.q }
					onChange={ ( q ) => dispatch( setLogFilter( { q } ) ) }
					placeholder={ __(
						'Search product, rule or recipient…',
						'wc-low-stock-alert'
					) }
				/>
				<ToolbarSelect
					id="lsaw-logs-status"
					label={ __( 'Status', 'wc-low-stock-alert' ) }
					value={ filters.status }
					onChange={ ( value ) =>
						dispatch( setLogFilter( { status: value } ) )
					}
					options={ [
						{
							value: '',
							label: __( 'All statuses', 'wc-low-stock-alert' ),
						},
						{ value: 'sent', label: statusLabel( 'sent' ) },
						{ value: 'failed', label: statusLabel( 'failed' ) },
						{ value: 'pending', label: statusLabel( 'pending' ) },
					] }
				/>
				<ToolbarSelect
					id="lsaw-logs-channel"
					label={ __( 'Channel', 'wc-low-stock-alert' ) }
					value={ filters.channel }
					onChange={ ( channel ) =>
						dispatch( setLogFilter( { channel } ) )
					}
					options={ [
						{
							value: '',
							label: __( 'All channels', 'wc-low-stock-alert' ),
						},
						...( bootstrapChannels || [] ).map( ( c ) => ( {
							value: c.id,
							label: c.label,
						} ) ),
					] }
				/>
				<ToolbarSelect
					id="lsaw-logs-type"
					label={ __( 'Alert type', 'wc-low-stock-alert' ) }
					value={ filters.alert_type }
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
							label: alertTypeLabel( 'back_in_stock' ),
						},
						{
							value: 'on_backorder',
							label: alertTypeLabel( 'on_backorder' ),
						},
					] }
				/>
				<label htmlFor="lsaw-logs-from" className="sr-only">
					{ __( 'From date', 'wc-low-stock-alert' ) }
				</label>
				<input
					id="lsaw-logs-from"
					type="date"
					value={ filters.from ? filters.from.slice( 0, 10 ) : '' }
					onChange={ ( e ) =>
						dispatch( setLogFilter( { from: e.target.value } ) )
					}
					className="lsaw-control"
				/>
				<label htmlFor="lsaw-logs-to" className="sr-only">
					{ __( 'To date', 'wc-low-stock-alert' ) }
				</label>
				<input
					id="lsaw-logs-to"
					type="date"
					value={ filters.to ? filters.to.slice( 0, 10 ) : '' }
					onChange={ ( e ) =>
						dispatch( setLogFilter( { to: e.target.value } ) )
					}
					className="lsaw-control"
				/>

				<Button
					className="lsaw-btn--ghost"
					icon={ <LuDownload size={ 14 } /> }
					label={ __( 'Export CSV', 'wc-low-stock-alert' ) }
					loadingLabel={ __( 'Exporting…', 'wc-low-stock-alert' ) }
					isLoading={ exporting }
					onClick={ () => dispatch( exportLogs() ) }
				/>
			</Toolbar>

			<DataTable
				columns={ columns }
				rows={ items }
				status={ status }
				error={ error }
				onRetry={ () => dispatch( fetchLogs() ) }
				empty={
					<EmptyState
						icon={ <LuFileText size={ 22 } /> }
						title={ __(
							'No notifications match',
							'wc-low-stock-alert'
						) }
						description={ __(
							'Try a wider date range, or clear the filters to see everything that has been sent.',
							'wc-low-stock-alert'
						) }
						/* An empty state with no way out of it is a dead end: the
						   filters that emptied the list are the only thing the
						   user can act on, so resetting them is the action. */
						action={
							hasFilters
								? {
										label: __(
											'Clear filters',
											'wc-low-stock-alert'
										),
										onClick: () =>
											dispatch( clearLogFilters() ),
								  }
								: null
						}
					/>
				}
				renderRow={ ( row ) => (
					<tr key={ row.id } className="is-clickable">
						<td
							className="whitespace-nowrap text-muted"
							onClick={ () => setDetail( row ) }
							onKeyDown={ ( e ) =>
								'Enter' === e.key && setDetail( row )
							}
							tabIndex={ 0 }
							role="button"
						>
							{ formatDateTime( row.created_at ) }
						</td>
						<td className="font-medium">
							{ row.product_name || '—' }
						</td>
						<td className="text-muted">{ row.rule_name || '—' }</td>
						{ /* Labels, not the stored ids. The filter dropdown above this
						    column already spells the channels properly, so printing
						    `email` / `webhooks` here made one screen disagree with
						    itself. */ }
						<td className="text-muted">
							{ channelLabel( row.channel ) }
						</td>
						<td className="text-12 text-muted">
							{ row.recipient || '—' }
						</td>
						<td className="text-12 text-muted">
							{ row.trigger_source
								? triggerLabel( row.trigger_source )
								: '—' }
						</td>
						<td>
							<Badge variant={ row.status }>
								{ statusLabel( row.status ) }
							</Badge>
						</td>
						<td className="whitespace-nowrap text-right">
							{ 'failed' === row.status && (
								<Button
									className="lsaw-btn--danger-outline lsaw-btn--sm mr-1.5"
									label={ __(
										'Retry',
										'wc-low-stock-alert'
									) }
									isLoading={ retrying === row.id }
									onClick={ () =>
										dispatch( retryLog( row.id ) )
									}
								/>
							) }
							<Button
								className="lsaw-btn--ghost lsaw-btn--sm"
								label={ __( 'View', 'wc-low-stock-alert' ) }
								onClick={ () => setDetail( row ) }
							/>
						</td>
					</tr>
				) }
			/>

			<Pagination
				page={ page }
				totalPages={ totalPages }
				total={ total }
				perPage={ perPage }
				onPage={ ( next ) => dispatch( setLogPage( next ) ) }
				onPerPage={ ( next ) => dispatch( setLogPerPage( next ) ) }
			/>

			<Drawer
				open={ Boolean( detail ) }
				onClose={ () => setDetail( null ) }
				title={ __( 'Notification detail', 'wc-low-stock-alert' ) }
				subtitle={ detail ? formatDateTime( detail.created_at ) : '' }
			>
				{ detail && (
					<LogDetail row={ detail } onRetried={ setDetail } />
				) }
			</Drawer>
		</div>
	);
};

LogsPage.displayName = 'LogsPage';

export default LogsPage;
