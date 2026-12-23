import React from 'react';
import { __, sprintf } from '@wordpress/i18n';
import { LuPackageCheck } from 'react-icons/lu';
import Badge from '@Components/Badge';
import { stockStateLabel } from '@Utils/helper';

/** The products that are not healthy right now, worst first. */
const AttentionList = ( { items } ) => {
	if ( ! items.length ) {
		return (
			<div className="flex flex-1 flex-col items-center justify-center gap-2 py-8 text-center text-12.5 text-muted">
				<LuPackageCheck size={ 22 } aria-hidden="true" />
				{ __(
					'Every tracked product is healthy.',
					'wc-low-stock-alert'
				) }
			</div>
		);
	}

	return (
		<ul className="m-0 list-none p-0">
			{ items.map( ( item ) => (
				<li
					key={ item.id }
					className="m-0 flex items-center gap-3 border-b border-rule py-2.5 last:border-b-0"
				>
					<img
						src={ item.image }
						alt=""
						className="h-9 w-9 shrink-0 rounded-control border border-line object-cover"
					/>
					<span className="min-w-0 flex-1">
						<a
							href={ item.edit_url }
							className="block truncate text-12.5 font-medium text-ink no-underline hover:underline"
						>
							{ item.name }
						</a>
						<span className="block truncate text-11.5 text-muted">
							{ sprintf(
								/* translators: 1: stock quantity, 2: threshold, 3: SKU. */
								__(
									'Stock %1$d / %2$d · %3$s',
									'wc-low-stock-alert'
								),
								item.stock,
								item.threshold,
								item.sku || '—'
							) }
						</span>
					</span>
					<Badge variant={ item.state }>
						{ stockStateLabel( item.state ) }
					</Badge>
				</li>
			) ) }
		</ul>
	);
};

AttentionList.displayName = 'AttentionList';

export default AttentionList;
