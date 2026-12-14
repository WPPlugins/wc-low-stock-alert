import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { __ } from '@wordpress/i18n';
import { API, route, bootstrapSettings, resolveError } from '@Utils/helper';
import { showNotification } from '../notificationSlice/notificationSlice';

/**
 * Plugin settings.
 *
 * Seeded from the PHP bootstrap so every screen renders real values on first
 * paint, then refetched to stay authoritative. The shape is the grouped one the
 * REST layer returns: general / email / alerts / roles / theme.
 */
export const fetchSettings = createAsyncThunk(
	'settings/fetch',
	async ( _, thunkAPI ) => {
		try {
			const { data } = await API.get( route( '/settings' ) );
			return data;
		} catch ( e ) {
			const message = resolveError( e );
			thunkAPI.dispatch(
				showNotification( { message, isShow: true, type: 'error' } )
			);
			return thunkAPI.rejectWithValue( message );
		}
	}
);

/**
 * Persist a partial settings payload.
 *
 * Partial on purpose: each Settings tab posts only its own section, so saving
 * Email cannot clobber a concurrent change to Alerts.
 */
export const saveSettings = createAsyncThunk(
	'settings/save',
	async ( payload, thunkAPI ) => {
		try {
			const { data } = await API.post( route( '/settings' ), payload );

			thunkAPI.dispatch(
				showNotification( {
					message: __( 'Settings saved.', 'wc-low-stock-alert' ),
					isShow: true,
					type: 'success',
				} )
			);

			return data;
		} catch ( e ) {
			const message = resolveError( e );
			thunkAPI.dispatch(
				showNotification( { message, isShow: true, type: 'error' } )
			);
			return thunkAPI.rejectWithValue( message );
		}
	}
);

const DEFAULTS = {
	general: { enabled: true, default_threshold: 5, default_recipients: [] },
	email: { from_name: '', from_address: '', subject: '', message: '' },
	alerts: {
		prevent_duplicates: true,
		default_cooldown: 21600,
		alert_back_in_stock: false,
	},
	roles: {},
	theme: 'light',
};

/**
 * Merge server data over the defaults one section deep, so a section the server
 * omits keeps its defaults instead of becoming undefined and crashing a form.
 *
 * @param {Object} base     Current state.
 * @param {Object} incoming Server payload.
 * @return {Object} Merged settings.
 */
const merge = ( base, incoming ) => {
	if ( ! incoming ) {
		return base;
	}

	const next = { ...base };

	Object.keys( DEFAULTS ).forEach( ( section ) => {
		if ( incoming[ section ] === undefined ) {
			return;
		}

		next[ section ] =
			'object' === typeof DEFAULTS[ section ] &&
			! Array.isArray( DEFAULTS[ section ] )
				? { ...base[ section ], ...incoming[ section ] }
				: incoming[ section ];
	} );

	return next;
};

const initialState = {
	data: merge( DEFAULTS, bootstrapSettings ),
	loading: false,
	saving: false,
};

const settingsSlice = createSlice( {
	name: 'settings',
	initialState,
	reducers: {
		setThemeSetting: ( state, action ) => {
			state.data.theme = action.payload;
		},
	},
	extraReducers: ( builder ) => {
		builder
			.addCase( fetchSettings.pending, ( state ) => {
				state.loading = true;
			} )
			.addCase( fetchSettings.fulfilled, ( state, action ) => {
				state.loading = false;
				state.data = merge( state.data, action.payload );
			} )
			.addCase( fetchSettings.rejected, ( state ) => {
				state.loading = false;
			} )
			.addCase( saveSettings.pending, ( state ) => {
				state.saving = true;
			} )
			.addCase( saveSettings.fulfilled, ( state, action ) => {
				state.saving = false;
				state.data = merge( state.data, action.payload );
			} )
			.addCase( saveSettings.rejected, ( state ) => {
				state.saving = false;
			} );
	},
} );

export const { setThemeSetting } = settingsSlice.actions;
export default settingsSlice.reducer;
