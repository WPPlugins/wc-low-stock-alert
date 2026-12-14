/**
 * Tailwind v3 — Low Stock Alert admin.
 *
 * Colors resolve to the `--lsaw-*` CSS variables declared in
 * assets/scss/admin.scss, so light/dark theming is a token swap on the app
 * root and never a class rewrite here.
 *
 * `important` is scoped to the mount node because Tailwind's global preflight
 * stays OFF (it would wreck wp-admin's own chrome). admin.scss ships a small
 * preflight scoped to `#lsaw-app` instead, and that ID-level rule would
 * otherwise outrank bare utility classes — notably `border-*`, which needs
 * `border-style: solid` from preflight to render at all.
 */
module.exports = {
	important: '#lsaw-app',
	content: ['./dev/**/*.{js,jsx,scss}'],
	darkMode: ['selector', '[data-theme="dark"]'],
	corePlugins: {
		// We render inside WP admin — never reset its base styles.
		preflight: false,
	},
	theme: {
		extend: {
			fontFamily: {
				// `font-sans` and `font-mono` resolve to the app's own stack
				// rather than Tailwind's defaults, so a utility can never
				// reintroduce wp-admin's proportional figures into a table.
				sans: ['var(--lsaw-font)'],
				mono: ['var(--lsaw-font-mono)'],
			},
			colors: {
				brand: {
					primary: 'var(--lsaw-primary)',
					secondary: 'var(--lsaw-secondary-color)',
					text: 'var(--lsaw-text-color)',
					subtitle: 'var(--lsaw-subtitle-color)',
					border: 'var(--lsaw-border)',
				},
				/*
				 * `primary` is the FILL — a background with white on it.
				 * `primary-ink` is the same hue retuned until it passes 4.5:1
				 * as text on the current surface. They are different values on
				 * the dark theme, and collapsing them is what put every
				 * `text-primary` label at 3.0:1 there.
				 */
				primary: {
					DEFAULT: 'var(--lsaw-primary)',
					hover: 'var(--lsaw-primary-hover)',
					active: 'var(--lsaw-primary-active)',
					ink: 'var(--lsaw-primary-ink)',
					on: 'var(--lsaw-primary-on)',
					// Kept: the 2.x screens still name these.
					dark: 'var(--lsaw-primary-hover)',
					light: 'var(--lsaw-primary-light)',
				},
				ink: 'var(--lsaw-text-color)',
				muted: 'var(--lsaw-subtitle-color)',
				'muted-2': 'var(--lsaw-muted-2)',
				surface: {
					DEFAULT: 'var(--lsaw-surface)',
					2: 'var(--lsaw-surface-2)',
				},
				body: 'var(--lsaw-body-background)',
				// Three border weights, three names. `line` and `edge` are
				// both the card weight: they were two different values used
				// interchangeably, which is why no two cards matched.
				line: 'var(--lsaw-border)',
				edge: 'var(--lsaw-border)',
				strong: 'var(--lsaw-border-strong)',
				rule: 'var(--lsaw-rule)',
				navactive: 'var(--lsaw-nav-active-bg)',
				tint: {
					DEFAULT: 'var(--lsaw-tint)',
					weak: 'var(--lsaw-tint-weak)',
					ink: 'var(--lsaw-tint-ink)',
					border: 'var(--lsaw-tint-border)',
				},
				addon: {
					DEFAULT: 'var(--lsaw-addon-bg)',
					border: 'var(--lsaw-addon-border)',
					ink: 'var(--lsaw-addon-ink)',
				},
				danger: {
					DEFAULT: 'var(--lsaw-danger-bg)',
					border: 'var(--lsaw-danger-border)',
					ink: 'var(--lsaw-danger-ink)',
				},
				warn: {
					DEFAULT: 'var(--lsaw-warn-bg)',
					border: 'var(--lsaw-warn-border)',
					ink: 'var(--lsaw-warn-ink)',
				},
				success: {
					DEFAULT: 'var(--lsaw-success-bg)',
					border: 'var(--lsaw-success-border)',
					ink: 'var(--lsaw-success-ink)',
				},
				series: {
					low: 'var(--lsaw-series-low)',
					out: 'var(--lsaw-series-out)',
					back: 'var(--lsaw-series-back)',
				},
			},
			boxShadow: {
				xs: 'var(--lsaw-shadow-xs)',
				card: 'var(--lsaw-shadow)',
				pop: 'var(--lsaw-shadow-md)',
				float: 'var(--lsaw-shadow-lg)',
				focus: 'var(--lsaw-focus-ring)',
			},
			borderRadius: {
				/*
				 * The radius scale, named by role rather than by size, and
				 * resolving to the same variables the SCSS component layer
				 * uses. Before this the app had eight radii in play — 2, 4, 5,
				 * 6, 7, 8px plus a `rounded-card` that was 4px while
				 * `.lsaw-panel` was 6px — so a chip, the card holding it and
				 * the table beside it all curved differently.
				 */
				control: 'var(--lsaw-r-sm)',
				card: 'var(--lsaw-r-md)',
				panel: 'var(--lsaw-r-md)',
				float: 'var(--lsaw-r-lg)',
				pill: 'var(--lsaw-r-pill)',
			},
			spacing: {
				// 4.5 (18px) is used by the settings save rows and was not in
				// Tailwind's default scale, so `pt-4.5` silently emitted
				// nothing and the Save button sat flush against its divider.
				4.5: '1.125rem',
			},
			fontSize: {
				// The design spec's type ramp, named by pixel size so a
				// component reads the same as the spec it was built from.
				9: ['0.5625rem', { lineHeight: '0.75rem' }],
				10.5: ['0.656rem', { lineHeight: '0.875rem' }],
				11: ['0.6875rem', { lineHeight: '1rem' }],
				11.5: ['0.719rem', { lineHeight: '1.05rem' }],
				12: ['0.75rem', { lineHeight: '1.1rem' }],
				12.5: ['0.781rem', { lineHeight: '1.15rem' }],
				13: ['0.8125rem', { lineHeight: '1.2rem' }],
				14: ['0.875rem', { lineHeight: '1.3rem' }],
				15: ['0.9375rem', { lineHeight: '1.375rem' }],
				19: ['1.1875rem', { lineHeight: '1.5rem' }],
				27: ['1.6875rem', { lineHeight: '1.875rem' }],
			},
			letterSpacing: {
				// Large type needs negative tracking to stop looking loose;
				// uppercase micro-labels need positive tracking to stay
				// readable. Both are tokens so a heading cannot drift.
				tight: '-0.012em',
				snugger: '-0.006em',
				caps: '0.06em',
			},
		},
	},
	plugins: [],
};
