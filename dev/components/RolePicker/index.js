import React, { useEffect, useMemo, useRef, useState } from 'react';
import { __, _n, sprintf } from '@wordpress/i18n';
import { LuSearch, LuX } from 'react-icons/lu';
import ProBadge from '@Components/ProBadge';
import { proActive } from '@Utils/helper';
import { goPricing } from '../../router';

/** Matches beyond this are hidden — refine the search instead of scrolling. */
const VISIBLE_LIMIT = 50;

/**
 * Searchable role chooser.
 *
 * A WordPress install can carry hundreds of roles, so the Notifications screen
 * lists only the roles you notify and opens this to add another. That keeps the
 * panel's height proportional to your selection rather than to whatever every
 * installed plugin happens to register.
 *
 * Roles with no users cannot be notified, so they sit below a divider instead
 * of competing for attention with roles that have people in them. Locked roles
 * are collapsed to a single upsell line for the same reason: a wall of disabled
 * rows reads as a broken screen, not as a feature you could buy.
 */
const RolePicker = ( { roles = [], onSelect, onClose } ) => {
	const [ query, setQuery ] = useState( '' );
	const [ active, setActive ] = useState( 0 );
	const searchRef = useRef( null );
	const popoverRef = useRef( null );

	useEffect( () => {
		searchRef.current?.focus();
	}, [] );

	// Pointer-down rather than click: a click listener would also catch the
	// same click that opened the popover and shut it again immediately.
	useEffect( () => {
		const onPointerDown = ( e ) => {
			if (
				popoverRef.current &&
				! popoverRef.current.contains( e.target )
			) {
				onClose();
			}
		};

		document.addEventListener( 'pointerdown', onPointerDown );

		return () =>
			document.removeEventListener( 'pointerdown', onPointerDown );
	}, [ onClose ] );

	const { available, empty, locked, total } = useMemo( () => {
		const needle = query.trim().toLowerCase();
		const matches = roles.filter(
			( role ) =>
				! role.enabled &&
				( ! needle ||
					role.label.toLowerCase().includes( needle ) ||
					role.slug.toLowerCase().includes( needle ) )
		);

		return {
			available: matches.filter(
				( role ) => ! role.pro_locked && role.user_count > 0
			),
			empty: matches.filter(
				( role ) => ! role.pro_locked && 0 === role.user_count
			),
			locked: matches.filter( ( role ) => role.pro_locked ),
			total: matches.length,
		};
	}, [ roles, query ] );

	// Selectable rows in render order, so the arrow keys walk what the eye sees.
	const selectable = useMemo(
		() => [ ...available, ...empty ].slice( 0, VISIBLE_LIMIT ),
		[ available, empty ]
	);

	useEffect( () => {
		setActive( 0 );
	}, [ query ] );

	const choose = ( role ) => {
		if ( ! role || role.pro_locked ) {
			return;
		}

		onSelect( role );
		onClose();
	};

	const onKeyDown = ( e ) => {
		if ( 'Escape' === e.key ) {
			e.preventDefault();
			onClose();
			return;
		}

		if ( 'ArrowDown' === e.key ) {
			e.preventDefault();
			setActive( ( i ) => Math.min( i + 1, selectable.length - 1 ) );
			return;
		}

		if ( 'ArrowUp' === e.key ) {
			e.preventDefault();
			setActive( ( i ) => Math.max( i - 1, 0 ) );
			return;
		}

		if ( 'Enter' === e.key ) {
			e.preventDefault();
			choose( selectable[ active ] );
		}
	};

	const renderRow = ( role, index, dim ) => (
		<button
			key={ role.slug }
			type="button"
			className={ `lsaw-role-option ${
				index === active ? 'is-active' : ''
			} ${ dim ? 'is-dim' : '' }` }
			onMouseEnter={ () => setActive( index ) }
			onClick={ () => choose( role ) }
		>
			<span className="lsaw-role-option__label">{ role.label }</span>
			<span className="lsaw-role-option__meta">
				{ sprintf(
					/* translators: %d: number of users in the role. */
					_n(
						'%d user',
						'%d users',
						role.user_count,
						'wc-low-stock-alert'
					),
					role.user_count
				) }
			</span>
		</button>
	);

	return (
		<div
			className="lsaw-role-picker"
			ref={ popoverRef }
			role="dialog"
			aria-label={ __( 'Add a role', 'wc-low-stock-alert' ) }
		>
			<div className="lsaw-role-picker__search">
				<LuSearch size={ 14 } aria-hidden="true" />
				<input
					ref={ searchRef }
					type="search"
					value={ query }
					placeholder={ __( 'Search roles…', 'wc-low-stock-alert' ) }
					aria-label={ __( 'Search roles', 'wc-low-stock-alert' ) }
					onChange={ ( e ) => setQuery( e.target.value ) }
					onKeyDown={ onKeyDown }
				/>
				<button
					type="button"
					className="lsaw-role-picker__close"
					aria-label={ __( 'Close', 'wc-low-stock-alert' ) }
					onClick={ onClose }
				>
					<LuX size={ 14 } />
				</button>
			</div>

			<div className="lsaw-role-picker__list">
				{ 0 === total && (
					<p className="lsaw-role-picker__none">
						{ query.trim()
							? __(
									'No role matches that search.',
									'wc-low-stock-alert'
							  )
							: __(
									'Every available role is already notified.',
									'wc-low-stock-alert'
							  ) }
					</p>
				) }

				{ available
					.slice( 0, VISIBLE_LIMIT )
					.map( ( role, i ) => renderRow( role, i, false ) ) }

				{ empty.length > 0 && available.length < VISIBLE_LIMIT && (
					<p className="lsaw-role-picker__divider">
						{ sprintf(
							/* translators: %d: number of roles with no users. */
							_n(
								'%d role with no users',
								'%d roles with no users',
								empty.length,
								'wc-low-stock-alert'
							),
							empty.length
						) }
					</p>
				) }

				{ empty
					.slice( 0, Math.max( 0, VISIBLE_LIMIT - available.length ) )
					.map( ( role, i ) =>
						renderRow( role, available.length + i, true )
					) }

				{ locked.length > 0 && (
					<div className="lsaw-role-picker__locked">
						<ProBadge />
						<span>
							{ sprintf(
								/* translators: %d: number of roles available on Pro. */
								_n(
									'Notify %d more role with Pro',
									'Notify %d more roles with Pro',
									locked.length,
									'wc-low-stock-alert'
								),
								locked.length
							) }
						</span>
						{ ! proActive && (
							<button type="button" onClick={ goPricing }>
								{ __( 'Upgrade', 'wc-low-stock-alert' ) }
							</button>
						) }
					</div>
				) }
			</div>

			{ selectable.length < available.length + empty.length && (
				<p className="lsaw-role-picker__footer">
					{ sprintf(
						/* translators: 1: roles shown, 2: roles matching. */
						__(
							'Showing %1$d of %2$d — keep typing to narrow.',
							'wc-low-stock-alert'
						),
						selectable.length,
						available.length + empty.length
					) }
				</p>
			) }
		</div>
	);
};

RolePicker.displayName = 'RolePicker';

export default RolePicker;
