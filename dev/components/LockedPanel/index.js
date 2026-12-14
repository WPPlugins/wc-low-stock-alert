import React from 'react';
import { __ } from '@wordpress/i18n';
import { LuLock, LuArrowRight } from 'react-icons/lu';
import Button from '@Components/Button';
import ProBadge from '@Components/ProBadge';
import { goPricing } from '../../router';

/**
 * Wrapper for a Pro feature the current build cannot run: shows what the
 * feature looks like, inert, with an upgrade path.
 *
 * The preview is wrapped in `<fieldset disabled>` rather than being styled to
 * look disabled. That natively disables every control inside it, drops them all
 * from the tab order, and stops them submitting — so the lock holds for keyboard
 * and assistive-tech users, not just visually. It is also decorative, hence
 * `aria-hidden`: the title, description and note already say what the feature
 * does, and reading out a dozen dead inputs would only add noise.
 *
 * This is presentation only. No preview here talks to the REST API, so an
 * unlicensed build ships no Pro behaviour — only a picture of it.
 */
const LockedPanel = ( { title, description, note, children } ) => (
	<div className="lsaw-panel lsaw-locked">
		<div className="mb-1 flex items-center gap-2">
			<LuLock size={ 15 } className="shrink-0 text-muted-2" />
			<h3 className="lsaw-section-title">{ title }</h3>
			<ProBadge />
		</div>

		{ description && (
			<p className="lsaw-section-sub mb-4 max-w-[62ch]">
				{ description }
			</p>
		) }

		{ children && (
			<fieldset
				disabled
				aria-hidden="true"
				className="lsaw-locked__preview m-0 min-w-0 border-0 p-0"
			>
				{ children }
			</fieldset>
		) }

		<div className="mt-5 flex flex-wrap items-center gap-3 border-t border-rule pt-4">
			{ /*
			 * The shared Button rather than a hand-rolled <a>: this one used to
			 * carry its own padding, radius, font size and an inline copy of
			 * the Pro gradient, so the upgrade CTA inside a locked card was a
			 * different height and a different shade from the identical CTA in
			 * the app header.
			 *
			 * It opens the in-app pricing screen rather than the marketing
			 * site, so the merchant reading about a locked feature can compare
			 * tiers and come straight back to it.
			 */ }
			<Button
				className="lsaw-btn--upgrade"
				label={ __( 'Upgrade to Pro', 'wc-low-stock-alert' ) }
				icon={ <LuArrowRight size={ 14 } /> }
				iconPosition="right"
				onClick={ goPricing }
			/>

			{ note && (
				<span className="lsaw-fine-print max-w-[46ch]">{ note }</span>
			) }
		</div>
	</div>
);

LockedPanel.displayName = 'LockedPanel';

export default LockedPanel;
