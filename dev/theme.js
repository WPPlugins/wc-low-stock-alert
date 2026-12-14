/**
 * Light/dark handling for the admin app.
 *
 * A `data-theme` attribute on the app root drives the `--lsaw-*` token
 * overrides in assets/scss/admin.scss — no component ever branches on the
 * theme itself.
 *
 * The choice is stored in user meta (`lsaw_theme`), so it follows the user
 * across browsers and machines rather than living only in one browser's
 * localStorage. localStorage is kept as an optimistic first paint: the server
 * value arrives with the bootstrap payload, but reading it from storage first
 * means no flash of the wrong theme on load.
 */
const KEY = 'lsaw_theme';

/**
 * @param {string} serverTheme Theme from the bootstrap payload.
 * @return {string} 'light' | 'dark'
 */
export function initialTheme( serverTheme = '' ) {
	if ( 'light' === serverTheme || 'dark' === serverTheme ) {
		return serverTheme;
	}

	try {
		const stored = window.localStorage.getItem( KEY );

		if ( 'light' === stored || 'dark' === stored ) {
			return stored;
		}
	} catch ( e ) {
		// Private mode or blocked storage — fall through to the default.
	}

	return 'light';
}

export function applyTheme( theme ) {
	const root = document.getElementById( 'lsaw-app' );

	if ( root ) {
		root.setAttribute( 'data-theme', theme );
	}

	// Also stamp <html> so the wp-admin canvas behind the app (#wpcontent) can
	// be tinted to match, and any portalled node still resolves the palette.
	document.documentElement.setAttribute( 'data-theme', theme );

	try {
		window.localStorage.setItem( KEY, theme );
	} catch ( e ) {
		// Non-fatal: the theme still applies for this page view.
	}
}
