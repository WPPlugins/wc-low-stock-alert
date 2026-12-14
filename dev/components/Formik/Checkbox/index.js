import React from 'react';
import { Field, useFormikContext } from 'formik';
import { twMerge } from 'tailwind-merge';
import SwitchControl from './SwitchControl';

/**
 * Label + toggle row: a title/subtitle block on the left, the switch on the
 * right, both bound to one Formik field.
 */
const Checkbox = ( {
	title,
	subtitle,
	name,
	type = 'toggle',
	disabled = false,
} ) => {
	const formik = useFormikContext();
	const id = `${ name }_toggle`;

	const wrapClasses = twMerge(
		'lsaw-cb-wrap flex items-start justify-between gap-4 py-2',
		! subtitle && 'items-center'
	);

	const handleChange = ( event ) => {
		formik.setFieldValue( name, event.target.checked );
		formik.setFieldTouched( name, true );
	};

	return (
		<div className={ wrapClasses }>
			<div className="flex flex-col gap-0.5">
				<label
					htmlFor={ id }
					className="flex items-center gap-2 cursor-pointer m-0"
				>
					<span className="text-13 font-medium leading-5 text-ink">
						{ title }
					</span>
				</label>
				{ subtitle && (
					<p className="m-0 text-11.5 leading-4 text-muted">
						{ subtitle }
					</p>
				) }
			</div>

			<Field
				id={ id }
				name={ name }
				type="checkbox"
				component={ type === 'toggle' ? SwitchControl : undefined }
				disabled={ disabled }
				onChange={ handleChange }
			/>
		</div>
	);
};

export default Checkbox;
