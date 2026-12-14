import React from 'react';
import { __ } from '@wordpress/i18n';
import { LuKeyRound, LuArrowRight, LuExternalLink } from 'react-icons/lu';
import { readLicense } from '@Utils/license';
import Button from '@Components/Button';
import { goPricing } from '../../router';

/** One label/value line in the active-license summary. */
const Row = ( { label, children } ) => (
	<div className="flex items-center justify-between border-t border-rule py-2 first:border-t-0">
		<span className="text-13 text-muted">{ label }</span>
		<span className="text-13 font-medium text-ink">{ children }</span>
	</div>
);

/**
 * License state, rendered at the foot of the settings screen. The header's
 * "Activate license" action routes here and scrolls to `#lsaw-license`.
 *
 * Read-only by design: activation, deactivation, billing and subscriptions
 * live on the Freemius SDK's own screens, which this panel links to. See
 * @Utils/license.
 */
const LicensePanel = () => {
	const license = readLicense();
	const active = license.status === 'active';

	return (
		<div id="lsaw-license" className="lsaw-panel">
			<div className="mb-4 flex items-center justify-between gap-3 border-b border-rule pb-3">
				<div className="flex items-center gap-2">
					<LuKeyRound size={ 16 } className="text-muted-2" />
					<h3 className="lsaw-section-title">
						{ __( 'License', 'wc-low-stock-alert' ) }
					</h3>
				</div>
				<span
					className={ `lsaw-badge uppercase tracking-caps ${
						active ? 'lsaw-badge--sent' : 'lsaw-badge--pending'
					}` }
				>
					<span
						aria-hidden="true"
						className={ `mr-1.5 h-1.5 w-1.5 rounded-pill ${
							active ? 'bg-success-ink' : 'bg-muted-2'
						}` }
					/>
					{ active
						? __( 'Active', 'wc-low-stock-alert' )
						: __( 'Inactive', 'wc-low-stock-alert' ) }
				</span>
			</div>

			{ active ? (
				<>
					<div className="mb-4">
						<Row label={ __( 'Key', 'wc-low-stock-alert' ) }>
							{ license.key || '—' }
						</Row>
						{ license.plan && (
							<Row label={ __( 'Plan', 'wc-low-stock-alert' ) }>
								{ license.plan }
							</Row>
						) }
						<Row label={ __( 'Expires', 'wc-low-stock-alert' ) }>
							{ license.expires
								? String( license.expires ).split( ' ' )[ 0 ]
								: __( 'Never', 'wc-low-stock-alert' ) }
						</Row>
						{ license.limit !== '' && (
							<Row label={ __( 'Sites', 'wc-low-stock-alert' ) }>
								{ `${ license.sites || 0 } / ${
									license.limit
								}` }
							</Row>
						) }
					</div>

					{ license.accountUrl ? (
						<Button
							type="link"
							link={ license.accountUrl }
							label={ __(
								'Manage license and billing',
								'wc-low-stock-alert'
							) }
							icon={ <LuExternalLink size={ 14 } /> }
							iconPosition="right"
							className="lsaw-btn--primary"
						/>
					) : (
						<p className="m-0 text-13 text-muted">
							{ __(
								'A site administrator can manage this license from the Account page.',
								'wc-low-stock-alert'
							) }
						</p>
					) }
				</>
			) : (
				<>
					<p className="m-0 mb-4 max-w-[62ch] text-13 leading-relaxed text-muted">
						{ license.activateUrl
							? __(
									'Activate the license key from your purchase email to unlock Pro features, automatic updates and priority support.',
									'wc-low-stock-alert'
							  )
							: __(
									'After buying Pro, a site administrator installs the Pro plugin from the purchase email and activates its license key here.',
									'wc-low-stock-alert'
							  ) }
					</p>

					<div className="flex items-center gap-3">
						{ license.activateUrl && (
							<Button
								type="link"
								link={ license.activateUrl }
								label={ __(
									'Activate license',
									'wc-low-stock-alert'
								) }
								className="lsaw-btn--primary"
							/>
						) }
						{ /*
						 * Someone with no key is being asked to buy one, so
						 * this goes to the in-app pricing screen rather than
						 * straight out to a checkout: they get to see what
						 * the tiers cover before they are asked for a card.
						 */ }
						<button
							type="button"
							onClick={ goPricing }
							className="inline-flex items-center gap-1 bg-transparent text-13 font-medium text-primary-ink hover:underline"
						>
							{ __(
								'See plans and pricing',
								'wc-low-stock-alert'
							) }
							<LuArrowRight size={ 13 } />
						</button>
					</div>
				</>
			) }
		</div>
	);
};

LicensePanel.displayName = 'LicensePanel';

export default LicensePanel;
