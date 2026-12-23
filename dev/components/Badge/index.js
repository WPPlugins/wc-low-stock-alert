import React from 'react';
import { twMerge } from 'tailwind-merge';

/**
 * Status pill. One `variant` prop, never a colour prop — the semantics live
 * here so a status renders identically on every screen, and dark mode is a
 * token swap rather than a per-call-site fix.
 */
const VARIANTS = {
	low_stock: 'lsaw-badge--low',
	out_of_stock: 'lsaw-badge--out',
	on_backorder: 'lsaw-badge--backorder',
	back_in_stock: 'lsaw-badge--info',
	in_stock: 'lsaw-badge--sent',
	sent: 'lsaw-badge--sent',
	failed: 'lsaw-badge--out',
	pending: 'lsaw-badge--pending',
};

const Badge = ( { variant = 'pending', children, className = '' } ) => (
	<span
		className={ twMerge(
			'lsaw-badge',
			VARIANTS[ variant ] || 'lsaw-badge--pending',
			className
		) }
	>
		{ children }
	</span>
);

Badge.displayName = 'Badge';

export default Badge;
