import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { __, sprintf } from '@wordpress/i18n';
import { API, route, resolveError } from '@Utils/helper';
import { showNotification } from '../notificationSlice/notificationSlice';

/** WordPress roles with their resolved user counts, plus the reach summary. */
export const fetchRoles = createAsyncThunk(
	'roles/fetch',
	async ( _, { rejectWithValue } ) => {
		try {
			const { data } = await API.get( route( '/roles' ) );

			return {
				roles: data?.roles ?? [],
				reach: data?.reach ?? { count: 0, emails: [], fallback: false },
			};
		} catch ( e ) {
			return rejectWithValue( resolveError( e ) );
		}
	}
);

export const sendTestEmail = createAsyncThunk(
	'roles/testEmail',
	async ( email, { dispatch, rejectWithValue } ) => {
		try {
			const { data } = await API.post( route( '/test-email' ), {
				email,
			} );

			dispatch(
				showNotification( {
					type: 'success',
					message: sprintf(
						/* translators: %s: email address. */
						__( 'Test alert sent to %s.', 'wc-low-stock-alert' ),
						data.recipient
					),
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
	items: [],
	/** Who the saved settings currently alert: { count, emails, fallback }. */
	reach: { count: 0, emails: [], fallback: false },
	status: 'idle',
	error: '',
	sending: false,
};

const rolesSlice = createSlice( {
	name: 'roles',
	initialState,
	extraReducers: ( builder ) => {
		builder
			.addCase( fetchRoles.pending, ( state ) => {
				state.status = 'loading';
			} )
			.addCase( fetchRoles.fulfilled, ( state, action ) => {
				state.status = 'succeeded';
				state.items = action.payload.roles;
				state.reach = action.payload.reach;
			} )
			.addCase( fetchRoles.rejected, ( state, action ) => {
				state.status = 'failed';
				state.error = action.payload || '';
			} )
			.addCase( sendTestEmail.pending, ( state ) => {
				state.sending = true;
			} )
			.addCase( sendTestEmail.fulfilled, ( state ) => {
				state.sending = false;
			} )
			.addCase( sendTestEmail.rejected, ( state ) => {
				state.sending = false;
			} );
	},
	reducers: {},
} );

export default rolesSlice.reducer;
