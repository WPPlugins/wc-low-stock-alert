import React, { useRef, useEffect, useState } from 'react';
import { Spinner } from '@wordpress/components';
import clsx from 'clsx';

/**
 * Shared button. Handles the loading state (spinner + locked width so the
 * button doesn't reflow), disabled state, optional leading/trailing icon and
 * link-vs-button rendering. Use this for every primary action — don't
 * hand-roll <button>s.
 */
const Button = ( {
	className = '',
	label = '',
	onClick,
	type = 'button',
	isLoading = false,
	loadingLabel = undefined,
	icon = undefined,
	iconPosition = 'left',
	isDisabled = false,
	style = {},
	link = '#',
	target = undefined,
	ariaLabel = '',
	...rest
} ) => {
	const [ btnWidth, setBtnWidth ] = useState( null );
	const btnRef = useRef( null );

	useEffect( () => {
		if ( btnRef.current && ! isLoading && ! btnWidth ) {
			setBtnWidth( btnRef.current.offsetWidth );
		}
	}, [ btnWidth, isLoading ] );

	const buttonProps = {
		...rest,
		style: {
			...style,
			...( isLoading && btnWidth
				? { width: `${ btnWidth }px`, justifyContent: 'center' }
				: {} ),
		},
		disabled: isDisabled || isLoading,
	};

	if ( typeof onClick === 'function' ) {
		buttonProps.onClick = onClick;
	}
	if ( ariaLabel ) {
		buttonProps[ 'aria-label' ] = ariaLabel;
	}

	const Component = type === 'link' ? 'a' : 'button';
	if ( type === 'link' ) {
		buttonProps.href = link;
		buttonProps.target = target;
		buttonProps.rel = 'noreferrer';
	} else {
		buttonProps.type = type;
	}

	return (
		<Component
			ref={ btnRef }
			className={ clsx( 'lsaw-btn', className ) }
			{ ...buttonProps }
		>
			{ iconPosition === 'left' && ! isLoading && icon }
			{ isLoading ? (
				<>
					<Spinner />
					{ loadingLabel && (
						<span className="lsaw-btn__label">
							{ loadingLabel }
						</span>
					) }
				</>
			) : (
				label && <span className="lsaw-btn__label">{ label }</span>
			) }
			{ iconPosition === 'right' && ! isLoading && icon }
		</Component>
	);
};

Button.displayName = 'Button';

export default Button;
