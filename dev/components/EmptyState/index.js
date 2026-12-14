import React from 'react';
import { LuInbox } from 'react-icons/lu';
import Button from '@Components/Button';

/**
 * Icon + title + one line + optional CTA.
 *
 * The one line matters: an empty table that only says "No results" tells the
 * user nothing about what would put something there. The CTA matters just as
 * much — an empty state with no way out of it is a dead end, so every caller
 * that CAN offer a recovery action passes one.
 */
const EmptyState = ( {
	icon = null,
	title,
	description = '',
	action = null,
} ) => (
	<div className="px-5 py-12 text-center">
		<span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-pill bg-surface-2 text-muted-2 ring-1 ring-inset ring-line">
			{ icon || <LuInbox size={ 22 } /> }
		</span>
		<p className="m-0 mb-1.5 text-14 font-semibold tracking-snugger text-ink">
			{ title }
		</p>
		{ description && (
			<p className="mx-auto mb-5 mt-0 max-w-[42ch] text-12.5 leading-relaxed text-muted">
				{ description }
			</p>
		) }
		{ action && (
			<Button
				className="lsaw-btn--primary"
				label={ action.label }
				onClick={ action.onClick }
				icon={ action.icon }
			/>
		) }
	</div>
);

EmptyState.displayName = 'EmptyState';

export default EmptyState;
