import { createSlice } from '@reduxjs/toolkit';

/**
 * Global toast channel. Every thunk reports success/failure through
 * `showNotification` — components never call alert().
 */
const initialState = {
	isShow: false,
	message: '',
	type: 'success', // 'success' | 'error'
};

const notificationSlice = createSlice( {
	name: 'notification',
	initialState,
	reducers: {
		showNotification: ( state, action ) => {
			state.isShow = action.payload?.isShow ?? true;
			state.message = action.payload?.message ?? '';
			state.type = action.payload?.type ?? 'success';
		},
		hideNotification: ( state ) => {
			state.isShow = false;
		},
	},
} );

export const { showNotification, hideNotification } = notificationSlice.actions;
export default notificationSlice.reducer;
