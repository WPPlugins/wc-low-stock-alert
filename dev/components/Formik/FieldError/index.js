import React from 'react';
import { useField } from 'formik';
import { twMerge } from 'tailwind-merge';

/**
 * Render the Formik error for one field in a consistent style. Drop one of
 * these next to every form input the user can break:
 *
 *   <input name="threshold" ... />
 *   <FieldError name="threshold" id="threshold-error" />
 *
 * Renders nothing until the field has been touched AND has an error — so it
 * doesn't shout at the user the moment a form opens. The `id` lets you wire
 * `aria-describedby` on the input.
 */
const FieldError = ( { name, id, className = '' } ) => {
	const [ , meta ] = useField( name );
	if ( ! meta.touched || ! meta.error ) {
		return null;
	}
	return (
		<p
			id={ id || `${ name }-error` }
			className={ twMerge(
				'mb-0 mt-1 text-11.5 leading-snug text-danger-ink',
				className
			) }
			role="alert"
		>
			{ meta.error }
		</p>
	);
};

export default FieldError;
