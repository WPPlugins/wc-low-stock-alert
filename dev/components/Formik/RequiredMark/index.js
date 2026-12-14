import React from 'react';
import { __ } from '@wordpress/i18n';

/**
 * One red asterisk to mark a required field, with a proper aria-label so
 * screen readers announce "required" instead of just "star".
 *
 *   <label htmlFor="threshold">
 *     {__('Threshold', 'wc-low-stock-alert')} <RequiredMark />
 *   </label>
 */
const RequiredMark = () => (
	<span
		className="ml-0.5 font-bold text-danger-ink"
		aria-label={ __( 'required', 'wc-low-stock-alert' ) }
		title={ __( 'Required', 'wc-low-stock-alert' ) }
	>
		*
	</span>
);

export default RequiredMark;
