import React, { useCallback, useEffect, useState } from 'react';
import { __ } from '@wordpress/i18n';
import { LuPackageSearch } from 'react-icons/lu';
import Badge from '@Components/Badge';
import DataTable from '@Components/DataTable';
import Drawer from '@Components/Drawer';
import EmptyState from '@Components/EmptyState';
import LogDetail from '@Pages/LogsPage/LogDetail';
import {
	API,
	alertTypeLabel,
	formatDateTime,
	resolveError,
	route,
	statusLabel,
} from '@Utils/helper';
import { go } from '../../router';

/**
 * The five latest notifications. Fetched here rather than through the logs
 * slice, so filters set on the Logs screen do not quietly narrow this list.
 * Rendered only with Pro: /logs does not exist without it.
 */
const RecentAlerts = () => {
	const [ data, setData ] = useState( {
		items: [],
		status: 'loading',
		error: '',
	} );
	const [ detail, setDetail ] = useState( null );

	const load = useCallback( () => {
		setData( ( prev ) => ( { ...prev, status: 'loading' } ) );

		API.get( route( '/logs' ), { params: { per_page: 5 } } )
			.then( ( response ) =>
				setData( {
					items: response.data?.logs ?? [],
					status: 'succeeded',
					error: '',
				} )
			)
			.catch( ( e ) =>
				setData( {
					items: [],
					status: 'failed',
					error: resolveError( e ),
				} )
			);
	}, [] );

	useEffect( load, [ load ] );

	const columns = [
		{ key: 'product', label: __( 'Product', 'wc-low-stock-alert' ) },
		{ key: 'type', label: __( 'Alert type', 'wc-low-stock-alert' ) },
		{ key: 'date', label: __( 'Date', 'wc-low-stock-alert' ) },
		{ key: 'status', label: __( 'Status', 'wc-low-stock-alert' ) },
	];

	return (
		<div className="lsaw-panel">
			<div className="mb-3.5 flex items-center justify-between gap-3">
				<h2 className="lsaw-section-title">
					{ __( 'Recent Alerts', 'wc-low-stock-alert' ) }
				</h2>
				<button
					type="button"
					onClick={ () => go( '/logs' ) }
					className="cursor-pointer border-0 bg-transparent p-0 text-12.5 font-medium text-primary-ink hover:underline"
				>
					{ __( 'View notification logs', 'wc-low-stock-alert' ) }
				</button>
			</div>

			<DataTable
				columns={ columns }
				rows={ data.items }
				status={ data.status }
				error={ data.error }
				minWidth={ 560 }
				onRetry={ load }
				empty={
					<EmptyState
						icon={ <LuPackageSearch size={ 18 } /> }
						title={ __( 'No alerts yet', 'wc-low-stock-alert' ) }
						description={ __(
							'Alerts appear here as soon as a product crosses a rule’s threshold.',
							'wc-low-stock-alert'
						) }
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

			<Drawer
				open={ Boolean( detail ) }
				onClose={ () => setDetail( null ) }
				title={ __( 'Notification detail', 'wc-low-stock-alert' ) }
				subtitle={ detail ? formatDateTime( detail.created_at ) : '' }
			>
				{ detail && <LogDetail row={ detail } /> }
			</Drawer>
		</div>
	);
};

RecentAlerts.displayName = 'RecentAlerts';

export default RecentAlerts;
