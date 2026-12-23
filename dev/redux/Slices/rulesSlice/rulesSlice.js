import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { __ } from '@wordpress/i18n';
import { API, route, resolveError } from '@Utils/helper';
import { showNotification } from '../notificationSlice/notificationSlice';

/**
 * Alert rules.
 *
 * Filters live in the slice rather than in component state, so a filter change
 * is one dispatch and the screen never has to hold a parallel copy of it.
 */
export const fetchRules = createAsyncThunk(
	'rules/fetch',
	async ( _, { rejectWithValue } ) => {
		try {
			const { data } = await API.get( route( '/rules' ) );
			return data;
		} catch ( e ) {
			return rejectWithValue( resolveError( e ) );
		}
	}
);

export const saveRule = createAsyncThunk(
	'rules/save',
	async ( { id, values }, { dispatch, rejectWithValue } ) => {
		try {
			const { data } = id
				? await API.put( route( `/rules/${ id }` ), values )
				: await API.post( route( '/rules' ), values );

			dispatch(
				showNotification( {
					type: 'success',
					message: id
						? __( 'Rule updated.', 'wc-low-stock-alert' )
						: __( 'Rule created.', 'wc-low-stock-alert' ),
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

export const deleteRule = createAsyncThunk(
	'rules/delete',
	async ( id, { dispatch, rejectWithValue } ) => {
		try {
			await API.delete( route( `/rules/${ id }` ) );
			dispatch(
				showNotification( {
					type: 'success',
					message: __( 'Rule deleted.', 'wc-low-stock-alert' ),
				} )
			);
			return id;
		} catch ( e ) {
			const message = resolveError( e );
			dispatch( showNotification( { type: 'error', message } ) );
			return rejectWithValue( message );
		}
	}
);

export const reorderRules = createAsyncThunk(
	'rules/reorder',
	async ( order, { dispatch, rejectWithValue } ) => {
		try {
			// The whole new order goes in one request, not one request per row
			// moved — a drag across four positions is still a single write.
			const { data } = await API.post( route( '/rules/reorder' ), {
				order,
			} );
			return data;
		} catch ( e ) {
			const message = resolveError( e );
			dispatch( showNotification( { type: 'error', message } ) );
			return rejectWithValue( message );
		}
	}
);

const initialState = {
	items: [],
	total: 0,
	limit: 0,
	status: 'idle',
	saving: false,
	error: '',
	filters: { q: '', enabled: '', scope: '' },
};

const rulesSlice = createSlice( {
	name: 'rules',
	initialState,
	reducers: {
		setRuleFilter: ( state, action ) => {
			state.filters = { ...state.filters, ...action.payload };
		},
	},
	extraReducers: ( builder ) => {
		builder
			.addCase( fetchRules.pending, ( state ) => {
				state.status = 'loading';
				state.error = '';
			} )
			.addCase( fetchRules.fulfilled, ( state, action ) => {
				state.status = 'succeeded';
				state.items = action.payload?.rules ?? [];
				state.total = action.payload?.total ?? 0;
				state.limit = action.payload?.limit ?? 0;
			} )
			.addCase( fetchRules.rejected, ( state, action ) => {
				state.status = 'failed';
				state.error = action.payload || '';
			} )
			.addCase( saveRule.pending, ( state ) => {
				state.saving = true;
			} )
			.addCase( saveRule.fulfilled, ( state, action ) => {
				state.saving = false;
				const saved = action.payload;
				const index = state.items.findIndex(
					( rule ) => rule.id === saved.id
				);

				if ( index >= 0 ) {
					state.items[ index ] = saved;
				} else {
					state.items.push( saved );
					state.total += 1;
				}
			} )
			.addCase( saveRule.rejected, ( state ) => {
				state.saving = false;
			} )
			.addCase( deleteRule.fulfilled, ( state, action ) => {
				state.items = state.items.filter(
					( rule ) => rule.id !== action.payload
				);
				state.total = Math.max( 0, state.total - 1 );
			} )
			.addCase( reorderRules.fulfilled, ( state, action ) => {
				state.items = action.payload?.rules ?? state.items;
			} );
	},
} );

export const { setRuleFilter } = rulesSlice.actions;
export default rulesSlice.reducer;
