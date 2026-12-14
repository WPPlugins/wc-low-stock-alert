const defaultConfig = require('@wordpress/scripts/config/webpack.config');
const { CleanWebpackPlugin } = require('clean-webpack-plugin');
const path = require('path');

// Single source of truth — must match wc-low-stock-alert.php's LSAW_VERSION
// constant so PHP's wp_enqueue_script(`build/admin.{VERSION}.js`) resolves to
// the file webpack actually emitted. This is our cache-busting contract.
const LSAW_VERSION = require('./package.json').version;

const config = {
	...defaultConfig,
	cache: {
		type: 'filesystem',
		allowCollectingMemory: true,
		compression: 'gzip',
		buildDependencies: {
			config: [__filename],
		},
	},
	entry: {
		admin: path.resolve(__dirname, 'dev/admin.js'),
	},
	// The admin app is one bundle loaded only on this plugin's own screens, never
	// on the storefront, so webpack's 244 KiB web-performance default is noise.
	// The ceiling is raised rather than the hint switched off: a real regression
	// (a second copy of a library, say) still warns.
	performance: {
		maxAssetSize: 512000,
		maxEntrypointSize: 512000,
	},
	output: {
		filename: `[name].${LSAW_VERSION}.js`,
		path: path.resolve(__dirname, 'assets/build'),
	},
	plugins: [
		// Version-stamp the extracted CSS filename too, so it matches the JS
		// contract (`admin.{VERSION}.css`) and PHP can enqueue a single
		// version-derived path for both assets.
		...defaultConfig.plugins.map((plugin) => {
			if (plugin.constructor.name === 'MiniCssExtractPlugin') {
				plugin.options.filename = `[name].${LSAW_VERSION}.css`;
				plugin.options.chunkFilename = `[name].${LSAW_VERSION}.css`;
			}
			return plugin;
		}),
		new CleanWebpackPlugin(),
	],
	resolve: {
		alias: {
			...defaultConfig.resolve.alias,
			'@Components': path.resolve(__dirname, 'dev/components/'),
			'@Pages': path.resolve(__dirname, 'dev/pages/'),
			'@Redux': path.resolve(__dirname, 'dev/redux/'),
			'@Utils': path.resolve(__dirname, 'dev/utils/'),
			'@Hooks': path.resolve(__dirname, 'dev/hooks/'),
		},
	},
};

module.exports = config;
