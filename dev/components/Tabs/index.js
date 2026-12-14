import React from 'react';

/**
 * Two-column tab layout: a nav rail on the left, the active panel on the right.
 *
 * Controlled on purpose — the caller owns `activeSlug` and reacts to
 * `onSelect`, so the URL stays the single source of truth for which tab is
 * open and this component holds no state of its own.
 *
 * Tab shape:
 *   {
 *     slug:     string     — URL segment for the tab
 *     title:    string     — bold label
 *     subTitle: string     — small label under the title (optional)
 *     icon:     Component  — react-icons component (optional)
 *     badge:    ReactNode  — pinned to the right edge of the row (optional)
 *     content:  ReactNode  — rendered on the right when active
 *   }
 */
const Tabs = ( { tabs, activeSlug, onSelect } ) => {
	const active = tabs.find( ( tab ) => tab.slug === activeSlug ) || tabs[ 0 ];

	return (
		<div className="flex w-full flex-col items-start gap-5 lg:flex-row">
			{ /*
			 * A bordered panel, not a shadowed one. The rail is a sibling of
			 * the content panel beside it, so the two have to read as the same
			 * kind of surface — a shadow on one of them made the rail look
			 * like a floating menu over the page.
			 */ }
			<nav
				aria-label={ active?.navLabel }
				className="w-full shrink-0 rounded-panel border border-line bg-surface p-2 lg:w-[288px]"
			>
				<div className="flex gap-0.5 overflow-x-auto lg:flex-col lg:overflow-visible">
					{ tabs.map( ( tab ) => {
						const isActive = active?.slug === tab.slug;
						const Icon = tab.icon;

						return (
							<button
								key={ tab.slug }
								type="button"
								onClick={ () => onSelect( tab.slug ) }
								aria-current={ isActive ? 'page' : undefined }
								className={ `relative flex shrink-0 items-start gap-2.5 rounded-control px-3 py-2.5 text-left transition-colors ${
									isActive
										? 'bg-navactive'
										: 'hover:bg-surface-2'
								}` }
							>
								{ /*
								 * A 3px bar on the active row, the same marker
								 * wp-admin puts on its own current submenu
								 * item. A tinted fill alone is ambiguous next
								 * to the hover fill on the row above it.
								 */ }
								{ isActive && (
									<span
										aria-hidden="true"
										className="absolute inset-y-1.5 left-0 hidden w-[3px] rounded-pill bg-primary lg:block"
									/>
								) }

								{ Icon && (
									<Icon
										size={ 17 }
										className={ `mt-px shrink-0 ${
											isActive
												? 'text-primary-ink'
												: 'text-muted-2'
										}` }
									/>
								) }

								<span className="min-w-0">
									<span
										className={ `block text-13 font-medium leading-5 ${
											isActive
												? 'text-primary-ink'
												: 'text-ink'
										}` }
									>
										{ tab.title }
									</span>
									{ tab.subTitle && (
										<span
											className={ `hidden text-11 leading-4 lg:block ${
												isActive
													? 'text-tint-ink'
													: 'text-muted'
											}` }
										>
											{ tab.subTitle }
										</span>
									) }
								</span>

								{ /* Pinned right so badges line up down the rail
								    regardless of how long each label runs. */ }
								{ tab.badge && (
									<span className="ml-auto shrink-0 self-center">
										{ tab.badge }
									</span>
								) }
							</button>
						);
					} ) }
				</div>
			</nav>

			<div className="min-w-0 flex-1">{ active?.content }</div>
		</div>
	);
};

Tabs.displayName = 'Tabs';

export default Tabs;
