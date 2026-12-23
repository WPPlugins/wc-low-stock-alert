import React from 'react';
import { __ } from '@wordpress/i18n';
import {
	LuSun,
	LuMoon,
	LuBookOpen,
	LuLifeBuoy,
	LuChevronRight,
} from 'react-icons/lu';
import Button from '@Components/Button';
import { proActive, imagesUrl, utmLink } from '@Utils/helper';
import { licenseConnected, readLicense } from '@Utils/license';
import { go, goLicense, goPricing } from '../../router';

/**
 * The app header.
 *
 * WordPress owns navigation — there is no second in-app sidebar. The design
 * mock draws one only because it renders with no wp-admin around it.
 *
 * Deliberately carries NO page-level primary CTA: those live on their own
 * screens, next to the thing they act on, where the user is already looking.
 *
 * The bar sticks to the top of the scroll area, so it stays one line tall: the
 * product logo, then a breadcrumb whose last crumb is the page's <h1>. The old
 * one-line description under the title is gone — it doubled the bar's height
 * for text that repeated what the screen below already shows.
 */
const ROUTE_META = {
	dashboard: {
		title: __( 'Dashboard', 'wc-low-stock-alert' ),
		path: '/',
	},
	rules: {
		title: __( 'Alert Rules', 'wc-low-stock-alert' ),
		path: '/rules',
		parent: 'dashboard',
	},
	'rule-edit': {
		title: __( 'Alert Rule', 'wc-low-stock-alert' ),
		path: '',
		parent: 'rules',
	},
	notifications: {
		title: __( 'Notifications', 'wc-low-stock-alert' ),
		path: '/notifications',
		parent: 'dashboard',
	},
	logs: {
		title: __( 'Notification Logs', 'wc-low-stock-alert' ),
		path: '/logs',
		parent: 'dashboard',
	},
	products: {
		title: __( 'Products', 'wc-low-stock-alert' ),
		path: '/products',
		parent: 'dashboard',
	},
	reports: {
		title: __( 'Reports & Analytics', 'wc-low-stock-alert' ),
		path: '/reports',
		parent: 'dashboard',
	},
	addons: {
		title: __( 'Add-ons', 'wc-low-stock-alert' ),
		path: '/addons',
		parent: 'dashboard',
	},
	settings: {
		title: __( 'Settings', 'wc-low-stock-alert' ),
		path: '/settings',
		parent: 'dashboard',
	},
	whatsnew: {
		title: __( 'What’s New', 'wc-low-stock-alert' ),
		path: '/whats-new',
		parent: 'dashboard',
	},
	pricing: {
		title: __( 'Upgrade to Pro', 'wc-low-stock-alert' ),
		path: '/pricing',
		parent: 'dashboard',
	},
};

/**
 * The crumb chain for a route, ancestors first, the current page last.
 *
 * Walks `parent` rather than the URL: the hash carries no hierarchy of its own
 * (`/rules/12` is a flat string), and the chain is what the user navigated
 * through conceptually.
 *
 * @param {string} name Route name.
 * @return {Array} Route meta entries, outermost first.
 */
const crumbTrail = ( name ) => {
	const trail = [];

	for (
		let key = ROUTE_META[ name ] ? name : 'dashboard';
		key;
		key = ROUTE_META[ key ].parent
	) {
		trail.unshift( ROUTE_META[ key ] );
	}

	return trail;
};

