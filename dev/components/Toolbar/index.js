import React from 'react';
import { __ } from '@wordpress/i18n';
import { twMerge } from 'tailwind-merge';
import { LuSearch, LuX, LuChevronDown } from 'react-icons/lu';

/**
 * Search + filter selects + trailing actions. Wraps on narrow screens rather
 * than compressing its controls into unusable widths.
 *
 * Every control in here is 36px tall, the same as `.lsaw-btn`, so a search
 * field, three selects and an Export button in one row share a centre line.
 */
const Toolbar = ( { children, className = '' } ) => (
	<div className={ twMerge( 'lsaw-toolbar', className ) }>{ children }</div>
);

/**
 * The search field. Always first, always flexible — it is the control people
 * reach for before any dropdown.
 *
 * Carries its own magnifier and its own clear button. The input stays a real
 * `type="search"` — that is what assistive tech announces as a search field —
 * and WebKit's native clear affordance is suppressed in the stylesheet, since
 * it exists in exactly one browser engine and would otherwise sit beside our
 * own X in Chrome while Firefox users had no clear control at all.
 */
export const ToolbarSearch = ( {
	value,
	onChange,
	placeholder,
	id = 'lsaw-toolbar-search',
} ) => (
	<div className="relative flex min-w-[220px] flex-1 items-center">
		<label htmlFor={ id } className="sr-only">
			{ placeholder || __( 'Search', 'wc-low-stock-alert' ) }
		</label>
		<LuSearch
			size={ 14 }
			aria-hidden="true"
			className="pointer-events-none absolute left-3 text-muted-2"
		/>
		<input
			id={ id }
			type="search"
			value={ value }
			placeholder={ placeholder }
			onChange={ ( e ) => onChange( e.target.value ) }
			className="lsaw-control w-full pl-8 pr-8"
		/>
		{ value && (
			<button
				type="button"
				onClick={ () => onChange( '' ) }
				aria-label={ __( 'Clear search', 'wc-low-stock-alert' ) }
				className="absolute right-2 flex h-5 w-5 items-center justify-center rounded-pill border-0 bg-rule p-0 text-muted transition-colors hover:text-ink"
			>
				<LuX size={ 11 } />
			</button>
		) }
	</div>
);

/**
 * A filter dropdown. `options` is [{ value, label }]; the first entry is the
 * "all" case and carries an empty value.
 *
 * The chevron is drawn rather than left to the browser, and the label goes
 * full-strength ink once a filter is actually applied — a row of permanently
 * grey selects gives no clue which of them is narrowing the list.
 */
export const ToolbarSelect = ( { value, onChange, options, label, id } ) => (
	<div className="relative flex items-center">
		<label htmlFor={ id } className="sr-only">
			{ label }
		</label>
		<select
			id={ id }
			value={ value }
			onChange={ ( e ) => onChange( e.target.value ) }
			className={ twMerge(
				'lsaw-control appearance-none pr-8',
				value
					? 'border-tint-border bg-tint font-medium text-tint-ink'
					: 'text-muted'
			) }
		>
			{ options.map( ( option ) => (
				<option key={ option.value } value={ option.value }>
					{ option.label }
				</option>
			) ) }
		</select>
		<LuChevronDown
			size={ 13 }
			aria-hidden="true"
			className="pointer-events-none absolute right-2.5 text-muted-2"
		/>
	</div>
);

Toolbar.displayName = 'Toolbar';

export default Toolbar;
