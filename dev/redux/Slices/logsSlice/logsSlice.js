import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { __, _n, sprintf } from '@wordpress/i18n';
import { API, route, resolveError, readPagination } from '@Utils/helper';
import { showNotification } from '../notificationSlice/notificationSlice';

/**
 * Notification logs.
 *
 * Every filter goes to the server. The 2.x screen fetched 200 rows and filtered
 * them in the browser, which quietly broke on any store with real volume — a
 * store with 40,000 rows has to behave exactly like one with 12.
 */
export const fetchLogs = createAsyncThunk(
	'logs/fetch',
	async ( _, { getState, rejectWithValue } ) => {
		try {
			const { filters, page, perPage } = getState().logs;
			const response = await API.get( route( '/logs' ), {
				params: { ...filters, page, per_page: perPage },
			} );

			return { ...response.data, ...readPagination( response ) };
		} catch ( e ) {
			return rejectWithValue( resolveError( e ) );
		}
	}
);

export const retryLog = createAsyncThunk(
	'logs/retry',
	async ( id, { dispatch, rejectWithValue } ) => {
		try {
			const { data } = await API.post( route( `/logs/${ id }/retry` ) );
			dispatch(
				showNotification( {
					type: 'success',
					message: __( 'Notification re-sent.', 'wc-low-stock-alert' ),
				} )
			);
			return data;
		} catch ( e ) {
			const message = resolveError( e );
			dispatch( showNotification( { type: 'error', message } ) );

			// The server records the attempt BEFORE it answers, so a failed retry
			// has still written a row. Without this refetch the table silently
			// disagrees with the database until something else reloads it.
			dispatch( fetchLogs() );

			return rejectWithValue( message );
		}
	}
);

export const exportLogs = createAsyncThunk(
	'logs/export',
	async ( _, { getState, dispatch, rejectWithValue } ) => {
		try {
			const { filters } = getState().logs;
			const { data } = await API.get( route( '/logs/export' ), {
				params: filters,
			} );

			// Built client-side from the server's CSV string so the download carries
			// the whole filtered set, not just the page on screen.
			const blob = new Blob( [ data.csv ], {
				type: 'text/csv;charset=utf-8;',
			} );
			const url = window.URL.createObjectURL( blob );
			const link = document.createElement( 'a' );

			link.href = url;
			link.download = data.filename;
			document.body.appendChild( link );
			link.click();
			document.body.removeChild( link );
			window.URL.revokeObjectURL( url );

			dispatch(
				showNotification( {
					type: 'success',
					message: sprintf(
						/* translators: %d: number of exported rows. */
						_n(
							'Exported %d row.',
							'Exported %d rows.',
							data.rows,
							'wc-low-stock-alert'
						),
						data.rows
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
	total: 0,
	totalPages: 1,
	page: 1,
	perPage: 10,
	status: 'idle',
	error: '',
	exporting: false,
	retrying: 0,
	filters: {
		q: '',
		status: '',
		channel: '',
		alert_type: '',
		from: '',
		to: '',
	},
};

const logsSlice = createSlice( {
	name: 'logs',
	initialState,
	reducers: {
		setLogFilter: ( state, action ) => {
			state.filters = { ...state.filters, ...action.payload };
			// Any filter change resets to page one: staying on page 7 of a
			// result set that now has two pages shows an empty table.
			state.page = 1;
		},
		setLogPage: ( state, action ) => {
			state.page = action.payload;
		},
		setLogPerPage: ( state, action ) => {
			state.perPage = action.payload;
			state.page = 1;
		},
		/*
		 * Reset every filter at once. The no-results empty state offers this
		 * as its recovery action: with six filters in the toolbar, clearing
		 * them one at a time to find out which one emptied the list is not a
		 * reasonable thing to ask of anyone.
		 */
		clearLogFilters: ( state ) => {
			state.filters = { ...initialState.filters };
			state.page = 1;
		},
	},
	extraReducers: ( builder ) => {
		builder
			.addCase( fetchLogs.pending, ( state ) => {
				state.status = 'loading';
				state.error = '';
			} )
			.addCase( fetchLogs.fulfilled, ( state, action ) => {
				state.status = 'succeeded';
				state.items = action.payload?.logs ?? [];
				state.total = action.payload?.total ?? 0;
				state.totalPages = action.payload?.totalPages ?? 1;
			} )
			.addCase( fetchLogs.rejected, ( state, action ) => {
				state.status = 'failed';
				state.error = action.payload || '';
			} )
			.addCase( retryLog.pending, ( state, action ) => {
				state.retrying = action.meta.arg;
			} )
			.addCase( retryLog.fulfilled, ( state, action ) => {
				state.retrying = 0;
				// A retry writes a NEW row; the failed one stays as it is.
				if ( action.payload?.log ) {
					state.items.unshift( action.payload.log );
					state.total += 1;
				}
			} )
			.addCase( retryLog.rejected, ( state ) => {
				state.retrying = 0;
			} )
			.addCase( exportLogs.pending, ( state ) => {
				state.exporting = true;
			} )
			.addCase( exportLogs.fulfilled, ( state ) => {
				state.exporting = false;
			} )
			.addCase( exportLogs.rejected, ( state ) => {
				state.exporting = false;
			} );
	},
} );

export const { setLogFilter, clearLogFilters, setLogPage, setLogPerPage } =
	logsSlice.actions;
export default logsSlice.reducer;
