/* eslint jsx-a11y/label-has-associated-control: 0 */
import React from 'react';

/**
 * Formik-bound toggle switch. Pure CSS (see assets/scss/admin.scss
 * `.lsaw-cb-*`). Wire it in via Formik's <Field component={SwitchControl} />.
 */
const SwitchControl = ( {
	field,
	disabled,
	form: { touched, errors },
	...props
} ) => {
	const isChecked = typeof field.value === 'boolean' ? field.value : false;

	return (
		<div className="lsaw-cb-switch">
			<label className="lsaw-cb-switcher">
				<input
					type="checkbox"
					{ ...field }
					{ ...props }
					checked={ disabled ? false : isChecked }
					disabled={ disabled }
				/>
				<span className="lsaw-cb-slider" />
			</label>
			{ errors[ field.name ] && touched[ field.name ] ? (
				<span className="lsaw-cb-switch__error">
					{ errors[ field.name ] }
				</span>
			) : null }
		</div>
	);
};

export default SwitchControl;
