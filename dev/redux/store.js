import { configureStore } from '@reduxjs/toolkit';
import settingsReducer from './Slices/settingsSlice/settingsSlice';
import notificationReducer from './Slices/notificationSlice/notificationSlice';
import rulesReducer from './Slices/rulesSlice/rulesSlice';
import logsReducer from './Slices/logsSlice/logsSlice';
import productsReducer from './Slices/productsSlice/productsSlice';
import statsReducer from './Slices/statsSlice/statsSlice';
import addonsReducer from './Slices/addonsSlice/addonsSlice';
import rolesReducer from './Slices/rolesSlice/rolesSlice';

import logger from 'redux-logger';

let middleware = [];

if ( process.env.NODE_ENV !== 'production' ) {
	middleware = [ logger ];
}

const store = configureStore( {
	reducer: {
		settings: settingsReducer,
		notification: notificationReducer,
		rules: rulesReducer,
		logs: logsReducer,
		products: productsReducer,
		stats: statsReducer,
		addons: addonsReducer,
		roles: rolesReducer,
	},
	middleware: ( getDefaultMiddleware ) =>
		getDefaultMiddleware().concat( ...middleware ),
} );

export default store;
