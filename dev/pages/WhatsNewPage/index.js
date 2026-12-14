import React from 'react';
import { __, sprintf } from '@wordpress/i18n';
import { LuArrowLeft } from 'react-icons/lu';
import { version } from '@Utils/helper';
import Button from '@Components/Button';

/**
 * Release history. Curated rather than derived from code, so each version can
 * tell its own story — keep this in step with the `== Changelog ==` section of
 * readme.txt when you ship.
 *
 * `type` drives the badge: new | improve | fix | dev.
 */
const CHANGELOG = [
	{
		version: '3.0.0',
		current: true,
		entries: [
			{
				type: 'new',
				text: __(
					'Alert rules — scope a rule to products, categories, tags or variations, build conditions with AND/OR, and order rules by priority. The first rule that matches wins.',
					'wc-low-stock-alert'
				),
			},
			{
				type: 'new',
				text: __(
					'A dashboard with low-stock and out-of-stock counts, a 7/30/90-day alert chart, your most-alerted products and the latest notifications.',
					'wc-low-stock-alert'
				),
			},
			{
				type: 'new',
				text: __(
					'Notification logs — every delivery attempt recorded with product, rule, channel, recipient and status, with filtering, retry and CSV export.',
					'wc-low-stock-alert'
				),
			},
			{
				type: 'new',
				text: __(
					'A Products screen for editing per-product thresholds in bulk and muting products you no longer restock.',
					'wc-low-stock-alert'
				),
			},
			{
				type: 'new',
				text: __(
					'Add-ons for Slack, Discord, Twilio SMS, Webhooks, Custom Webhook Events and Reports & Analytics.',
					'wc-low-stock-alert'
				),
			},
			{
				type: 'new',
				text: __(
					'Per-rule channels, recipients and cooldown windows, so one rule can page you on Slack while another emails the warehouse.',
					'wc-low-stock-alert'
				),
			},
			{
				type: 'new',
				text: __(
					'Light and dark admin themes, remembered per user, and log retention that prunes itself daily.',
					'wc-low-stock-alert'
				),
			},
			{
				type: 'improve',
				text: __(
					'Plugin screens now require the “manage WooCommerce” capability instead of “manage options”, so shop managers can use them.',
					'wc-low-stock-alert'
				),
			},
			{
				type: 'improve',
				text: __(
					'Logs are filtered and paginated on the server instead of sending 200 rows for the browser to sift through.',
					'wc-low-stock-alert'
				),
			},
			{
				type: 'fix',
				text: __(
					'Uninstalling never actually removed the plugin’s database table. Removal now works, covers options, rules and scheduled events, and keeps your data unless you have opted in to deleting it.',
					'wc-low-stock-alert'
				),
			},
			{
				type: 'dev',
				text: __(
					'Rebuilt on a layered architecture with an autoloader and one service registry; new extension points: lsaw_register_channels, lsaw_register_addons, lsaw_required_capability, lsaw_license_state, lsaw_rule_matched, lsaw_alert_logged.',
					'wc-low-stock-alert'
				),
			},
		],
	},
	{
		version: '2.0.0',
		entries: [
			{
				type: 'new',
				text: __(
					'Reliable stock detection via native WooCommerce hooks — alerts now fire on manual edits, CSV imports, POS and external API stock changes, not only orders.',
					'wc-low-stock-alert'
				),
			},
			{
				type: 'new',
				text: __(
					'Per-product thresholds, using WooCommerce’s native "Low stock amount" field.',
					'wc-low-stock-alert'
				),
			},
			{
				type: 'new',
				text: __(
					'State-change deduplication — a product that stays low no longer sends repeated emails.',
					'wc-low-stock-alert'
				),
			},
			{
				type: 'new',
				text: __(
					'Branded WooCommerce email that inherits your store’s header and footer, replacing the plain wp_mail() message.',
					'wc-low-stock-alert'
				),
			},
			{
				type: 'new',
				text: __(
					'Multiple notification recipients.',
					'wc-low-stock-alert'
				),
			},
			{
				type: 'new',
				text: __(
					'Out-of-stock and backorder alerts, alongside low stock.',
					'wc-low-stock-alert'
				),
			},
			{
				type: 'new',
				text: __(
					'High-Performance Order Storage (HPOS) compatibility declaration.',
					'wc-low-stock-alert'
				),
			},
			{
				type: 'improve',
				text: __(
					'Variation-aware product names in emails and the alert log.',
					'wc-low-stock-alert'
				),
			},
			{
				type: 'dev',
				text: __(
					'New extension hooks: lsaw_stock_change_detected, lsaw_stock_threshold, lsaw_should_send_alert, lsaw_before_send_alert, lsaw_after_alert_sent, lsaw_alert_recipients.',
					'wc-low-stock-alert'
				),
			},
		],
	},
	{
		version: '1.0.0',
		entries: [
			{
				type: 'new',
				text: __( 'Initial release.', 'wc-low-stock-alert' ),
			},
			{
				type: 'new',
				text: __( 'Email alert on low stock.', 'wc-low-stock-alert' ),
			},
			{
				type: 'new',
				text: __(
					'Global alert quantity setting.',
					'wc-low-stock-alert'
				),
			},
			{
				type: 'new',
				text: __(
					'Alert log for the last 10 alerts.',
					'wc-low-stock-alert'
				),
			},
		],
	},
];

