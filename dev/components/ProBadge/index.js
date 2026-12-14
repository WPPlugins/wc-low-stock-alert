import React from 'react';
import { __ } from '@wordpress/i18n';
import { twMerge } from 'tailwind-merge';

/**
 * The "PRO" chip. Marks a feature that belongs to the paid tier — used in the
 * settings nav rail and inline after a locked card's title.
 *
 * Deliberately off the plugin's own palette: the violet→indigo gradient reads
 * as a separate, premium tier rather than as another piece of admin chrome.
 * The gradient itself lives in `--lsaw-pro-gradient` and is applied by
 * `.lsaw-pro-badge`. It used to be an inline `style` here AND an inline style
 * in LockedPanel AND a third copy in the SCSS button variant — three places to
 * edit, which is three chances for the Pro tier to stop looking like one
 * thing.
 */
const ProBadge = ( { className = '' } ) => (
	<span className={ twMerge( 'lsaw-pro-badge', className ) }>
		{ __( 'Pro', 'wc-low-stock-alert' ) }
	</span>
);

ProBadge.displayName = 'ProBadge';

export default ProBadge;
