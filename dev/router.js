import { initialRoute } from '@Utils/helper';

/**
 * Hash router.
 *
 * The whole admin app lives on one WP screen per submenu item, so navigation is
 * `#/path` only: the page never reloads, wp-admin keeps its menu state, and the
 * browser Back button still works because each `go()` pushes a history entry.
 *
 * Routes:
 *   /                    dashboard
 *   /rules               alert rules list
 *   /rules/new           rule editor, creating
 *   /rules/<id>          rule editor, editing
 *   /notifications       recipients and email preview
 *   /logs                notification logs
 *   /products            per-product thresholds
 *   /reports             scheduled reports (addon-gated)
 *   /addons              add-on catalogue
 *   /settings/<tab>      settings; the trailing segment selects the open tab
 *   /whats-new           changelog
 *   /pricing             Free-vs-Pro pricing; no submenu item of its own
 */

/** Route name for each submenu's `initial_route`, for hash-less entry. */
const INITIAL = {
	rules: { name: 'rules' },
	notifications: { name: 'notifications' },
	logs: { name: 'logs' },
	products: { name: 'products' },
	reports: { name: 'reports' },
	addons: { name: 'addons' },
	settings: { name: 'settings', tab: '' },
};

export function parseRoute() {
	const raw = ( window.location.hash || '' ).replace( /^#/, '' );

	/*
	 * No hash yet: honour the submenu item the user actually clicked. An
	 * explicit `#/` is client-side navigation home, not a first load, so it
	 * must fall through to the dashboard regardless of which page slug served
	 * the app. Losing this is what sends every submenu to the dashboard.
	 */
	if ( ! raw ) {
		return INITIAL[ initialRoute ] || { name: 'dashboard' };
	}

	if ( raw.startsWith( '/whats-new' ) ) {
		return { name: 'whatsnew' };
	}

	/*
	 * Pricing is reachable only by pressing an upgrade CTA — it has no submenu
	 * item and so is deliberately absent from INITIAL above. A hash-less entry
	 * can therefore never land here, which is the point: it is a destination,
	 * not a screen a merchant browses to.
	 */
	if ( raw.startsWith( '/pricing' ) ) {
		return { name: 'pricing' };
	}

	if ( raw.startsWith( '/rules' ) ) {
		const rest = raw.replace( /^\/rules\/?/, '' ).split( /[/?#]/ )[ 0 ];

		if ( 'new' === rest ) {
			return { name: 'rule-edit', id: 0 };
		}

		if ( rest && /^\d+$/.test( rest ) ) {
			return { name: 'rule-edit', id: Number( rest ) };
		}

		return { name: 'rules' };
	}

	if ( raw.startsWith( '/notifications' ) ) {
		return { name: 'notifications' };
	}

	if ( raw.startsWith( '/logs' ) ) {
		return { name: 'logs' };
	}

	if ( raw.startsWith( '/products' ) ) {
		return { name: 'products' };
	}

	if ( raw.startsWith( '/reports' ) ) {
		return { name: 'reports' };
	}

	if ( raw.startsWith( '/addons' ) ) {
		return { name: 'addons' };
	}

	if ( raw.startsWith( '/settings' ) ) {
		// `/settings` or `/settings/<tab>` — an empty or unknown tab is resolved
		// to the first one by the Settings screen itself.
		const tab = raw.replace( /^\/settings\/?/, '' ).split( /[/?#]/ )[ 0 ];

		return { name: 'settings', tab };
	}

	return { name: 'dashboard' };
}

export function go( path ) {
	window.location.hash = path;
}

/** Open Settings with the License tab selected. */
export function goLicense() {
	go( '/settings/license' );
}

/**
 * Open the pricing screen.
 *
 * Every "Upgrade to Pro" control in the app calls this instead of linking out
 * to the marketing site: the decision is made in the admin, next to the store
 * whose limits are being described, and only the checkout itself leaves.
 */
export function goPricing() {
	go( '/pricing' );
}
