import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { __ } from '@wordpress/i18n';
import {
	API,
	route,
	resolveError,
	bootstrapAddons,
	bootstrapActiveAddons,
} from '@Utils/helper';
import { showNotification } from '../notificationSlice/notificationSlice';

export const fetchAddons = createAsyncThunk(
	'addons/fetch',
	async ( _, { rejectWithValue } ) => {
		try {
			const { data } = await API.get( route( '/addons' ) );
			return data;
		} catch ( e ) {
			return rejectWithValue( resolveError( e ) );
		}
	}
);

/**
 * Toggle one addon.
 *
 * The server returns the WHOLE new active list, and the reducer REPLACES state
 * with it rather than patching the one key that was clicked — deactivating an
 * addon cascades to its dependents, so more changes than the click implies.
 */
export const toggleAddon = createAsyncThunk(
	'addons/toggle',
	async ( { key, activate }, { dispatch, rejectWithValue } ) => {
		try {
			const { data } = await API.post(
				route(
					`/addons/${ key }/${ activate ? 'activate' : 'deactivate' }`
				)
			);

			dispatch(
				showNotification( {
					type: 'success',
					message: activate
						? __( 'Add-on activated.', 'wc-low-stock-alert' )
						: __( 'Add-on deactivated.', 'wc-low-stock-alert' ),
				} )
			);

			return data;
		} catch ( e ) {
			const message = resolveError( e );
			dispatch( showNotification( { type: 'error', message } ) );
			return rejectWithValue( message );
		}
	}
);

export const testAddon = createAsyncThunk(
	'addons/test',
	async ( key, { dispatch, rejectWithValue } ) => {
		try {
			const { data } = await API.post( route( `/addons/${ key }/test` ) );

			dispatch(
				showNotification( {
					type: data.ok ? 'success' : 'error',
					message: data.message,
				} )
			);

			return data;
		} catch ( e ) {
			const message = resolveError( e );
			dispatch( showNotification( { type: 'error', message } ) );
			return rejectWithValue( message );
		}
	}
);

const initialState = {
	// Seeded from the bootstrap payload so the Add-ons screen and the Settings
	// tab rail render correctly on first paint, before any request lands.
	items: bootstrapAddons || [],
	active: bootstrapActiveAddons || [],
	status: 'idle',
	error: '',
	busy: '',
	search: '',
};

const addonsSlice = createSlice( {
	name: 'addons',
	initialState,
	reducers: {
		setAddonSearch: ( state, action ) => {
			state.search = action.payload;
		},
	},
	extraReducers: ( builder ) => {
		builder
			.addCase( fetchAddons.pending, ( state ) => {
				state.status = 'loading';
			} )
			.addCase( fetchAddons.fulfilled, ( state, action ) => {
				state.status = 'succeeded';
				state.items = action.payload?.addons ?? [];
				state.active = action.payload?.active_addons ?? [];
			} )
			.addCase( fetchAddons.rejected, ( state, action ) => {
				state.status = 'failed';
				state.error = action.payload || '';
			} )
			.addCase( toggleAddon.pending, ( state, action ) => {
				state.busy = action.meta.arg.key;
			} )
			.addCase( toggleAddon.fulfilled, ( state, action ) => {
				state.busy = '';
				state.items = action.payload?.addons ?? state.items;
				state.active = action.payload?.active_addons ?? state.active;
			} )
			.addCase( toggleAddon.rejected, ( state ) => {
				state.busy = '';
			} )
			// testAddon had no reducers, so nothing ever set `busy` for it and
			// its buttons could not show a pending state. Its thunk argument is
			// the bare key, not toggleAddon's { key, activate } object.
			.addCase( testAddon.pending, ( state, action ) => {
				state.busy = action.meta.arg;
			} )
			.addCase( testAddon.fulfilled, ( state ) => {
				state.busy = '';
			} )
			.addCase( testAddon.rejected, ( state ) => {
				state.busy = '';
			} );
	},
} );

export const { setAddonSearch } = addonsSlice.actions;
export default addonsSlice.reducer;
