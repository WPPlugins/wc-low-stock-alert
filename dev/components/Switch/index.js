import React from 'react';
import { twMerge } from 'tailwind-merge';

/**
 * Standalone toggle for rows that are not inside a Formik form (a rule's
 * enabled state in the rules table, a role in the notifications list).
 *
 * Formik-bound toggles keep using Formik/Checkbox — this is the same visual
 * built on a plain controlled input.
 *
 * The switcher MUST be a <label>, not a <span>. The input is `opacity:0` and
 * 0×0 (assets/scss/admin.scss), so `.lsaw-cb-slider` is the only thing a user
 * can aim at — and only a label forwards that click to the checkbox. As a span
 * every switch in the app was operable by keyboard alone.
 */
const Switch = ( {
	checked = false,
	onChange,
	disabled = false,
	label = '',
	id,
	className = '',
} ) => (
	<span className={ twMerge( 'lsaw-cb-switch', className ) }>
		{ /* eslint-disable-next-line jsx-a11y/label-has-associated-control -- The control is the input below; the visible text lives in the calling row. */ }
		<label className="lsaw-cb-switcher">
			<input
				id={ id }
				type="checkbox"
				checked={ checked }
				disabled={ disabled }
				aria-label={ label || undefined }
				onChange={ ( e ) => onChange && onChange( e.target.checked ) }
			/>
			<span className="lsaw-cb-slider" />
		</label>
	</span>
);

Switch.displayName = 'Switch';

export default Switch;
