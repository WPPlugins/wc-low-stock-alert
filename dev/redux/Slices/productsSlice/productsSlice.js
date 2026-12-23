import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { _n, sprintf } from '@wordpress/i18n';
import { API, route, resolveError, readPagination } from '@Utils/helper';
import { showNotification } from '../notificationSlice/notificationSlice';

/** Products with their threshold override, matched rule and watch state. */
export const fetchProducts = createAsyncThunk(
	'products/fetch',
	async ( _, { getState, rejectWithValue } ) => {
		try {
			const { filters, page, perPage } = getState().products;
			const response = await API.get( route( '/products' ), {
				params: { ...filters, page, per_page: perPage },
			} );

			return { ...response.data, ...readPagination( response ) };
		} catch ( e ) {
			return rejectWithValue( resolveError( e ) );
		}
	}
);

export const bulkUpdateProducts = createAsyncThunk(
	'products/bulk',
	async ( payload, { dispatch, rejectWithValue } ) => {
		try {
			const { data } = await API.post(
				route( '/products/bulk' ),
				payload
			);

			dispatch(
				showNotification( {
					type: 'success',
					message: sprintf(
						/* translators: %d: number of updated products. */
						_n(
							'Updated %d product.',
							'Updated %d products.',
							data.updated,
							'wc-low-stock-alert'
						),
						data.updated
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
	saving: false,
	bulkMode: false,
	selected: [],
	filters: { q: '', state: '' },
};

const productsSlice = createSlice( {
	name: 'products',
	initialState,
	reducers: {
		setProductFilter: ( state, action ) => {
			state.filters = { ...state.filters, ...action.payload };
			state.page = 1;
		},
		setProductPage: ( state, action ) => {
			state.page = action.payload;
			state.selected = [];
		},
		setProductPerPage: ( state, action ) => {
			state.perPage = action.payload;
			state.page = 1;
			state.selected = [];
		},
		toggleBulkMode: ( state ) => {
			state.bulkMode = ! state.bulkMode;
			state.selected = [];
		},
		toggleSelected: ( state, action ) => {
			const id = action.payload;

			state.selected = state.selected.includes( id )
				? state.selected.filter( ( item ) => item !== id )
				: [ ...state.selected, id ];
		},
		selectAll: ( state, action ) => {
			state.selected = action.payload
				? state.items.map( ( item ) => item.id )
				: [];
		},
	},
	extraReducers: ( builder ) => {
		builder
			.addCase( fetchProducts.pending, ( state ) => {
				state.status = 'loading';
				state.error = '';
			} )
			.addCase( fetchProducts.fulfilled, ( state, action ) => {
				state.status = 'succeeded';
				state.items = action.payload?.products ?? [];
				state.total = action.payload?.total ?? 0;
				state.totalPages = action.payload?.totalPages ?? 1;
			} )
			.addCase( fetchProducts.rejected, ( state, action ) => {
				state.status = 'failed';
				state.error = action.payload || '';
			} )
			.addCase( bulkUpdateProducts.pending, ( state ) => {
				state.saving = true;
			} )
			.addCase( bulkUpdateProducts.fulfilled, ( state ) => {
				state.saving = false;
				state.selected = [];
				state.bulkMode = false;
			} )
			.addCase( bulkUpdateProducts.rejected, ( state ) => {
				state.saving = false;
			} );
	},
} );

export const {
	setProductFilter,
	setProductPage,
	setProductPerPage,
	toggleBulkMode,
	toggleSelected,
	selectAll,
} = productsSlice.actions;
export default productsSlice.reducer;
