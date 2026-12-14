import React, { useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { __ } from '@wordpress/i18n';
import { twMerge } from 'tailwind-merge';
import { LuCircleCheck, LuCircleAlert, LuX } from 'react-icons/lu';
import { hideNotification } from '@Redux/Slices/notificationSlice/notificationSlice';

/**
 * Global toast. Reads the `notification` slice; every thunk reports through
 * here instead of alert().
 *
 * Two deliberate behaviours:
 *
 *   - A SUCCESS auto-dismisses; an ERROR does not. "Saved" is confirmation of
 *     something the user just watched happen, so it can leave on a timer.
 *     "Couldn't save — the server rejected the threshold" is the only place
 *     that reason is ever shown, and a four-second window meant anyone who
 *     looked away lost it with no way back.
 *   - It is dismissible either way, so the toast is never in the way of the
 *     control underneath it.
 *
 * Colours come from the status tokens rather than Tailwind's own palette: the
 * previous `bg-green-600` / `bg-red-600` were the only two hardcoded hues left
 * in the app and they ignored the dark theme entirely.
 */
const SUCCESS_DISMISS_MS = 4000;

const Notification = () => {
	const { isShow, message, type } = useSelector(
		( state ) => state.notification
	);
	const dispatch = useDispatch();
	const isError = 'error' === type;

	useEffect( () => {
		if ( ! isShow || isError ) {
			return undefined;
		}

		const timer = setTimeout(
			() => dispatch( hideNotification() ),
			SUCCESS_DISMISS_MS
		);

		return () => clearTimeout( timer );
	}, [ isShow, isError, message, dispatch ] );

	if ( ! isShow || ! message ) {
		return null;
	}

	return (
		<div
			// `alert` for an error so a screen reader interrupts and reads it;
			// `status` for a success so a confirmation does not cut across
			// whatever the user is doing next.
			role={ isError ? 'alert' : 'status' }
			aria-live={ isError ? 'assertive' : 'polite' }
			className={ twMerge(
				'lsaw-toast fixed right-6 top-12 z-[100060]',
				isError ? 'lsaw-toast--error' : 'lsaw-toast--success'
			) }
		>
			<span className="lsaw-toast__icon" aria-hidden="true">
				{ isError ? (
					<LuCircleAlert size={ 16 } />
				) : (
					<LuCircleCheck size={ 16 } />
				) }
			</span>
			<span className="lsaw-toast__body">{ message }</span>
			<button
				type="button"
				className="lsaw-toast__close"
				aria-label={ __( 'Dismiss', 'wc-low-stock-alert' ) }
				onClick={ () => dispatch( hideNotification() ) }
			>
				<LuX size={ 14 } />
			</button>
		</div>
	);
};

Notification.displayName = 'Notification';

export default Notification;
