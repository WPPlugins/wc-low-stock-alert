import React, { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { __, _n, sprintf } from '@wordpress/i18n';
import { LuPlus, LuTrash2, LuSend, LuTriangleAlert } from 'react-icons/lu';
import { fetchRoles, sendTestEmail } from '@Redux/Slices/rolesSlice/rolesSlice';
import {
	fetchSettings,
	saveSettings,
} from '@Redux/Slices/settingsSlice/settingsSlice';
import Button from '@Components/Button';
import ProBadge from '@Components/ProBadge';
import RolePicker from '@Components/RolePicker';
import { proActive } from '@Utils/helper';

const FREE_RECIPIENT_LIMIT = 2;

/** Stable identity for a slug→bool role map: the enabled slugs, sorted. */
const enabledSlugs = ( map ) =>
	Object.keys( map || {} )
		.filter( ( slug ) => map[ slug ] )
		.sort()
		.join( ',' );

/**
 * Who gets alerted, and what the message looks like.
 *
 * Roles are the preferred way to address people: they resolve to their current
 * users at send time, so a new hire is covered without anyone editing a rule.
 * The helper text says so, because a list of addresses looks more obvious and
 * is the wrong default.
 */
const NotificationsPage = () => {
	const dispatch = useDispatch();
	const {
		items: roles,
		reach,
		status,
		sending,
	} = useSelector( ( state ) => state.roles );
	const settings = useSelector( ( state ) => state.settings.data );
	const saving = useSelector( ( state ) => state.settings.saving );

	// The preview fills the saved templates with a sample product.
	const sample = {
		'{product_name}': __( 'Running Shoes — Size 9', 'wc-low-stock-alert' ),
		'{sku}': 'RS-09-BLK',
		'{stock}': '1',
		'{threshold}': '2',
		'{alert_type}': __( 'Low stock', 'wc-low-stock-alert' ),
		'{rule_name}': __( 'Global fallback', 'wc-low-stock-alert' ),
	};
	const fill = ( template ) =>
		String( template || '' ).replace(
			/\{[a-z_]+\}/g,
			( token ) => sample[ token ] ?? token
		);

	const [ recipients, setRecipients ] = useState(
		settings.general.default_recipients || []
	);
	const [ roleState, setRoleState ] = useState( settings.roles || {} );

	/**
	 * The last payload we sent, so the save response can be told apart from a
	 * change made anywhere else. `saveSettings` echoes the stored settings back
	 * and the reducer hands us a fresh array every time, which would otherwise
	 * re-seed the fields the user is still working in.
	 *
	 * @type {React.MutableRefObject<{signature: string, emails: string[]}|null>}
	 */
	const lastSent = useRef( null );

	const [ pickerOpen, setPickerOpen ] = useState( false );

	useEffect( () => {
		dispatch( fetchRoles() );
		dispatch( fetchSettings() );
	}, [ dispatch ] );

	useEffect( () => {
		const incoming = settings.general.default_recipients || [];
		const sent = lastSent.current;

		/*
		 * Only a list we did NOT send may replace local state. Re-seeding from
		 * our own echo drops the blank row "Add recipient" just created — and a
		 * blank row is filtered out of the next save, which is how removing one
		 * address used to wipe the whole list.
		 */
		const isOwnEcho =
			sent &&
			sent.emails.length === incoming.length &&
			sent.emails.every( ( email, i ) => email === incoming[ i ] );

		if ( ! isOwnEcho ) {
			setRecipients( incoming );
		}
	}, [ settings.general.default_recipients ] );

	useEffect( () => {
		const incoming = settings.roles || {};
		const sent = lastSent.current;

		// Same echo problem as the recipients above: toggling two roles in
		// quick succession would let the first response undo the second.
		// Only the enabled slugs carry meaning, so that is what is compared.
		if (
			! sent ||
			enabledSlugs( sent.roles ) !== enabledSlugs( incoming )
		) {
			setRoleState( incoming );
		}
	}, [ settings.roles ] );

	const atLimit = ! proActive && recipients.length >= FREE_RECIPIENT_LIMIT;

	/*
	 * The panel lists what you notify, not what exists. `roleState` is the
	 * stored slug→bool map and stays the source of truth, so nothing about the
	 * option shape or the resolver changes — the screen just stopped rendering
	 * a row per installed role.
	 */
	const selectedRoles = roles.filter(
		( role ) => roleState[ role.slug ] && ! role.pro_locked
	);
	const lockedCount = roles.filter( ( role ) => role.pro_locked ).length;

	const persist = ( nextRecipients, nextRoles ) => {
		// Blank rows are a UI affordance, not an address: they never reach the
		// server, but they must survive in local state.
		const emails = nextRecipients.filter( ( email ) => email.trim() );
		const payload = {
			general: { default_recipients: emails },
			roles: nextRoles,
		};
		const signature = JSON.stringify( payload );

		// A role toggle re-sends the recipient list untouched, and an input
		// blur re-sends it again on the way to another control. Dropping the
		// identical write keeps two saves from racing, where the slower
		// response would reinstate the row that had just been removed.
		if ( lastSent.current && signature === lastSent.current.signature ) {
			return;
		}

		lastSent.current = { signature, emails, roles: nextRoles };

		// `reach` is computed server-side from these very settings, so refresh
		// it once the write lands rather than trying to predict the new count
		// from role user totals the browser cannot de-duplicate.
		dispatch( saveSettings( payload ) ).then( () =>
			dispatch( fetchRoles() )
		);
	};

	const setRoleEnabled = ( slug, enabled ) => {
		const next = { ...roleState, [ slug ]: enabled };
		setRoleState( next );
		persist( recipients, next );
	};

	return (
		<div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[1.4fr_1fr]">
			<div className="flex flex-col gap-4">
				<div className="lsaw-panel">
					<h2 className="lsaw-section-title">
						{ __( 'Recipients by role', 'wc-low-stock-alert' ) }
					</h2>
					<p className="lsaw-section-sub mb-4">
						{ __(
							'Alerts follow roles, so new staff are covered automatically.',
							'wc-low-stock-alert'
						) }
					</p>

					{ 'loading' === status ? (
						<div className="flex flex-col gap-2.5">
							{ [ 1, 2, 3 ].map( ( n ) => (
								<div key={ n } className="lsaw-skeleton" />
							) ) }
						</div>
					) : (
						<>
							{ selectedRoles.length > 0 ? (
								<div className="flex flex-col gap-2.5">
									{ selectedRoles.map( ( role ) => (
										<div
											key={ role.slug }
											className="flex items-center gap-3 rounded-control border border-line p-3"
										>
											<span className="min-w-0 flex-1">
												<span className="block text-12.5 font-medium text-ink">
													{ role.label }
												</span>
												<span className="block text-11.5 text-muted">
													{ sprintf(
														/* translators: %d: number of users in the role. */
														_n(
															'%d user',
															'%d users',
															role.user_count,
															'wc-low-stock-alert'
														),
														role.user_count
													) }
													{ role.capped &&
														sprintf(
															/* translators: %d: how many of the role's users are alerted. */
															__(
																'· only the first %d are alerted',
																'wc-low-stock-alert'
															),
															200
														) }
												</span>
											</span>
											{ role.capped && (
												<LuTriangleAlert
													size={ 14 }
													className="text-muted"
													aria-hidden="true"
												/>
											) }
											<span className="text-12 text-muted">
												{ __(
													'Email',
													'wc-low-stock-alert'
												) }
											</span>
											<Button
												className="lsaw-btn--icon lsaw-btn--icon-danger"
												icon={
													<LuTrash2 size={ 14 } />
												}
												ariaLabel={ sprintf(
													/* translators: %s: role name. */
													__(
														'Stop notifying %s',
														'wc-low-stock-alert'
													),
													role.label
												) }
												onClick={ () =>
													setRoleEnabled(
														role.slug,
														false
													)
												}
											/>
										</div>
									) ) }
								</div>
							) : (
								<p className="lsaw-notice">
									{ recipients.some( ( email ) =>
										email.trim()
									)
										? __(
												'No roles selected. Alerts go only to your extra recipients.',
												'wc-low-stock-alert'
										  )
										: __(
												'No roles selected.',
												'wc-low-stock-alert'
										  ) }
								</p>
							) }

							<div className="relative mt-3 flex items-center gap-2.5">
								<Button
									className="lsaw-btn--secondary"
									icon={ <LuPlus size={ 13 } /> }
									label={ __(
										'Add role',
										'wc-low-stock-alert'
									) }
									onClick={ () =>
										setPickerOpen( ( open ) => ! open )
									}
								/>
								{ ! proActive && lockedCount > 0 && (
									<ProBadge />
								) }

								{ pickerOpen && (
									<RolePicker
										roles={ roles }
										onSelect={ ( role ) =>
											setRoleEnabled( role.slug, true )
										}
										onClose={ () => setPickerOpen( false ) }
									/>
								) }
							</div>

							<p className="lsaw-fine-print mt-3">
								{ reach.fallback
									? __(
											'Nothing is configured yet, so alerts fall back to your site admin email.',
											'wc-low-stock-alert'
									  )
									: sprintf(
											/* translators: %d: number of people alerted. */
											_n(
												'These settings reach %d person.',
												'These settings reach %d people.',
												reach.count,
												'wc-low-stock-alert'
											),
											reach.count
									  ) }
								{ reach.emails.length > 0 &&
									reach.count <= 3 && (
										<span className="ml-1 text-muted">
											{ reach.emails.join( ', ' ) }
										</span>
									) }
							</p>
						</>
					) }
				</div>

				<div className="lsaw-panel">
					<h2 className="lsaw-section-title">
						{ __( 'Extra recipients', 'wc-low-stock-alert' ) }
					</h2>
					<p className="lsaw-section-sub mb-2.5">
						{ __(
							'Anyone outside a WordPress role — a supplier, a shared inbox.',
							'wc-low-stock-alert'
						) }
					</p>
					<p className="mb-3.5 mt-0 text-11.5 font-medium text-muted">
						{ proActive
							? sprintf(
									/* translators: %d: number of recipients. */
									_n(
										'%d recipient · unlimited on Pro',
										'%d recipients · unlimited on Pro',
										recipients.length,
										'wc-low-stock-alert'
									),
									recipients.length
							  )
							: sprintf(
									/* translators: 1: recipients used, 2: the free limit. */
									__(
										'%1$d of %2$d used on Free — Pro removes the limit',
										'wc-low-stock-alert'
									),
									recipients.length,
									FREE_RECIPIENT_LIMIT
							  ) }
					</p>

					{ recipients.map( ( email, index ) => (
						// eslint-disable-next-line react/no-array-index-key
						<div
							key={ index }
							className="mb-2.5 flex items-center gap-2"
						>
							<label
								htmlFor={ `lsaw-recipient-${ index }` }
								className="sr-only"
							>
								{ __(
									'Recipient email',
									'wc-low-stock-alert'
								) }
							</label>
							<input
								id={ `lsaw-recipient-${ index }` }
								type="email"
								value={ email }
								onChange={ ( e ) => {
									const next = [ ...recipients ];
									next[ index ] = e.target.value;
									setRecipients( next );
								} }
								onBlur={ () =>
									persist( recipients, roleState )
								}
								className="lsaw-input"
							/>
							<Button
								className="lsaw-btn--icon lsaw-btn--icon-danger"
								icon={ <LuTrash2 size={ 14 } /> }
								ariaLabel={ __(
									'Remove recipient',
									'wc-low-stock-alert'
								) }
								// Keep focus where it is, so the field being
								// removed never fires its onBlur save with the
								// pre-delete list.
								onMouseDown={ ( e ) => e.preventDefault() }
								onClick={ () => {
									const next = recipients.filter(
										( _, i ) => i !== index
									);
									setRecipients( next );
									persist( next, roleState );
								} }
							/>
						</div>
					) ) }

					<div className="flex items-center gap-2.5">
						<Button
							className="lsaw-btn--secondary"
							icon={ <LuPlus size={ 13 } /> }
							label={ __(
								'Add recipient',
								'wc-low-stock-alert'
							) }
							isDisabled={ atLimit }
							onClick={ () =>
								setRecipients( [ ...recipients, '' ] )
							}
						/>
						{ ! proActive && <ProBadge /> }
						{ saving && (
							<span className="lsaw-fine-print">
								{ __( 'Saving…', 'wc-low-stock-alert' ) }
							</span>
						) }
					</div>
				</div>
			</div>

			<div className="lsaw-panel">
				<h2 className="lsaw-section-title">
					{ __( 'Email preview', 'wc-low-stock-alert' ) }
				</h2>
				<p className="lsaw-section-sub mb-3.5">
					{ __(
						'Inherits your store’s WooCommerce email branding.',
						'wc-low-stock-alert'
					) }
				</p>

				<div className="overflow-x-auto rounded-card border border-line">
					<div className="bg-primary px-4 py-3.5 text-13 font-semibold text-white">
						{ fill(
							settings.email?.subject ||
								'{alert_type}: {product_name}'
						) }
					</div>
					<div className="p-4 text-12.5 leading-relaxed text-ink">
						<p className="mb-3 mt-0">
							{ fill(
								settings.email?.message ||
									'{product_name} is down to {stock} units.'
							) }
						</p>
						<div className="rounded-control border border-line bg-surface-2 p-3 text-12 text-muted">
							<div className="flex justify-between py-0.5">
								<span>
									{ __( 'SKU', 'wc-low-stock-alert' ) }
								</span>
								<span className="lsaw-mono text-ink">
									RS-09-BLK
								</span>
							</div>
							<div className="flex justify-between py-0.5">
								<span>
									{ __( 'Stock', 'wc-low-stock-alert' ) }
								</span>
								<span className="text-ink">1</span>
							</div>
							<div className="flex justify-between py-0.5">
								<span>
									{ __( 'Threshold', 'wc-low-stock-alert' ) }
								</span>
								<span className="text-ink">2</span>
							</div>
						</div>
						<p className="mb-0 mt-3">
							<span className="inline-block rounded-control bg-primary px-3 py-1.5 text-12 font-semibold text-white">
								{ __(
									'Edit product stock',
									'wc-low-stock-alert'
								) }
							</span>
						</p>
					</div>
				</div>

				<Button
					className="lsaw-btn--ghost mt-3.5"
					icon={ <LuSend size={ 14 } /> }
					label={ __( 'Send test email', 'wc-low-stock-alert' ) }
					loadingLabel={ __( 'Sending…', 'wc-low-stock-alert' ) }
					isLoading={ sending }
					onClick={ () => dispatch( sendTestEmail( '' ) ) }
				/>
				<span className="lsaw-fine-print mt-2 block">
					{ __(
						'Sends to your own account, and records the attempt in the logs.',
						'wc-low-stock-alert'
					) }
				</span>
			</div>
		</div>
	);
};

NotificationsPage.displayName = 'NotificationsPage';

export default NotificationsPage;
