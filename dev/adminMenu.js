import { adminUrl, menuSlug, menuItems, initialRoute } from '@Utils/helper';

/**
 * Make wp-admin's own submenu drive the hash router instead of reloading.
 *
 * Every submenu item is registered under its own `page=` slug — `low-stock`,
 * `low-stock-rules`, `low-stock-logs` — so clicking one is a full wp-admin page
 * load: the bundle re-downloads, Redux re-hydrates and every screen refetches.
 * The app already renders all of them client-side, so the reload buys nothing.
 *
 * The rewrite cannot be done in PHP. Core builds a submenu URL with
 * `add_query_arg( 'page', $slug, 'admin.php' )`, which percent-encodes a `#`
 * into `%23` — registering `low-stock#/rules` as a slug produces a broken link.
 * So the hrefs are repointed here, at runtime, to one page plus a hash.
 *
 * WordPress can no longer work out which item is current (every link is the
 * same `page=`), so `highlightAdminMenu()` takes that over.
 */

/** Route name from the router → the submenu route it belongs under. */
const OWNER = {
	dashboard: '',
	rules: 'rules',
	// A rule being edited still belongs to Alert Rules; the highlight should
	// not drop off the menu just because the screen is a child of that list.
	'rule-edit': 'rules',
	notifications: 'notifications',
	logs: 'logs',
	products: 'products',
	reports: 'reports',
	addons: 'addons',
	settings: 'settings',
};

/** The `page` query arg of an admin link, or '' when it has none. */
const pageOf = ( link ) => {
	try {
		return (
			new URL( link.href, window.location.origin ).searchParams.get(
				'page'
			) || ''
		);
	} catch ( e ) {
		return '';
	}
};

const hashFor = ( route ) => `#/${ route }`;

/**
 * Every anchor in the admin menu that points at one of our screens, paired with
 * the route it should open. The top-level "Low Stock Alert" link shares the
 * dashboard's slug and is matched here too, so it stops reloading as well.
 *
 * @return {Array<{link: HTMLAnchorElement, route: string, isSub: boolean}>} Matches.
 */
const collect = () => {
	const bySlug = new Map(
		menuItems.map( ( item ) => [ item.slug, item.route ] )
	);
	const links = document.querySelectorAll( '#adminmenu a[href*="page="]' );

	return Array.from( links )
		.map( ( link ) => ( {
			link,
			/*
			 * Once the hrefs are rewritten every plugin link carries the same
			 * `page=low-stock`, so the slug can no longer identify which item
			 * this is. The route is stamped on the node at bind time and read
			 * back from there; the slug lookup is only the first-pass fallback.
			 */
			route: link.dataset.lsawRoute ?? bySlug.get( pageOf( link ) ),
			isSub: Boolean( link.closest( '.wp-submenu' ) ),
		} ) )
		.filter( ( match ) => undefined !== match.route );
};

/**
 * Point the address bar at the canonical screen.
 *
 * Entering on `page=low-stock-rules` and then navigating leaves the URL reading
 * `page=low-stock-rules#/logs` — the hash wins, so the right screen renders, but
 * the slug now contradicts it and a bookmark carries the confusion forward.
 * `replaceState` rather than assignment, so this rewrite is not a history entry
 * the Back button has to walk through.
 */
const normaliseUrl = () => {
	const current = new URL( window.location.href );

	if ( menuSlug === current.searchParams.get( 'page' ) ) {
		return;
	}

	// A hash-less entry is a submenu click; `initial_route` is the screen it
	// meant, and it has to be written into the URL here or a reload would land
	// on the dashboard instead.
	const hash = window.location.hash || hashFor( initialRoute );

	window.history.replaceState(
		{},
		'',
		`${ adminUrl }?page=${ menuSlug }${ hash }`
	);
};

/**
 * Repoint the menu at hash routes and intercept its clicks.
 *
 * @param {Function} go Router navigation function.
 * @return {Function} Cleanup that removes every listener it added.
 */
export function bindAdminMenu( go ) {
	normaliseUrl();

	const matches = collect();
	const bound = [];

	matches.forEach( ( { link, route } ) => {
		link.dataset.lsawRoute = route;

		// The href still resolves on its own: opening it in a new tab, or with
		// JS disabled, loads the app on the right screen. Only the same-tab
		// click is intercepted.
		link.href = `${ adminUrl }?page=${ menuSlug }${ hashFor( route ) }`;

		const onClick = ( e ) => {
			// Leave modified clicks alone — ctrl/cmd-click means "new tab", and
			// stealing it would be worse than the reload we are removing.
			if (
				e.metaKey ||
				e.ctrlKey ||
				e.shiftKey ||
				e.altKey ||
				0 !== e.button
			) {
				return;
			}

			e.preventDefault();
			go( `/${ route }` );
		};

		link.addEventListener( 'click', onClick );
		bound.push( [ link, onClick ] );
	} );

	return () =>
		bound.forEach( ( [ link, onClick ] ) =>
			link.removeEventListener( 'click', onClick )
		);
}

/**
 * Move wp-admin's `current` highlight to the item that owns the active route.
 *
 * @param {{name: string}} route Parsed route.
 */
export function highlightAdminMenu( route ) {
	const owner = OWNER[ route?.name ];

	collect().forEach( ( { link, route: itemRoute, isSub } ) => {
		// The top-level item stays highlighted by WordPress for the whole
		// section; only the submenu rows move.
		if ( ! isSub ) {
			return;
		}

		const item = link.closest( 'li' );
		// `whats-new` has no submenu item of its own, so nothing is current.
		const active = undefined !== owner && itemRoute === owner;

		if ( item ) {
			item.classList.toggle( 'current', active );
		}

		link.classList.toggle( 'current', active );

		if ( active ) {
			link.setAttribute( 'aria-current', 'page' );
		} else {
			link.removeAttribute( 'aria-current' );
		}
	} );
}
