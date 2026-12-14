import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { API, route, resolveError } from '@Utils/helper';

/** Dashboard cards, chart series and top products for one range. */
export const fetchStats = createAsyncThunk(
	'stats/fetch',
	async ( range, { rejectWithValue } ) => {
		try {
			const { data } = await API.get( route( '/stats' ), {
				params: { range },
			} );
			return data;
		} catch ( e ) {
			return rejectWithValue( resolveError( e ) );
		}
	}
);

const initialState = {
	range: 7,
	cards: {
		low_stock: 0,
		out_of_stock: 0,
		alerts: 0,
		sent: 0,
		failed: 0,
		pending: 0,
	},
	series: [],
	topProducts: [],
	status: 'idle',
	error: '',
};

const statsSlice = createSlice( {
	name: 'stats',
	initialState,
	reducers: {
		setRange: ( state, action ) => {
			state.range = action.payload;
		},
	},
	extraReducers: ( builder ) => {
		builder
			.addCase( fetchStats.pending, ( state ) => {
				state.status = 'loading';
				state.error = '';
			} )
			.addCase( fetchStats.fulfilled, ( state, action ) => {
				state.status = 'succeeded';
				state.cards = action.payload?.cards ?? initialState.cards;
				state.series = action.payload?.series ?? [];
				state.topProducts = action.payload?.top_products ?? [];
			} )
			.addCase( fetchStats.rejected, ( state, action ) => {
				state.status = 'failed';
				state.error = action.payload || '';
			} );
	},
} );

export const { setRange } = statsSlice.actions;
export default statsSlice.reducer;
