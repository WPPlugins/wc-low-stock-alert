import React, { useEffect, useRef } from 'react';
import { __ } from '@wordpress/i18n';
import Button from '@Components/Button';

/**
 * Destructive confirmation ONLY.
 *
 * Not for "are you sure you want to save" — a modal in front of a harmless
 * action trains people to dismiss modals without reading them, which is
 * exactly what you do not want when a real one appears.
 */
const ConfirmDialog = ( {
	open,
	title,
	message,
	confirmLabel = __( 'Delete', 'wc-low-stock-alert' ),
	cancelLabel = __( 'Cancel', 'wc-low-stock-alert' ),
	isBusy = false,
	onConfirm,
	onCancel,
} ) => {
	const dialogRef = useRef( null );
	const returnFocusRef = useRef( null );

	useEffect( () => {
		if ( ! open ) {
			return undefined;
		}

		returnFocusRef.current = document.activeElement;

		const onKeyDown = ( event ) => {
			if ( 'Escape' === event.key ) {
				onCancel();
			}
		};

		document.addEventListener( 'keydown', onKeyDown );
		dialogRef.current?.querySelector( 'button' )?.focus();

		return () => {
			document.removeEventListener( 'keydown', onKeyDown );
			if ( returnFocusRef.current?.focus ) {
				returnFocusRef.current.focus();
			}
		};
	}, [ open, onCancel ] );

	if ( ! open ) {
		return null;
	}

	return (
		<>
			{ /* eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events */ }
			<div className="lsaw-scrim z-[100050]" onClick={ onCancel } />
			<div
				ref={ dialogRef }
				role="alertdialog"
				aria-modal="true"
				aria-label={ title }
				className="lsaw-dialog"
			>
				<h2 className="m-0 mb-1.5 text-15 font-semibold tracking-snugger text-ink">
					{ title }
				</h2>
				<p className="m-0 mb-4.5 text-12.5 leading-relaxed text-muted">
					{ message }
				</p>
				<div className="flex justify-end gap-2.5">
					<Button
						className="lsaw-btn--ghost"
						label={ cancelLabel }
						onClick={ onCancel }
						isDisabled={ isBusy }
					/>
					<Button
						className="lsaw-btn--danger"
						label={ confirmLabel }
						loadingLabel={ __( 'Deleting…', 'wc-low-stock-alert' ) }
						isLoading={ isBusy }
						onClick={ onConfirm }
					/>
				</div>
			</div>
		</>
	);
};

ConfirmDialog.displayName = 'ConfirmDialog';

export default ConfirmDialog;
