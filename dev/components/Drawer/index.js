import React, { useEffect, useRef } from 'react';
import { __ } from '@wordpress/i18n';
import { LuX } from 'react-icons/lu';
import Button from '@Components/Button';

const FOCUSABLE =
	'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Right-side detail panel.
 *
 * Drawers are for VIEWING detail; modals are reserved for destructive
 * confirmation. Traps focus, closes on ESC and on a scrim click, and returns
 * focus to whatever opened it — a drawer you can tab out of behind the scrim
 * strands keyboard users on an invisible page.
 */
const Drawer = ( { open, onClose, title, subtitle = '', children } ) => {
	const panelRef = useRef( null );
	const returnFocusRef = useRef( null );

	useEffect( () => {
		if ( ! open ) {
			return undefined;
		}

		returnFocusRef.current = document.activeElement;

		const onKeyDown = ( event ) => {
			if ( 'Escape' === event.key ) {
				onClose();
				return;
			}

			if ( 'Tab' !== event.key || ! panelRef.current ) {
				return;
			}

			const nodes = panelRef.current.querySelectorAll( FOCUSABLE );

			if ( ! nodes.length ) {
				return;
			}

			const first = nodes[ 0 ];
			const last = nodes[ nodes.length - 1 ];

			if ( event.shiftKey && document.activeElement === first ) {
				event.preventDefault();
				last.focus();
			} else if ( ! event.shiftKey && document.activeElement === last ) {
				event.preventDefault();
				first.focus();
			}
		};

		document.addEventListener( 'keydown', onKeyDown );

		const firstField = panelRef.current?.querySelector( FOCUSABLE );
		firstField?.focus();

		return () => {
			document.removeEventListener( 'keydown', onKeyDown );
			if ( returnFocusRef.current?.focus ) {
				returnFocusRef.current.focus();
			}
		};
	}, [ open, onClose ] );

	if ( ! open ) {
		return null;
	}

	return (
		<>
			{ /* eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events */ }
			<div className="lsaw-scrim" onClick={ onClose } />
			<aside
				ref={ panelRef }
				role="dialog"
				aria-modal="true"
				aria-label={ title }
				className="lsaw-drawer"
			>
				{ /* Sticky, so the title and the way out stay put while a long
				    detail body scrolls under them. */ }
				<div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-line bg-surface px-[22px] py-[18px]">
					<div className="min-w-0">
						<h2 className="m-0 text-15 font-semibold tracking-snugger text-ink">
							{ title }
						</h2>
						{ subtitle && (
							<p className="mb-0 mt-1 text-12 text-muted">
								{ subtitle }
							</p>
						) }
					</div>
					{ /* Icon-only: a word-labelled "Close" button competed with
					    the drawer's own actions for the eye, and the X is the
					    affordance every user already looks for here. */ }
					<Button
						className="lsaw-btn--ghost lsaw-btn--icon shrink-0"
						ariaLabel={ __( 'Close', 'wc-low-stock-alert' ) }
						icon={ <LuX size={ 16 } /> }
						onClick={ onClose }
					/>
				</div>
				<div className="flex-1 overflow-y-auto px-[22px] py-5">
					{ children }
				</div>
			</aside>
		</>
	);
};

Drawer.displayName = 'Drawer';

export default Drawer;
