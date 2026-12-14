import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { __, _n, sprintf } from '@wordpress/i18n';
import {
	LuPlus,
	LuSlidersHorizontal,
	LuChevronUp,
	LuChevronDown,
} from 'react-icons/lu';
import {
	fetchRules,
	saveRule,
	deleteRule,
	reorderRules,
	setRuleFilter,
} from '@Redux/Slices/rulesSlice/rulesSlice';
import Button from '@Components/Button';
import ConfirmDialog from '@Components/ConfirmDialog';
import DataTable from '@Components/DataTable';
import EmptyState from '@Components/EmptyState';
import LockedPanel from '@Components/LockedPanel';
import Switch from '@Components/Switch';
import Toolbar, { ToolbarSearch, ToolbarSelect } from '@Components/Toolbar';
import { formatDateTime, proActive } from '@Utils/helper';
import { go } from '../../router';

/** Plain-language summary of a rule's conditions, for the table's mono cell. */
const conditionSummary = ( rule ) => {
	const items = rule?.conditions?.items || [];

	if ( ! items.length ) {
		return __( 'any product in scope', 'wc-low-stock-alert' );
	}

	const OPERATORS = {
		lt: '<',
		lte: '≤',
		gt: '>',
		gte: '≥',
		eq: '=',
		is: 'is',
		is_not: 'is not',
	};
	const FIELDS = {
		stock_quantity: 'stock',
		product_category: 'category',
		product_tag: 'tag',
		stock_status: 'status',
		price: 'price',
	};

	return items
		.map(
			( item ) =>
				`${ FIELDS[ item.field ] || item.field } ${
					OPERATORS[ item.operator ] || item.operator
				} ${ item.value }`
		)
		.join( ` ${ rule.conditions.join } ` );
};

/** Plain-language summary of a rule's scope. */
const scopeSummary = ( rule ) => {
	const labels = rule?.scope?.labels || [];

	switch ( rule?.scope?.type ) {
		case 'categories':
			return labels.length
				? sprintf(
						/* translators: %s: comma-separated names. */
						__( 'Categories: %s', 'wc-low-stock-alert' ),
						labels.join( ', ' )
				  )
				: __( 'Categories', 'wc-low-stock-alert' );
		case 'tags':
			return labels.length
				? sprintf(
						/* translators: %s: comma-separated names. */
						__( 'Tags: %s', 'wc-low-stock-alert' ),
						labels.join( ', ' )
				  )
				: __( 'Tags', 'wc-low-stock-alert' );
		case 'products': {
			const count = ( rule?.scope?.ids || [] ).length;

			return sprintf(
				/* translators: %d: number of selected products. */
				_n(
					'%d selected product',
					'%d selected products',
					count,
					'wc-low-stock-alert'
				),
				count
			);
		}
		case 'variations':
			return __( 'Variations', 'wc-low-stock-alert' );
		default:
			return __( 'All products', 'wc-low-stock-alert' );
	}
};

/** Recipients, collapsed to "first +N" so the column stays one line. */
const recipientSummary = ( rule ) => {
	const list = rule?.recipients || [];

	if ( ! list.length ) {
		return __( 'Global recipients', 'wc-low-stock-alert' );
	}

	const first = list[ 0 ].value;

	return list.length > 1 ? `${ first } +${ list.length - 1 }` : first;
};

