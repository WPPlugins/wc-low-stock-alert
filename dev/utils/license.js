import { bootstrapLicense } from '@Utils/helper';

/**
 * License bridge: the single seam between the license UI and Freemius.
 *
 * The app never activates, deactivates or validates a key itself. Freemius
 * owns all of that on the SDK's own screens:
 *
 *   activateUrl  the Pro add-on's licence activation screen
 *   accountUrl   the Freemius Account page: licence, sites, billing,
 *                subscription, deactivation
 *
 * PHP (the Pro plugin's License::state()) reads the licence from the SDK and
 * localizes it onto `LSAWGlobal.license`. The key arrives masked. Both URLs
 * are empty for users the SDK would not serve those screens to (non-admins),
 * and when the Pro plugin is not installed.
 */

/**
 * Current license state, as injected by PHP.
 *
 * @return {{status: string, key: string, plan: string, expires: string, sites: number|string, limit: number|string, accountUrl: string, activateUrl: string}} License state.
 */
export function readLicense() {
	const l = bootstrapLicense || {};

	return {
		status: l.status === 'active' ? 'active' : 'inactive',
		key: l.key || '',
		plan: l.plan || '',
		expires: l.expires || '',
		sites: l.sites ?? '',
		limit: l.limit ?? '',
		accountUrl: l.account_url || '',
		activateUrl: l.activate_url || '',
	};
}

/** True when this user can reach the Freemius licence screens from here. */
export function licenseConnected() {
	const { accountUrl, activateUrl } = readLicense();

	return Boolean( accountUrl || activateUrl );
}
