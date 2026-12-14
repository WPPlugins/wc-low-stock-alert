import React from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { __ } from '@wordpress/i18n';
import Badge from '@Components/Badge';
import Button from '@Components/Button';
import { retryLog } from '@Redux/Slices/logsSlice/logsSlice';
import {
	alertTypeLabel,
	channelLabel,
	statusLabel,
	triggerLabel,
} from '@Utils/helper';

/**
 * The body of the log drawer.
 *
 * Every value comes from the CLICKED ROW — never a fallback literal, and never
 * re-derived from the live product. The server stores a `context` snapshot for
 * exactly this reason: a log row has to keep saying what actually happened even
 * after the product is renamed, re-priced or deleted.
 */
const Row = ( { label, children } ) => (
	<div className="flex justify-between gap-3.5 border-b border-rule px-3 py-2.5 last:border-b-0">
		<span className="text-12 text-muted">{ label }</span>
		<span className="text-right text-12.5 font-medium text-ink">
			{ children }
		</span>
	</div>
);

const LogDetail = ( { row, onRetried } ) => {
	const dispatch = useDispatch();
	const retrying = useSelector( ( state ) => state.logs.retrying );
	const snapshot = row.context || {};

	return (
		<>
			<Badge variant={ row.status }>{ statusLabel( row.status ) }</Badge>

			<div className="mt-4 rounded-card border border-line">
				<Row label={ __( 'Product', 'wc-low-stock-alert' ) }>
					{ row.product_name || '—' }
				</Row>
				<Row label={ __( 'SKU', 'wc-low-stock-alert' ) }>
					<span className="lsaw-mono">{ row.sku || '—' }</span>
				</Row>
				<Row label={ __( 'Rule', 'wc-low-stock-alert' ) }>
					{ row.rule_name || '—' }
				</Row>
				<Row label={ __( 'Stock at send time', 'wc-low-stock-alert' ) }>
					{ row.stock }
				</Row>
				<Row label={ __( 'Threshold', 'wc-low-stock-alert' ) }>
					{ row.threshold }
				</Row>
				<Row label={ __( 'Recipient', 'wc-low-stock-alert' ) }>
					{ row.recipient || '—' }
				</Row>
				<Row label={ __( 'Channel', 'wc-low-stock-alert' ) }>
					{ row.channel ? channelLabel( row.channel ) : '—' }
				</Row>
				<Row label={ __( 'Alert type', 'wc-low-stock-alert' ) }>
					{ alertTypeLabel( row.alert_type ) }
				</Row>
				<Row label={ __( 'Trigger', 'wc-low-stock-alert' ) }>
					{ row.trigger_source
						? triggerLabel( row.trigger_source )
						: '—' }
				</Row>
			</div>

			{ snapshot.state_label && (
				<>
					<h3 className="mb-2 mt-5 text-12.5 font-semibold text-ink">
						{ __( 'Notification content', 'wc-low-stock-alert' ) }
					</h3>
					<div className="rounded-control border border-line bg-surface-2 p-3 text-12.5 leading-relaxed text-ink">
						{ snapshot.state_label }
						{ ' — ' }
						{ snapshot.product_name }
						{ '. ' }
						{ __( 'Stock', 'wc-low-stock-alert' ) }
						{ `: ${ snapshot.stock }, ` }
						{ __( 'threshold', 'wc-low-stock-alert' ) }
						{ `: ${ snapshot.threshold }.` }
					</div>
				</>
			) }

			{ 'failed' === row.status && (
				<div className="lsaw-notice lsaw-notice--danger mt-4">
					<span className="mb-1 block text-12.5 font-semibold text-danger-ink">
						{ __( 'Delivery failed', 'wc-low-stock-alert' ) }
					</span>
					<span className="mb-2 block text-12 leading-relaxed">
						{ row.error_message ||
							__(
								'The provider gave no reason.',
								'wc-low-stock-alert'
							) }
					</span>
					{ /*
					 * Say what a retry does before it is clicked. A log row is
					 * an immutable snapshot, so THIS entry keeps saying "failed"
					 * however many times it is retried successfully — which
					 * reads as "the retry failed again" unless the screen
					 * explains itself.
					 */ }
					<span className="mb-3 block text-11.5 leading-relaxed text-muted">
						{ __(
							'Retrying records a new entry. This one keeps its original result, because a log entry always says what happened at the time.',
							'wc-low-stock-alert'
						) }
					</span>
					<Button
						className="lsaw-btn--danger"
						label={ __(
							'Retry notification',
							'wc-low-stock-alert'
						) }
						loadingLabel={ __( 'Retrying…', 'wc-low-stock-alert' ) }
						isLoading={ retrying === row.id }
						onClick={ () =>
							dispatch( retryLog( row.id ) )
								.unwrap()
								// Show the entry the retry just wrote, so its
								// real outcome replaces this failed one instead
								// of leaving a red panel on screen after a
								// successful send.
								.then(
									( data ) =>
										data?.log &&
										onRetried &&
										onRetried( data.log )
								)
								.catch( () => {} )
						}
					/>
				</div>
			) }

			{ snapshot.edit_url && (
				<div className="mt-4">
					<Button
						type="link"
						link={ snapshot.edit_url }
						className="lsaw-btn--ghost"
						label={ __(
							'Edit product stock',
							'wc-low-stock-alert'
						) }
					/>
				</div>
			) }
		</>
	);
};

LogDetail.displayName = 'LogDetail';

export default LogDetail;