const RulesPage = () => {
	const dispatch = useDispatch();
	const { items, status, error, filters, limit } = useSelector(
		( state ) => state.rules
	);
	const [ pendingDelete, setPendingDelete ] = useState( null );
	const [ busy, setBusy ] = useState( false );

	useEffect( () => {
		dispatch( fetchRules() );
	}, [ dispatch ] );

	// Rules are tens of records loaded whole, so this filter is presentation
	// only — unlike logs and products, there is no page of results to narrow.
	const visible = items.filter( ( rule ) => {
		if (
			filters.q &&
			! `${ rule.name } ${ rule.description }`
				.toLowerCase()
				.includes( filters.q.toLowerCase() )
		) {
			return false;
		}

		if ( 'enabled' === filters.enabled && ! rule.enabled ) {
			return false;
		}

		if ( 'disabled' === filters.enabled && rule.enabled ) {
			return false;
		}

		if ( filters.scope && rule.scope?.type !== filters.scope ) {
			return false;
		}

		return true;
	} );

	const move = ( index, direction ) => {
		const next = [ ...items ];
		const target = index + direction;

		if ( target < 0 || target >= next.length ) {
			return;
		}

		[ next[ index ], next[ target ] ] = [ next[ target ], next[ index ] ];

		// The whole new order goes in one request, not one per row moved.
		dispatch(
			reorderRules(
				next.map( ( rule, i ) => ( { id: rule.id, priority: i + 1 } ) )
			)
		);
	};

	const duplicate = ( rule ) => {
		dispatch(
			saveRule( {
				id: 0,
				values: {
					...rule,
					id: undefined,
					name: sprintf(
						/* translators: %s: the original rule name. */
						__( '%s (copy)', 'wc-low-stock-alert' ),
						rule.name
					),
					// A duplicate lands disabled: two identical live rules would
					// double every alert until someone noticed.
					enabled: false,
					priority: items.length + 1,
				},
			} )
		);
	};

	const columns = [
		{ key: 'priority', label: '#', width: '72px' },
		{ key: 'rule', label: __( 'Rule', 'wc-low-stock-alert' ) },
		{ key: 'scope', label: __( 'Applies to', 'wc-low-stock-alert' ) },
		{ key: 'condition', label: __( 'Condition', 'wc-low-stock-alert' ) },
		{ key: 'recipients', label: __( 'Recipients', 'wc-low-stock-alert' ) },
		{
			key: 'triggered',
			label: __( 'Last triggered', 'wc-low-stock-alert' ),
		},
		{ key: 'status', label: __( 'Status', 'wc-low-stock-alert' ) },
		{
			key: 'actions',
			label: __( 'Actions', 'wc-low-stock-alert' ),
			align: 'right',
		},
	];

	const atLimit = limit > 0 && items.length >= limit;

	return (
		<>
			<div className="lsaw-panel">
				<div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-control border border-line bg-surface-2 px-3.5 py-3">
					<span className="text-12.5 text-muted">
						{ atLimit
							? __(
									'1 of 1 rule used on Free — Pro removes the limit',
									'wc-low-stock-alert'
							  )
							: sprintf(
									/* translators: %d: number of rules. */
									_n(
										'%d rule · evaluated top to bottom, first match wins',
										'%d rules · evaluated top to bottom, first match wins',
										items.length,
										'wc-low-stock-alert'
									),
									items.length
							  ) }
					</span>
					{ ! atLimit && (
						<Button
							className="lsaw-btn--primary"
							icon={ <LuPlus size={ 14 } /> }
							label={ __(
								'Add Alert Rule',
								'wc-low-stock-alert'
							) }
							onClick={ () => go( '/rules/new' ) }
						/>
					) }
				</div>

				<Toolbar className="mb-4">
					<ToolbarSearch
						id="lsaw-rules-search"
						value={ filters.q }
						onChange={ ( q ) => dispatch( setRuleFilter( { q } ) ) }
						placeholder={ __(
							'Search rules…',
							'wc-low-stock-alert'
						) }
					/>
					<ToolbarSelect
						id="lsaw-rules-status"
						label={ __( 'Status', 'wc-low-stock-alert' ) }
						value={ filters.enabled }
						onChange={ ( enabled ) =>
							dispatch( setRuleFilter( { enabled } ) )
						}
						options={ [
							{
								value: '',
								label: __(
									'All statuses',
									'wc-low-stock-alert'
								),
							},
							{
								value: 'enabled',
								label: __( 'Enabled', 'wc-low-stock-alert' ),
							},
							{
								value: 'disabled',
								label: __( 'Disabled', 'wc-low-stock-alert' ),
							},
						] }
					/>
					<ToolbarSelect
						id="lsaw-rules-scope"
						label={ __( 'Applies to', 'wc-low-stock-alert' ) }
						value={ filters.scope }
						onChange={ ( scope ) =>
							dispatch( setRuleFilter( { scope } ) )
						}
						options={ [
							{
								value: '',
								label: __(
									'Applies to: any',
									'wc-low-stock-alert'
								),
							},
							{
								value: 'all',
								label: __(
									'All products',
									'wc-low-stock-alert'
								),
							},
							{
								value: 'products',
								label: __(
									'Selected products',
									'wc-low-stock-alert'
								),
							},
							{
								value: 'categories',
								label: __( 'Categories', 'wc-low-stock-alert' ),
							},
							{
								value: 'tags',
								label: __( 'Tags', 'wc-low-stock-alert' ),
							},
							{
								value: 'variations',
								label: __( 'Variations', 'wc-low-stock-alert' ),
							},
						] }
					/>
				</Toolbar>

				<DataTable
					columns={ columns }
					rows={ visible }
					status={ status }
					error={ error }
					onRetry={ () => dispatch( fetchRules() ) }
					empty={
						<EmptyState
							icon={ <LuSlidersHorizontal size={ 18 } /> }
							title={ __(
								'No alert rules yet',
								'wc-low-stock-alert'
							) }
							description={ __(
								'A rule decides which products are watched, when an alert fires, and who hears about it.',
								'wc-low-stock-alert'
							) }
							action={ {
								label: __(
									'Add Alert Rule',
									'wc-low-stock-alert'
								),
								icon: <LuPlus size={ 14 } />,
								onClick: () => go( '/rules/new' ),
							} }
						/>
					}
					renderRow={ ( rule, index ) => (
						<tr key={ rule.id }>
							<td className="whitespace-nowrap">
								<span className="inline-flex items-center gap-1.5">
									<span className="min-w-[12px] text-12 font-semibold text-muted">
										{ index + 1 }
									</span>
									{ /* Padded to a real 24x20 hit area: a bare 12px
									    chevron is a 12x14 target, which is too small
									    to hit reliably with a mouse and far too small
									    on a touch screen. */ }
									<span className="inline-flex flex-col">
										<button
											type="button"
											aria-label={ __(
												'Move up',
												'wc-low-stock-alert'
											) }
											disabled={ 0 === index }
											onClick={ () => move( index, -1 ) }
											className="flex h-5 w-6 items-center justify-center rounded-control border-0 bg-transparent p-0 leading-none text-muted-2 transition hover:bg-surface-2 disabled:opacity-40"
										>
											<LuChevronUp size={ 12 } />
										</button>
										<button
											type="button"
											aria-label={ __(
												'Move down',
												'wc-low-stock-alert'
											) }
											disabled={
												index === items.length - 1
											}
											onClick={ () => move( index, 1 ) }
											className="flex h-5 w-6 items-center justify-center rounded-control border-0 bg-transparent p-0 leading-none text-muted-2 transition hover:bg-surface-2 disabled:opacity-40"
										>
											<LuChevronDown size={ 12 } />
										</button>
									</span>
								</span>
							</td>
							<td>
								<span className="block font-medium text-ink">
									{ rule.name }
								</span>
								{ rule.description && (
									<span className="block text-11 text-muted">
										{ rule.description }
									</span>
								) }
							</td>
							<td className="text-muted">
								{ scopeSummary( rule ) }
							</td>
							<td className="lsaw-mono">
								{ conditionSummary( rule ) }
							</td>
							<td className="text-muted">
								{ recipientSummary( rule ) }
							</td>
							<td className="whitespace-nowrap text-muted">
								{ rule.last_triggered
									? formatDateTime( rule.last_triggered )
									: __( 'Never', 'wc-low-stock-alert' ) }
							</td>
							<td>
								<Switch
									checked={ rule.enabled }
									label={ __(
										'Enable this rule',
										'wc-low-stock-alert'
									) }
									onChange={ ( enabled ) =>
										dispatch(
											saveRule( {
												id: rule.id,
												values: { ...rule, enabled },
											} )
										)
									}
								/>
							</td>
							<td className="whitespace-nowrap text-right">
								<Button
									className="lsaw-btn--ghost lsaw-btn--sm mr-1.5"
									label={ __( 'Edit', 'wc-low-stock-alert' ) }
									onClick={ () =>
										go( `/rules/${ rule.id }` )
									}
								/>
								<Button
									className="lsaw-btn--ghost lsaw-btn--sm mr-1.5"
									label={ __(
										'Duplicate',
										'wc-low-stock-alert'
									) }
									isDisabled={ atLimit }
									onClick={ () => duplicate( rule ) }
								/>
								<Button
									className="lsaw-btn--ghost lsaw-btn--sm text-danger-ink"
									label={ __(
										'Delete',
										'wc-low-stock-alert'
									) }
									onClick={ () => setPendingDelete( rule ) }
								/>
							</td>
						</tr>
					) }
				/>
			</div>

			{ ! proActive && (
				<div className="mt-5">
					<LockedPanel
						title={ __(
							'Multiple Alert Rules',
							'wc-low-stock-alert'
						) }
						description={ __(
							'Free includes one global rule. Pro lets you create separate rules per product, category, tag or variation — each with its own threshold, recipients and cooldown.',
							'wc-low-stock-alert'
						) }
						note={ __(
							'Your existing rule keeps working exactly as it does now.',
							'wc-low-stock-alert'
						) }
					/>
				</div>
			) }

			<ConfirmDialog
				open={ Boolean( pendingDelete ) }
				title={ __( 'Delete this alert rule?', 'wc-low-stock-alert' ) }
				message={
					pendingDelete
						? sprintf(
								/* translators: 1: rule name, 2: number of matched products. */
								_n(
									'“%1$s” will stop watching about %2$d product. Past notification logs are kept.',
									'“%1$s” will stop watching about %2$d products. Past notification logs are kept.',
									pendingDelete.matched_products || 0,
									'wc-low-stock-alert'
								),
								pendingDelete.name,
								pendingDelete.matched_products || 0
						  )
						: ''
				}
				confirmLabel={ __( 'Delete rule', 'wc-low-stock-alert' ) }
				isBusy={ busy }
				onCancel={ () => setPendingDelete( null ) }
				onConfirm={ async () => {
					setBusy( true );
					await dispatch( deleteRule( pendingDelete.id ) );
					setBusy( false );
					setPendingDelete( null );
				} }
			/>
		</>
	);
};

RulesPage.displayName = 'RulesPage';

export default RulesPage;
