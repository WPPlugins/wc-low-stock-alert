import React, { useEffect, useState } from 'react';
import { __, sprintf } from '@wordpress/i18n';
import { LuX } from 'react-icons/lu';
import { API } from '@Utils/helper';

/**
 * Search-and-pick for a rule's scope, so nobody has to copy IDs out of URLs.
 *
 * Reads WooCommerce's own REST routes. The value stays the comma-separated id
 * string the form already validates and submits.
 */
const ENDPOINTS = {
	products: 'wc/v3/products',
	categories: 'wc/v3/products/categories',
	tags: 'wc/v3/products/tags',
};

const decode = ( text ) =>
	new window.DOMParser().parseFromString( String( text ?? '' ), 'text/html' )
		.documentElement.textContent;

const option = ( item, label ) => ( {
	id: item.id,
	label: decode( label ?? item.name ),
} );

/** Variations have no store-wide search, so go through their parent products. */
const searchVariations = async ( term ) => {
	const { data: parents } = await API.get( 'wc/v3/products', {
		params: { search: term, type: 'variable', per_page: 5 },
	} );

	const groups = await Promise.all(
		parents.map( async ( parent ) => {
			const { data } = await API.get(
				`wc/v3/products/${ parent.id }/variations`,
				{ params: { per_page: 50 } }
			);

			return data.map( ( variation ) =>
				option(
					variation,
					`${ parent.name } – ${ ( variation.attributes || [] )
						.map( ( a ) => a.option )
						.join( ', ' ) }`
				)
			);
		} )
	);

	return groups.flat();
};

const ScopePicker = ( { id, type, value, labels = {}, onChange, invalid } ) => {
	const ids = value
		.split( ',' )
		.map( ( part ) => parseInt( part.trim(), 10 ) )
		.filter( ( n ) => ! Number.isNaN( n ) );

	const [ term, setTerm ] = useState( '' );
	const [ results, setResults ] = useState( [] );
	const [ busy, setBusy ] = useState( false );
	const [ names, setNames ] = useState( labels );

	useEffect( () => {
		setTerm( '' );
		setResults( [] );
	}, [ type ] );

	// Names for ids chosen before this visit.
	useEffect( () => {
		const missing = ids.filter( ( n ) => ! names[ n ] );

		if ( ! missing.length || ! ENDPOINTS[ type ] ) {
			return;
		}

		API.get( ENDPOINTS[ type ], {
			params: { include: missing.join( ',' ), per_page: 100 },
		} )
			.then( ( { data } ) =>
				setNames( ( current ) =>
					data.reduce(
						( acc, item ) => ( {
							...acc,
							[ item.id ]: decode( item.name ),
						} ),
						current
					)
				)
			)
			.catch( () => {} );
	}, [ type, value ] );

	useEffect( () => {
		if ( term.trim().length < 2 ) {
			setResults( [] );
			return undefined;
		}

		let cancelled = false;
		const timer = setTimeout( async () => {
			setBusy( true );

			try {
				const found =
					'variations' === type
						? await searchVariations( term.trim() )
						: (
								await API.get( ENDPOINTS[ type ], {
									params: {
										search: term.trim(),
										per_page: 20,
									},
								} )
						  ).data.map( ( item ) => option( item ) );

				if ( ! cancelled ) {
					setResults( found );
				}
			} catch ( e ) {
				if ( ! cancelled ) {
					setResults( [] );
				}
			} finally {
				if ( ! cancelled ) {
					setBusy( false );
				}
			}
		}, 300 );

		return () => {
			cancelled = true;
			clearTimeout( timer );
		};
	}, [ term, type ] );

	const add = ( item ) => {
		setNames( ( current ) => ( { ...current, [ item.id ]: item.label } ) );
		onChange( [ ...ids, item.id ].join( ', ' ) );
		setTerm( '' );
	};

	const remove = ( target ) =>
		onChange( ids.filter( ( n ) => n !== target ).join( ', ' ) );

	const available = results.filter( ( item ) => ! ids.includes( item.id ) );

	return (
		<div>
			{ ids.length > 0 && (
				<ul className="mb-2 mt-0 flex list-none flex-wrap gap-1.5 p-0">
					{ ids.map( ( n ) => (
						<li
							key={ n }
							className="m-0 flex items-center gap-1.5 rounded-pill border border-line bg-surface-2 px-2.5 py-1 text-12 text-ink"
						>
							{ names[ n ] || `#${ n }` }
							<button
								type="button"
								className="flex cursor-pointer border-0 bg-transparent p-0 text-muted"
								aria-label={ sprintf(
									/* translators: %s: item name. */
									__( 'Remove %s', 'wc-low-stock-alert' ),
									names[ n ] || n
								) }
								onClick={ () => remove( n ) }
							>
								<LuX size={ 13 } />
							</button>
						</li>
					) ) }
				</ul>
			) }

			<input
				id={ id }
				type="search"
				value={ term }
				placeholder={ __(
					'Type at least 2 letters to search…',
					'wc-low-stock-alert'
				) }
				onChange={ ( e ) => setTerm( e.target.value ) }
				// Enter would submit the whole rule form.
				onKeyDown={ ( e ) => 'Enter' === e.key && e.preventDefault() }
				aria-invalid={ invalid }
				className="lsaw-input"
			/>

			{ term.trim().length >= 2 && (
				<div className="mt-1 max-h-[220px] overflow-y-auto rounded-control border border-line bg-surface">
					{ available.map( ( item ) => (
						<button
							key={ item.id }
							type="button"
							className="block w-full cursor-pointer border-0 bg-transparent px-3 py-2 text-left text-12.5 text-ink hover:bg-surface-2"
							onClick={ () => add( item ) }
						>
							{ item.label }
						</button>
					) ) }
					{ ! available.length && (
						<span className="block px-3 py-2 text-12 text-muted">
							{ busy
								? __( 'Searching…', 'wc-low-stock-alert' )
								: __( 'Nothing found.', 'wc-low-stock-alert' ) }
						</span>
					) }
				</div>
			) }
		</div>
	);
};

ScopePicker.displayName = 'ScopePicker';

export default ScopePicker;
