import React, { useState, useEffect } from 'react';
import { __ } from '@wordpress/i18n';
import { createRoot } from 'react-dom/client';
import { Provider, useDispatch } from 'react-redux';
import store from '@Redux/store';
import { saveSettings } from '@Redux/Slices/settingsSlice/settingsSlice';
import AppHeader from '@Components/AppHeader';
import Notification from '@Components/Notification';
import AddonsPage from '@Pages/AddonsPage';
import DashboardPage from '@Pages/DashboardPage';
import LogsPage from '@Pages/LogsPage';
import NotificationsPage from '@Pages/NotificationsPage';
import PricingPage from '@Pages/PricingPage';
import ProductsPage from '@Pages/ProductsPage';
import ReportsPage from '@Pages/ReportsPage';
import RuleEditPage from '@Pages/RuleEditPage';
import RulesPage from '@Pages/RulesPage';
import SettingsPage from '@Pages/SettingsPage';
import WhatsNewPage from '@Pages/WhatsNewPage';
import { bootstrapTheme, canManage } from '@Utils/helper';
import { initialTheme, applyTheme } from './theme';
import { parseRoute, go } from './router';
import { bindAdminMenu, highlightAdminMenu } from './adminMenu';

import '../assets/scss/admin.scss';
import '../assets/scss/upgrade.scss';

/**
 * App shell.
 *
 * The header spans the admin canvas; the routed screen sits below it inside the
 * page shell's fixed metrics. Navigation is hash-based, so switching screens
 * never reloads wp-admin and the browser Back button keeps working.
 */
const App = () => {
	const dispatch = useDispatch();
	const [ theme, setThemeState ] = useState( () =>
		initialTheme( bootstrapTheme )
	);
	const [ route, setRoute ] = useState( parseRoute() );

	useEffect( () => {
		applyTheme( theme );
	}, [ theme ] );

	useEffect( () => {
		const onHash = () => {
			setRoute( parseRoute() );
			// A new screen starts at its top, not wherever the last one was left.
			window.scrollTo( 0, 0 );
		};

		window.addEventListener( 'hashchange', onHash );

		return () => window.removeEventListener( 'hashchange', onHash );
	}, [] );

	// wp-admin's submenu is plain server-rendered HTML pointing at eight
	// different page slugs, so every click reloads the whole admin. Repoint it
	// at the hash router once, then keep its highlight in step with the route.
	useEffect( () => bindAdminMenu( go ), [] );

	useEffect( () => {
		highlightAdminMenu( route );
	}, [ route ] );

	/**
	 * Apply the theme immediately, then persist it to user meta so the choice
	 * follows the user to another browser. The paint does not wait on the save.
	 */
	const setTheme = ( next ) => {
		setThemeState( next );
		dispatch( saveSettings( { theme: next } ) );
	};

	if ( ! canManage ) {
		return (
			<div className="lsaw-page">
				<div className="lsaw-notice lsaw-notice--warn" role="alert">
					{
						// Belt and braces: the menu and every REST route already
						// check the capability, so this only shows if someone
						// reaches the mount node another way.
						__( 'You do not have permission to manage stock alerts.', 'wc-low-stock-alert' )
					}
				</div>
			</div>
		);
	}

	const screens = {
		dashboard: <DashboardPage />,
		rules: <RulesPage />,
		'rule-edit': <RuleEditPage route={ route } />,
		notifications: <NotificationsPage />,
		logs: <LogsPage />,
		products: <ProductsPage />,
		reports: <ReportsPage />,
		addons: <AddonsPage />,
		pricing: <PricingPage />,
		settings: (
			<SettingsPage
				tab={ route.tab }
				theme={ theme }
				setTheme={ setTheme }
			/>
		),
		whatsnew: <WhatsNewPage go={ go } />,
	};

	return (
		<>
			<AppHeader route={ route } theme={ theme } setTheme={ setTheme } />
			<div className="lsaw-page">
				<Notification />
				{ screens[ route.name ] || screens.dashboard }
			</div>
		</>
	);
};

/**
 * Admin entry. PHP prints a single mount node (<div id="lsaw-app">) on each
 * plugin screen; the Redux-wrapped app mounts there.
 */
document.addEventListener( 'DOMContentLoaded', () => {
	const el = document.getElementById( 'lsaw-app' );

	if ( ! el ) {
		return;
	}

	createRoot( el ).render(
		<Provider store={ store }>
			<App />
		</Provider>
	);
} );
