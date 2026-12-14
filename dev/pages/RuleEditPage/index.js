import React, { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Formik, Form, FieldArray } from 'formik';
import { __, _n, sprintf } from '@wordpress/i18n';
import { LuPlus, LuTrash2 } from 'react-icons/lu';
import { fetchRules, saveRule } from '@Redux/Slices/rulesSlice/rulesSlice';
import { showNotification } from '@Redux/Slices/notificationSlice/notificationSlice';
import AddonBadge from '@Components/AddonBadge';
import Button from '@Components/Button';
import FieldError from '@Components/Formik/FieldError';
import ProBadge from '@Components/ProBadge';
import RequiredMark from '@Components/Formik/RequiredMark';
import ScopePicker from '@Components/ScopePicker';
import Switch from '@Components/Switch';
import {
	bootstrapChannels,
	channelLabel,
	cooldownOptions,
	proActive,
	roleLabels,
} from '@Utils/helper';
import { go, goPricing } from '../../router';

/**
 * Scope options. Tags and variations are Pro: on free they stay visible and
 * explained rather than hidden, so the merchant can see what they would get.
 */
const SCOPES = () => [
	{
		value: 'all',
		label: __( 'All products', 'wc-low-stock-alert' ),
		hint: __( 'Store-wide fallback', 'wc-low-stock-alert' ),
	},
	{
		value: 'products',
		label: __( 'Selected products', 'wc-low-stock-alert' ),
		hint: __( 'Hand-pick SKUs', 'wc-low-stock-alert' ),
	},
	{
		value: 'categories',
		label: __( 'Categories', 'wc-low-stock-alert' ),
		hint: __( 'By product category', 'wc-low-stock-alert' ),
	},
	{
		value: 'tags',
		label: __( 'Tags', 'wc-low-stock-alert' ),
		hint: __( 'By product tag', 'wc-low-stock-alert' ),
		pro: true,
	},
	{
		value: 'variations',
		label: __( 'Variations', 'wc-low-stock-alert' ),
		hint: __( 'Per variation stock', 'wc-low-stock-alert' ),
		pro: true,
	},
];

/**
 * Condition fields and operators.
 *
 * These MUST match Condition_Evaluator exactly. Offering an operator the
 * backend does not implement produces a rule that silently never fires — the
 * worst kind of bug, because it looks saved.
 */
const FIELDS = () => [
	{
		value: 'stock_quantity',
		label: __( 'Stock quantity', 'wc-low-stock-alert' ),
		numeric: true,
	},
	{
		value: 'price',
		label: __( 'Price', 'wc-low-stock-alert' ),
		numeric: true,
	},
	{
		value: 'stock_status',
		label: __( 'Stock status', 'wc-low-stock-alert' ),
		numeric: false,
	},
	{
		value: 'product_category',
		label: __( 'Product category', 'wc-low-stock-alert' ),
		numeric: false,
	},
	{
		value: 'product_tag',
		label: __( 'Product tag', 'wc-low-stock-alert' ),
		numeric: false,
	},
];

const NUMERIC_OPERATORS = () => [
	{ value: 'lt', label: __( 'is less than', 'wc-low-stock-alert' ) },
	{ value: 'lte', label: __( 'is at or below', 'wc-low-stock-alert' ) },
	{ value: 'gt', label: __( 'is greater than', 'wc-low-stock-alert' ) },
	{ value: 'gte', label: __( 'is at or above', 'wc-low-stock-alert' ) },
	{ value: 'eq', label: __( 'equals', 'wc-low-stock-alert' ) },
];

const TEXT_OPERATORS = () => [
	{ value: 'is', label: __( 'is', 'wc-low-stock-alert' ) },
	{ value: 'is_not', label: __( 'is not', 'wc-low-stock-alert' ) },
];

/**
 * The rule's conditions in the same words the form uses.
 *
 * Deliberately derived from FIELDS()/NUMERIC_OPERATORS()/TEXT_OPERATORS()
 * rather than from a second lookup table: those lists are what the selects
 * render, so a field or operator added there is humanised here for free, and
 * the summary can never describe a rule differently from the form that built
 * it.
 *
 * @param {Object} values Formik values.
 * @return {string} e.g. "Stock quantity is at or below 5".
 */
