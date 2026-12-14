import React from 'react';
import { __ } from '@wordpress/i18n';
import { twMerge } from 'tailwind-merge';

/**
 * The teal "ADDON" chip.
 *
 * Deliberately a third visual language, distinct from both the brand blue and
 * the PRO gradient: Pro is a licence tier, an add-on is a separately licensed
 * module, and conflating the two colours confuses what the user has to buy.
 */
const AddonBadge = ( { className = '' } ) => (
	<span className={ twMerge( 'lsaw-addon-badge', className ) }>
		{ __( 'Addon', 'wc-low-stock-alert' ) }
	</span>
);

AddonBadge.displayName = 'AddonBadge';

export default AddonBadge;