const BADGE = {
	new: 'bg-primary text-primary-on',
	improve: 'lsaw-badge--info',
	fix: 'lsaw-badge--sent',
	dev: 'lsaw-badge--pending',
};

const BADGE_LABEL = {
	new: __( 'New', 'wc-low-stock-alert' ),
	improve: __( 'Improved', 'wc-low-stock-alert' ),
	fix: __( 'Fixed', 'wc-low-stock-alert' ),
	dev: __( 'Dev', 'wc-low-stock-alert' ),
};

/**
 * Changelog screen, reached from the app bar's "What's new" action. Rendered
 * client-side by the hash router — no page reload.
 */
const WhatsNewPage = ( { go } ) => (
	<div className="lsaw-page">
		<div className="lsaw-panel text-center">
			<h1 className="m-0 text-19 font-semibold leading-tight tracking-tight text-ink">
				{ version
					? // translators: %s is the plugin version.
					  sprintf(
							/* translators: %s: version number. */
							__(
								'What’s new in Low Stock Alert %s',
								'wc-low-stock-alert'
							),
							version
					  )
					: __(
							'What’s new in Low Stock Alert',
							'wc-low-stock-alert'
					  ) }
			</h1>
			<p className="mx-auto mt-2 max-w-md text-13 text-muted">
				{ __(
					'Every change shipped so far, newest first. Thanks for keeping the plugin up to date.',
					'wc-low-stock-alert'
				) }
			</p>
			<div className="mt-4 flex justify-center">
				<Button
					type="button"
					label={ __( 'Back to dashboard', 'wc-low-stock-alert' ) }
					icon={ <LuArrowLeft size={ 16 } /> }
					onClick={ () => go( '/' ) }
					className="lsaw-btn--secondary"
				/>
			</div>
		</div>

		{ CHANGELOG.map( ( release ) => (
			<div key={ release.version } className="lsaw-panel mt-5">
				<div className="mb-4 flex items-center gap-2 border-b border-rule pb-3">
					<h2 className="lsaw-section-title">
						{ /* translators: %s is a release number. */ }
						{ sprintf(
							/* translators: %s: version number. */
							__( 'Version %s', 'wc-low-stock-alert' ),
							release.version
						) }
					</h2>
					{ release.current && (
						<span className="lsaw-badge lsaw-badge--info uppercase tracking-caps">
							{ __( 'Installed', 'wc-low-stock-alert' ) }
						</span>
					) }
				</div>

				<ul className="m-0 flex list-none flex-col gap-3 p-0">
					{ release.entries.map( ( entry, i ) => (
						<li key={ i } className="flex items-start gap-3">
							{ /* Fixed width so every entry's text starts on the same
							    column, whatever the badge word length. */ }
							<span
								className={ `lsaw-badge mt-0.5 w-[76px] shrink-0 justify-center uppercase tracking-caps ${
									BADGE[ entry.type ] || BADGE.dev
								}` }
							>
								{ BADGE_LABEL[ entry.type ] || BADGE_LABEL.dev }
							</span>
							<span className="text-13 leading-5 text-ink">
								{ entry.text }
							</span>
						</li>
					) ) }
				</ul>
			</div>
		) ) }
	</div>
);

WhatsNewPage.displayName = 'WhatsNewPage';

export default WhatsNewPage;