const AppHeader = ( { route, theme, setTheme } ) => {
	const trail = crumbTrail( route?.name );
	const isDark = 'dark' === theme;
	const licensed = 'active' === readLicense().status;

	return (
		<header className="lsaw-appbar">
			<div className="flex min-w-0 items-center gap-3">
				<button
					type="button"
					className="lsaw-appbar__logo"
					onClick={ () => go( '/' ) }
				>
					<img
						src={ `${ imagesUrl }icon.svg` }
						alt={ __( 'Low Stock Alert', 'wc-low-stock-alert' ) }
						width="28"
						height="28"
					/>
				</button>
				<nav
					className="min-w-0"
					aria-label={ __( 'Breadcrumb', 'wc-low-stock-alert' ) }
				>
					<ol className="lsaw-crumbs">
						{ trail.map( ( crumb, index ) => {
							const last = index === trail.length - 1;

							return (
								<li
									key={ crumb.title }
									className="lsaw-crumbs__item"
								>
									{ index > 0 && (
										<LuChevronRight
											size={ 14 }
											className="lsaw-crumbs__sep"
											aria-hidden="true"
										/>
									) }
									{ last ? (
										<h1
											className="lsaw-crumbs__current"
											aria-current="page"
										>
											{ crumb.title }
										</h1>
									) : (
										<button
											type="button"
											className="lsaw-crumbs__link"
											onClick={ () => go( crumb.path ) }
										>
											{ crumb.title }
										</button>
									) }
								</li>
							);
						} ) }
					</ol>
				</nav>
			</div>

			<div className="flex flex-wrap items-center gap-2">
				<Button
					type="link"
					link={ utmLink(
						'https://lowstock.vercel.app/documentation/installation/',
						'header-docs'
					) }
					target="_blank"
					className="lsaw-btn--ghost"
					ariaLabel={ __( 'Documentation', 'wc-low-stock-alert' ) }
					icon={ <LuBookOpen size={ 15 } /> }
					label={
						<span className="hidden xl:inline">
							{ __( 'Documentation', 'wc-low-stock-alert' ) }
						</span>
					}
				/>
				<Button
					type="link"
					link={ utmLink(
						'https://wordpress.org/support/plugin/wc-low-stock-alert/',
						'header-support'
					) }
					target="_blank"
					className="lsaw-btn--ghost"
					ariaLabel={ __( 'Support', 'wc-low-stock-alert' ) }
					icon={ <LuLifeBuoy size={ 15 } /> }
					label={
						<span className="hidden xl:inline">
							{ __( 'Support', 'wc-low-stock-alert' ) }
						</span>
					}
				/>

				<Button
					className="lsaw-btn--ghost lsaw-btn--icon"
					ariaLabel={
						isDark
							? __(
									'Switch to light theme',
									'wc-low-stock-alert'
							  )
							: __( 'Switch to dark theme', 'wc-low-stock-alert' )
					}
					icon={
						isDark ? <LuSun size={ 15 } /> : <LuMoon size={ 15 } />
					}
					onClick={ () => setTheme( isDark ? 'light' : 'dark' ) }
				/>

				{ /*
				 * Two different facts, so two different badges. `proActive` says the
				 * Pro code is running; the license bridge says whether a key is
				 * actually registered. Claiming "License active" off `proActive`
				 * alone contradicted the License panel, which reads the bridge and
				 * renders INACTIVE right next to it.
				 */ }
				{ proActive && ! licenseConnected() ? null : proActive ? (
					<Button
						className={
							licensed ? 'lsaw-btn--tint' : 'lsaw-btn--ghost'
						}
						onClick={ goLicense }
						icon={
							<span
								className={ `h-[7px] w-[7px] rounded-pill ${
									licensed ? 'bg-primary-ink' : 'bg-muted-2'
								}` }
							/>
						}
						label={
							licensed
								? __( 'License active', 'wc-low-stock-alert' )
								: __( 'Activate license', 'wc-low-stock-alert' )
						}
					/>
				) : (
					/*
					 * In-app pricing screen, not the marketing site. The CTA
					 * used to be a `target="_blank"` link out of wp-admin,
					 * which asked a merchant to leave the thing they were
					 * configuring in order to read about it.
					 */
					<Button
						className="lsaw-btn--upgrade"
						label={ __( 'Upgrade to Pro', 'wc-low-stock-alert' ) }
						onClick={
							'pricing' === route?.name
								? () =>
										document
											.getElementById( 'lsaw-up-plans' )
											?.scrollIntoView()
								: goPricing
						}
					/>
				) }
			</div>
		</header>
	);
};

AppHeader.displayName = 'AppHeader';

export default AppHeader;