const conditionSummary = ( values ) => {
	const fields = FIELDS();
	const joiner =
		'OR' === values.join
			? __( 'or', 'wc-low-stock-alert' )
			: __( 'and', 'wc-low-stock-alert' );

	const parts = ( values.items || [] )
		.filter( ( item ) => '' !== `${ item.value ?? '' }`.trim() )
		.map( ( item ) => {
			const field = fields.find(
				( entry ) => entry.value === item.field
			);
			const operators = field?.numeric
				? NUMERIC_OPERATORS()
				: TEXT_OPERATORS();
			const operator = operators.find(
				( entry ) => entry.value === item.operator
			);

			return [
				field?.label || item.field,
				operator?.label || item.operator,
				item.value,
			].join( ' ' );
		} );

	return parts.join( ` ${ joiner } ` );
};

const Card = ( { step, title, subtitle, children, actions = null } ) => (
	<div className="lsaw-panel">
		<div className="flex items-start justify-between gap-3">
			<div>
				<h2 className="lsaw-section-title">{ `${ step } · ${ title }` }</h2>
				{ subtitle && <p className="lsaw-section-sub">{ subtitle }</p> }
			</div>
			{ actions }
		</div>
		<div className="mt-4">{ children }</div>
	</div>
);

const RuleEditPage = ( { route } ) => {
	const dispatch = useDispatch();
	const { items, status, saving, limit } = useSelector(
		( state ) => state.rules
	);
	const [ advancedOpen, setAdvancedOpen ] = useState( false );
	const ruleId = route?.id || 0;

	useEffect( () => {
		if ( 'idle' === status ) {
			dispatch( fetchRules() );
		}
	}, [ dispatch, status ] );

	const existing = useMemo(
		() => items.find( ( rule ) => rule.id === ruleId ) || null,
		[ items, ruleId ]
	);

	const initialValues = useMemo(
		() => ( {
			name: existing?.name ?? '',
			description: existing?.description ?? '',
			enabled: existing?.enabled ?? true,
			scope_type: existing?.scope?.type ?? 'all',
			scope_ids: ( existing?.scope?.ids ?? [] ).join( ', ' ),
			join: existing?.conditions?.join ?? 'AND',
			items: existing?.conditions?.items?.length
				? existing.conditions.items
				: [ { field: 'stock_quantity', operator: 'lte', value: '5' } ],
			channels: existing?.channels ?? [ 'email' ],
			recipients: existing?.recipients ?? [],
			cooldown: existing?.cooldown ?? 21600,
			frequency: existing?.frequency ?? 'instant',
			prevent_duplicates: existing?.prevent_duplicates ?? true,
		} ),
		[ existing ]
	);

	const validate = ( values ) => {
		const errors = {};

		if ( ! values.name.trim() ) {
			errors.name = __(
				'Give the rule a name so your team knows what it covers.',
				'wc-low-stock-alert'
			);
		}

		if ( ! values.channels.length ) {
			errors.channels = __(
				'Pick at least one delivery channel.',
				'wc-low-stock-alert'
			);
		}

		if (
			[ 'products', 'categories', 'tags', 'variations' ].includes(
				values.scope_type
			) &&
			! values.scope_ids.trim()
		) {
			errors.scope_ids = __(
				'Pick at least one item for this scope, or switch to All products.',
				'wc-low-stock-alert'
			);
		}

		values.items.forEach( ( item, index ) => {
			if ( '' === String( item.value ).trim() ) {
				errors[ `items.${ index }` ] = __(
					'This condition needs a value.',
					'wc-low-stock-alert'
				);
			}
		} );

		return errors;
	};

	const onSubmit = async ( values, { setSubmitting } ) => {
		const payload = {
			name: values.name,
			description: values.description,
			enabled: values.enabled,
			scope: {
				type: values.scope_type,
				ids: values.scope_ids
					.split( ',' )
					.map( ( id ) => parseInt( id.trim(), 10 ) )
					.filter( ( id ) => ! Number.isNaN( id ) ),
			},
			conditions: { join: values.join, items: values.items },
			channels: values.channels,
			recipients: values.recipients,
			cooldown: Number( values.cooldown ),
			frequency: values.frequency,
			prevent_duplicates: values.prevent_duplicates,
		};

		const result = await dispatch(
			saveRule( { id: ruleId, values: payload } )
		);

		setSubmitting( false );

		if ( ! result.error ) {
			go( '/rules' );
		}
	};

	if ( ruleId && 'succeeded' === status && ! existing ) {
		return (
			<div className="lsaw-panel text-center">
				<h2 className="lsaw-section-title">
					{ __( 'Rule not found', 'wc-low-stock-alert' ) }
				</h2>
				<p className="lsaw-section-sub mb-4">
					{ __( 'It may have been deleted.', 'wc-low-stock-alert' ) }
				</p>
				<Button
					className="lsaw-btn--secondary"
					label={ __( 'Back to rules', 'wc-low-stock-alert' ) }
					onClick={ () => go( '/rules' ) }
				/>
			</div>
		);
	}

	const channels = bootstrapChannels?.length
		? bootstrapChannels
		: [
				{
					id: 'email',
					label: __( 'Email', 'wc-low-stock-alert' ),
					available: true,
				},
		  ];

	if ( ! ruleId && limit > 0 && items.length >= limit ) {
		return (
			<div className="lsaw-panel text-center">
				<h2 className="lsaw-section-title">
					{ __( 'You’ve used your free rule', 'wc-low-stock-alert' ) }
				</h2>
				<p className="lsaw-section-sub mx-auto mb-4 max-w-[52ch]">
					{ __(
						'Free includes one alert rule. Edit the rule you have, or upgrade to add more.',
						'wc-low-stock-alert'
					) }
				</p>
				<div className="flex flex-wrap justify-center gap-3">
					<Button
						className="lsaw-btn--secondary"
						label={ __( 'Back to rules', 'wc-low-stock-alert' ) }
						onClick={ () => go( '/rules' ) }
					/>
					<Button
						className="lsaw-btn--upgrade"
						label={ __( 'Upgrade to Pro', 'wc-low-stock-alert' ) }
						onClick={ goPricing }
					/>
				</div>
			</div>
		);
	}

	return (
		<Formik
			enableReinitialize
			initialValues={ initialValues }
			validate={ validate }
			onSubmit={ onSubmit }
		>
			{ ( {
				values,
				errors,
				touched,
				dirty,
				isSubmitting,
				setFieldValue,
				setTouched,
				validateForm,
			} ) => (
				<Form>
					<div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[1fr_280px]">
						<div className="flex flex-col gap-4">
							<Card
								step="1"
								title={ __(
									'Rule details',
									'wc-low-stock-alert'
								) }
								subtitle={ __(
									'Name it so your team knows what it covers.',
									'wc-low-stock-alert'
								) }
							>
								<label
									htmlFor="lsaw-rule-name"
									className="lsaw-input-title mb-1.5 block"
								>
									{ __( 'Rule name', 'wc-low-stock-alert' ) }{ ' ' }
									<RequiredMark />
								</label>
								<input
									id="lsaw-rule-name"
									name="name"
									value={ values.name }
									onChange={ ( e ) =>
										setFieldValue( 'name', e.target.value )
									}
									aria-invalid={ Boolean(
										touched.name && errors.name
									) }
									aria-describedby="lsaw-rule-name-error"
									className="lsaw-input mb-1"
								/>
								<FieldError
									name="name"
									id="lsaw-rule-name-error"
								/>

								<label
									htmlFor="lsaw-rule-desc"
									className="lsaw-input-title mb-1.5 mt-3.5 block"
								>
									{ __(
										'Description',
										'wc-low-stock-alert'
									) }{ ' ' }
									<span className="font-normal text-muted">
										{ __(
											'(optional)',
											'wc-low-stock-alert'
										) }
									</span>
								</label>
								<input
									id="lsaw-rule-desc"
									name="description"
									value={ values.description }
									placeholder={ __(
										'Shown in the rules table and notification logs',
										'wc-low-stock-alert'
									) }
									onChange={ ( e ) =>
										setFieldValue(
											'description',
											e.target.value
										)
									}
									className="lsaw-input"
								/>

								<div className="mt-4 flex items-start gap-3">
									<Switch
										checked={ values.enabled }
										onChange={ ( enabled ) =>
											setFieldValue( 'enabled', enabled )
										}
										label={ __(
											'Enable this rule',
											'wc-low-stock-alert'
										) }
									/>
									<span>
										<span className="block text-12.5 font-medium text-ink">
											{ __(
												'Enable this rule',
												'wc-low-stock-alert'
											) }
										</span>
										<span className="block text-11.5 text-muted">
											{ __(
												'Disabled rules keep their settings but never fire.',
												'wc-low-stock-alert'
											) }
										</span>
									</span>
								</div>
							</Card>

							<Card
								step="2"
								title={ __(
									'Apply rule to',
									'wc-low-stock-alert'
								) }
								subtitle={ __(
									'Pick the smallest scope that covers what you need.',
									'wc-low-stock-alert'
								) }
							>
								<div className="mb-4 grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-2.5">
									{ SCOPES().map( ( scope ) => {
										const locked = scope.pro && ! proActive;
										const active =
											values.scope_type === scope.value;

										return (
											<button
												key={ scope.value }
												type="button"
												disabled={ locked }
												onClick={ () => {
													if ( ! active ) {
														setFieldValue(
															'scope_type',
															scope.value
														);
														setFieldValue(
															'scope_ids',
															''
														);
													}
												} }
												className={ `flex min-h-[86px] flex-col items-start justify-start rounded-control border p-3 text-left ${
													active
														? 'border-primary bg-tint'
														: 'border-line bg-surface'
												} ${
													locked
														? 'cursor-not-allowed opacity-70'
														: ''
												}` }
											>
												<span
													className={ `block text-12.5 font-semibold ${
														active
															? 'text-tint-ink'
															: 'text-ink'
													}` }
												>
													{ scope.label }
												</span>
												<span className="mt-0.5 block text-11 text-muted">
													{ scope.hint }
												</span>
												{ /* Badge the upsell, not the feature: once Pro is
													    active this scope is unlocked, so the chip
													    would be selling what the user already owns. */ }
												{ locked && (
													<ProBadge className="mt-2" />
												) }
											</button>
										);
									} ) }
								</div>

								{ 'all' !== values.scope_type && (
									<>
										<label
											htmlFor="lsaw-rule-scope"
											className="lsaw-input-title mb-1.5 block"
										>
											{
												SCOPES().find(
													( s ) =>
														s.value ===
														values.scope_type
												)?.label
											}
										</label>
										<ScopePicker
											key={ `${ ruleId }-${ values.scope_type }` }
											id="lsaw-rule-scope"
											type={ values.scope_type }
											value={ values.scope_ids }
											labels={
												existing?.scope?.type ===
												values.scope_type
													? (
															existing.scope
																.ids || []
													  ).reduce(
															(
																acc,
																id,
																i
															) => ( {
																...acc,
																[ id ]: existing
																	.scope
																	.labels?.[
																	i
																],
															} ),
															{}
													  )
													: {}
											}
											onChange={ ( next ) =>
												setFieldValue(
													'scope_ids',
													next
												)
											}
											invalid={ Boolean(
												touched.scope_ids &&
													errors.scope_ids
											) }
										/>
										<FieldError
											name="scope_ids"
											id="lsaw-rule-scope-error"
										/>
									</>
								) }
							</Card>

							<Card
								step="3"
								title={ __(
									'Conditions',
									'wc-low-stock-alert'
								) }
								subtitle={ __(
									'The alert fires when these are true.',
									'wc-low-stock-alert'
								) }
							>
								<FieldArray name="items">
									{ ( { push, remove } ) => (
										<>
											<div className="flex flex-col gap-2.5">
												{ values.items.map(
													( item, index ) => {
														const field =
															FIELDS().find(
																( f ) =>
																	f.value ===
																	item.field
															);
														const operators =
															field?.numeric
																? NUMERIC_OPERATORS()
																: TEXT_OPERATORS();

														return (
															// eslint-disable-next-line react/no-array-index-key
															<div key={ index }>
																{ index > 0 && (
																	<span className="mb-2 ml-3 inline-block text-10.5 font-bold uppercase tracking-wider text-muted">
																		{
																			values.join
																		}
																	</span>
																) }
																<div className="flex flex-wrap items-center gap-2 rounded-control border border-line bg-surface-2 p-3">
																	<span className="text-10.5 font-bold uppercase tracking-wider text-muted">
																		{ 0 ===
																		index
																			? __(
																					'When',
																					'wc-low-stock-alert'
																			  )
																			: __(
																					'And',
																					'wc-low-stock-alert'
																			  ) }
																	</span>

																	<label
																		htmlFor={ `lsaw-cond-field-${ index }` }
																		className="sr-only"
																	>
																		{ __(
																			'Field',
																			'wc-low-stock-alert'
																		) }
																	</label>
																	<select
																		id={ `lsaw-cond-field-${ index }` }
																		value={
																			item.field
																		}
																		onChange={ (
																			e
																		) => {
																			const next =
																				FIELDS().find(
																					(
																						f
																					) =>
																						f.value ===
																						e
																							.target
																							.value
																				);
																			setFieldValue(
																				`items.${ index }.field`,
																				e
																					.target
																					.value
																			);
																			// Switching between a numeric and a text field
																			// invalidates the operator, so reset it rather
																			// than leaving an impossible pairing saved.
																			setFieldValue(
																				`items.${ index }.operator`,
																				next?.numeric
																					? 'lte'
																					: 'is'
																			);
																		} }
																		className="lsaw-control"
																	>
																		{ FIELDS().map(
																			(
																				f
																			) => (
																				<option
																					key={
																						f.value
																					}
																					value={
																						f.value
																					}
																				>
																					{
																						f.label
																					}
																				</option>
																			)
																		) }
																	</select>

																	<label
																		htmlFor={ `lsaw-cond-op-${ index }` }
																		className="sr-only"
																	>
																		{ __(
																			'Operator',
																			'wc-low-stock-alert'
																		) }
																	</label>
																	<select
																		id={ `lsaw-cond-op-${ index }` }
																		value={
																			item.operator
																		}
																		onChange={ (
																			e
																		) =>
																			setFieldValue(
																				`items.${ index }.operator`,
																				e
																					.target
																					.value
																			)
																		}
																		className="lsaw-control"
																	>
																		{ operators.map(
																			(
																				op
																			) => (
																				<option
																					key={
																						op.value
																					}
																					value={
																						op.value
																					}
																				>
																					{
																						op.label
																					}
																				</option>
																			)
																		) }
																	</select>

																	<label
																		htmlFor={ `lsaw-cond-val-${ index }` }
																		className="sr-only"
																	>
																		{ __(
																			'Value',
																			'wc-low-stock-alert'
																		) }
																	</label>
																	<input
																		id={ `lsaw-cond-val-${ index }` }
																		value={
																			item.value
																		}
																		onChange={ (
																			e
																		) =>
																			setFieldValue(
																				`items.${ index }.value`,
																				e
																					.target
																					.value
																			)
																		}
																		className="lsaw-control w-[110px]"
																	/>

																	{ values
																		.items
																		.length >
																		1 && (
																		<Button
																			className="lsaw-btn--ghost lsaw-btn--sm ml-auto"
																			icon={
																				<LuTrash2
																					size={
																						13
																					}
																				/>
																			}
																			ariaLabel={ __(
																				'Remove condition',
																				'wc-low-stock-alert'
																			) }
																			onClick={ () =>
																				remove(
																					index
																				)
																			}
																		/>
																	) }
																</div>
																{ errors[
																	`items.${ index }`
																] && (
																	<span
																		role="alert"
																		className="mt-1 block text-11.5 text-danger-ink"
																	>
																		{
																			errors[
																				`items.${ index }`
																			]
																		}
																	</span>
																) }
															</div>
														);
													}
												) }
											</div>

											<div className="mt-3.5 flex items-center gap-2.5">
												<Button
													className="lsaw-btn--ghost border-dashed text-primary-ink"
													icon={
														<LuPlus size={ 13 } />
													}
													label={ __(
														'Add condition',
														'wc-low-stock-alert'
													) }
													onClick={ () =>
														push( {
															field: 'stock_quantity',
															operator: 'lte',
															value: '',
														} )
													}
												/>
												<div className="flex overflow-hidden rounded-control border border-line">
													{ [ 'AND', 'OR' ].map(
														( join ) => (
															<button
																key={ join }
																type="button"
																aria-pressed={
																	values.join ===
																	join
																}
																onClick={ () =>
																	setFieldValue(
																		'join',
																		join
																	)
																}
																className={ `px-3 py-1.5 text-12 font-semibold ${
																	values.join ===
																	join
																		? 'bg-primary text-white'
																		: 'bg-surface text-muted'
																}` }
															>
																{ join }
															</button>
														)
													) }
												</div>
											</div>
										</>
									) }
								</FieldArray>
							</Card>

							<Card
								step="4"
								title={ __(
									'Notification',
									'wc-low-stock-alert'
								) }
								subtitle={ __(
									'Where this rule’s alerts are delivered.',
									'wc-low-stock-alert'
								) }
							>
								<div className="mb-4 flex flex-col gap-2.5">
									{ channels.map( ( channel ) => {
										const checked =
											values.channels.includes(
												channel.id
											);
										const locked = ! channel.available;

										return (
											<label
												key={ channel.id }
												htmlFor={ `lsaw-channel-${ channel.id }` }
												className={ `flex items-center gap-3 rounded-control border p-3 ${
													checked
														? 'border-primary bg-tint-weak'
														: 'border-line bg-surface'
												} ${
													locked ? 'opacity-70' : ''
												}` }
											>
												<input
													id={ `lsaw-channel-${ channel.id }` }
													type="checkbox"
													checked={ checked }
													disabled={ locked }
													onChange={ () =>
														setFieldValue(
															'channels',
															checked
																? values.channels.filter(
																		( c ) =>
																			c !==
																			channel.id
																  )
																: [
																		...values.channels,
																		channel.id,
																  ]
														)
													}
												/>
												<span className="min-w-0 flex-1">
													<span className="block text-12.5 font-medium text-ink">
														{ channel.label }
													</span>
													<span className="block text-11.5 text-muted">
														{ locked
															? __(
																	'Activate its add-on to use this channel.',
																	'wc-low-stock-alert'
															  )
															: __(
																	'Delivered as soon as the rule fires.',
																	'wc-low-stock-alert'
															  ) }
													</span>
												</span>
												{ 'email' !== channel.id && (
													<AddonBadge />
												) }
											</label>
										);
									} ) }
								</div>
								<FieldError
									name="channels"
									id="lsaw-channels-error"
								/>

								<div className="mb-1.5 flex items-center gap-2">
									<span className="lsaw-input-title">
										{ __(
											'Recipients',
											'wc-low-stock-alert'
										) }
									</span>
									{ ! proActive && <ProBadge /> }
								</div>

								{ proActive ? (
									<FieldArray name="recipients">
										{ ( { push, remove } ) => (
											<>
												<div className="flex flex-col gap-2">
													{ values.recipients.map(
														(
															recipient,
															index
														) => (
															// eslint-disable-next-line react/no-array-index-key
															<div
																key={ index }
																className="flex items-center gap-2"
															>
																<label
																	htmlFor={ `lsaw-rcpt-type-${ index }` }
																	className="sr-only"
																>
																	{ __(
																		'Recipient type',
																		'wc-low-stock-alert'
																	) }
																</label>
																<select
																	id={ `lsaw-rcpt-type-${ index }` }
																	value={
																		recipient.type
																	}
																	onChange={ (
																		e
																	) =>
																		setFieldValue(
																			`recipients.${ index }.type`,
																			e
																				.target
																				.value
																		)
																	}
																	className="lsaw-control"
																>
																	<option value="email">
																		{ __(
																			'Email',
																			'wc-low-stock-alert'
																		) }
																	</option>
																	<option value="role">
																		{ __(
																			'Role',
																			'wc-low-stock-alert'
																		) }
																	</option>
																</select>

																<label
																	htmlFor={ `lsaw-rcpt-val-${ index }` }
																	className="sr-only"
																>
																	{ __(
																		'Recipient',
																		'wc-low-stock-alert'
																	) }
																</label>
																{ 'role' ===
																recipient.type ? (
																	<select
																		id={ `lsaw-rcpt-val-${ index }` }
																		value={
																			recipient.value
																		}
																		onChange={ (
																			e
																		) =>
																			setFieldValue(
																				`recipients.${ index }.value`,
																				e
																					.target
																					.value
																			)
																		}
																		className="lsaw-control flex-1"
																	>
																		<option value="">
																			{ __(
																				'Choose a role…',
																				'wc-low-stock-alert'
																			) }
																		</option>
																		{ Object.entries(
																			roleLabels ||
																				{}
																		).map(
																			( [
																				slug,
																				label,
																			] ) => (
																				<option
																					key={
																						slug
																					}
																					value={
																						slug
																					}
																				>
																					{
																						label
																					}
																				</option>
																			)
																		) }
																	</select>
																) : (
																	<input
																		id={ `lsaw-rcpt-val-${ index }` }
																		type="email"
																		value={
																			recipient.value
																		}
																		placeholder="ops@store.com"
																		onChange={ (
																			e
																		) =>
																			setFieldValue(
																				`recipients.${ index }.value`,
																				e
																					.target
																					.value
																			)
																		}
																		className="lsaw-control flex-1"
																	/>
																) }

																<Button
																	className="lsaw-btn--ghost lsaw-btn--sm"
																	icon={
																		<LuTrash2
																			size={
																				13
																			}
																		/>
																	}
																	ariaLabel={ __(
																		'Remove recipient',
																		'wc-low-stock-alert'
																	) }
																	onClick={ () =>
																		remove(
																			index
																		)
																	}
																/>
															</div>
														)
													) }
												</div>

												<Button
													className="lsaw-btn--secondary mt-2"
													icon={
														<LuPlus size={ 13 } />
													}
													label={ __(
														'Add recipient',
														'wc-low-stock-alert'
													) }
													onClick={ () =>
														push( {
															type: 'email',
															value: '',
														} )
													}
												/>

												<span className="lsaw-fine-print mt-2 block">
													{ __(
														'Roles resolve to their current users at send time, so staff changes need no edit here.',
														'wc-low-stock-alert'
													) }
												</span>
											</>
										) }
									</FieldArray>
								) : (
									<>
										<p className="m-0 mb-2 text-11.5 leading-relaxed text-muted">
											{ __(
												'Free sends every rule to your global recipients. Pro lets each rule notify different people.',
												'wc-low-stock-alert'
											) }
										</p>
										<fieldset
											disabled
											aria-hidden="true"
											className="m-0 border-0 p-0 opacity-70"
										>
											<input
												className="lsaw-input"
												value={ __(
													'Global recipients',
													'wc-low-stock-alert'
												) }
												readOnly
											/>
										</fieldset>
									</>
								) }
							</Card>

							<div className="lsaw-panel">
								<button
									type="button"
									onClick={ () =>
										setAdvancedOpen( ( open ) => ! open )
									}
									aria-expanded={ advancedOpen }
									className="flex w-full items-center justify-between gap-3 border-0 bg-transparent p-0 text-left"
								>
									<span>
										<span className="lsaw-section-title block">
											{ __(
												'5 · Advanced options',
												'wc-low-stock-alert'
											) }
										</span>
										<span className="lsaw-section-sub block">
											{ __(
												'Duplicate prevention, cooldown, frequency. Sensible defaults already applied.',
												'wc-low-stock-alert'
											) }
										</span>
									</span>
									<span className="whitespace-nowrap text-12.5 font-semibold text-primary-ink">
										{ advancedOpen
											? __( 'Hide', 'wc-low-stock-alert' )
											: __(
													'Show',
													'wc-low-stock-alert'
											  ) }
									</span>
								</button>

								{ advancedOpen && (
									<div className="mt-4 flex flex-col gap-4 border-t border-line pt-4">
										<div className="flex items-start gap-3">
											<Switch
												checked={
													values.prevent_duplicates
												}
												onChange={ ( v ) =>
													setFieldValue(
														'prevent_duplicates',
														v
													)
												}
												label={ __(
													'Prevent duplicate alerts',
													'wc-low-stock-alert'
												) }
											/>
											<span>
												<span className="block text-12.5 font-medium text-ink">
													{ __(
														'Prevent duplicate alerts',
														'wc-low-stock-alert'
													) }
												</span>
												<span className="block text-11.5 text-muted">
													{ __(
														'Only alert when the stock state changes, not on every save.',
														'wc-low-stock-alert'
													) }
												</span>
											</span>
										</div>

										<div>
											<label
												htmlFor="lsaw-rule-cooldown"
												className="lsaw-input-title mb-1.5 block"
											>
												{ __(
													'Cooldown period',
													'wc-low-stock-alert'
												) }
											</label>
											<select
												id="lsaw-rule-cooldown"
												value={ values.cooldown }
												onChange={ ( e ) =>
													setFieldValue(
														'cooldown',
														Number( e.target.value )
													)
												}
												className="lsaw-control min-w-[200px]"
											>
												{ cooldownOptions().map(
													( option ) => (
														<option
															key={ option.value }
															value={
																option.value
															}
														>
															{ option.label }
														</option>
													)
												) }
											</select>
											<span className="lsaw-fine-print mt-1.5 block">
												{ __(
													'Minimum gap between two alerts for the same product.',
													'wc-low-stock-alert'
												) }
											</span>
										</div>

										<div>
											<label
												htmlFor="lsaw-rule-frequency"
												className="lsaw-input-title mb-1.5 block"
											>
												{ __(
													'Notification frequency',
													'wc-low-stock-alert'
												) }
											</label>
											<select
												id="lsaw-rule-frequency"
												value={ values.frequency }
												onChange={ ( e ) =>
													setFieldValue(
														'frequency',
														e.target.value
													)
												}
												className="lsaw-control min-w-[200px]"
											>
												<option value="instant">
													{ __(
														'Immediately',
														'wc-low-stock-alert'
													) }
												</option>
												<option value="daily">
													{ __(
														'Daily digest',
														'wc-low-stock-alert'
													) }
												</option>
												<option value="weekly">
													{ __(
														'Weekly digest',
														'wc-low-stock-alert'
													) }
												</option>
											</select>
										</div>
									</div>
								) }
							</div>

							<div className="flex justify-end gap-2.5">
								<Button
									className="lsaw-btn--ghost"
									label={ __(
										'Cancel',
										'wc-low-stock-alert'
									) }
									onClick={ () => go( '/rules' ) }
								/>
								<Button
									type="submit"
									className="lsaw-btn--primary"
									label={ __(
										'Save rule',
										'wc-low-stock-alert'
									) }
									loadingLabel={ __(
										'Saving…',
										'wc-low-stock-alert'
									) }
									isLoading={ saving || isSubmitting }
									isDisabled={ ! dirty || isSubmitting }
									onClick={ async () => {
										// Re-run validation on submit and fire ONE summary
										// toast — the inline FieldErrors already say where.
										const found = await validateForm();

										if ( Object.keys( found ).length ) {
											setTouched(
												Object.keys( found ).reduce(
													( acc, key ) => ( {
														...acc,
														[ key ]: true,
													} ),
													{}
												)
											);
											dispatch(
												showNotification( {
													type: 'error',
													message: __(
														'Check the highlighted fields.',
														'wc-low-stock-alert'
													),
												} )
											);
										}
									} }
								/>
							</div>
						</div>

						<aside className="lsaw-panel xl:sticky xl:top-6">
							<h3 className="mb-3 mt-0 text-13 font-semibold text-ink">
								{ __( 'Rule summary', 'wc-low-stock-alert' ) }
							</h3>
							<div className="flex flex-col gap-3">
								{ [
									[
										__( 'Scope', 'wc-low-stock-alert' ),
										SCOPES().find(
											( s ) =>
												s.value === values.scope_type
										)?.label,
									],
									[
										__( 'Condition', 'wc-low-stock-alert' ),
										conditionSummary( values ),
									],
									[
										__( 'Channel', 'wc-low-stock-alert' ),
										values.channels
											.map( ( id ) => channelLabel( id ) )
											.join( ', ' ),
									],
									[
										__(
											'Recipients',
											'wc-low-stock-alert'
										),
										values.recipients.length
											? values.recipients
													.map( ( r ) => r.value )
													.join( ', ' )
											: __(
													'Global recipients',
													'wc-low-stock-alert'
											  ),
									],
									[
										__( 'Cooldown', 'wc-low-stock-alert' ),
										cooldownOptions().find(
											( c ) =>
												c.value ===
												Number( values.cooldown )
										)?.label,
									],
								].map( ( [ label, value ] ) => (
									<div
										key={ label }
										className="flex flex-col gap-0.5 border-b border-rule pb-3 last:border-b-0"
									>
										<span className="text-10.5 font-semibold uppercase tracking-caps text-muted">
											{ label }
										</span>
										<span className="break-words text-12.5 font-medium text-ink">
											{ value || '—' }
										</span>
									</div>
								) ) }
							</div>
							{ existing?.matched_products > 0 && (
								<p className="lsaw-fine-print mb-0 mt-3.5">
									{ sprintf(
										/* translators: %d: approximate number of products. */
										_n(
											'Roughly %d product currently matches this rule’s scope.',
											'Roughly %d products currently match this rule’s scope.',
											existing.matched_products,
											'wc-low-stock-alert'
										),
										existing.matched_products
									) }
								</p>
							) }
						</aside>
					</div>
				</Form>
			) }
		</Formik>
	);
};

RuleEditPage.displayName = 'RuleEditPage';

export default RuleEditPage;
