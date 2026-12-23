<?php
/**
 * Service registry and boot order.
 *
 * Everything is constructed here and nowhere else, so the dependency graph is
 * readable in one place and no class reaches for a singleton mid-flight.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW;

use LSAW\Addons\Addon_Registry;
use LSAW\Addons\Free_Modules;
use LSAW\Admin\Assets;
use LSAW\Admin\Menu;
use LSAW\Admin\Screen;
use LSAW\Channels\Channel_Registry;
use LSAW\Domain\Alerts\Alert_Engine;
use LSAW\Domain\Alerts\Dedup_Guard;
use LSAW\Domain\Alerts\Digest_Queue;
use LSAW\Domain\Alerts\Dispatcher;
use LSAW\Domain\Notifications\Recipient_Resolver;
use LSAW\Domain\Rules\Condition_Evaluator;
use LSAW\Domain\Rules\Rule_Matcher;
use LSAW\Domain\Rules\Rule_Post_Type;
use LSAW\Domain\Rules\Rule_Repository;
use LSAW\Domain\Stock\State_Classifier;
use LSAW\Domain\Stock\Stock_Snapshot;
use LSAW\Domain\Stock\Stock_Watcher;
use LSAW\Domain\Stock\Threshold_Resolver;
use LSAW\Install\Installer;
use LSAW\Integrations\HPOS;
use LSAW\Logging\Log_Repository;
use LSAW\Logging\Log_Retention;
use LSAW\Rest\Addons_Controller;
use LSAW\Rest\Roles_Controller;
use LSAW\Rest\Rules_Controller;
use LSAW\Rest\Settings_Controller;
use LSAW\Rest\Stats_Controller;
use LSAW\Support\Options;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class Plugin {

	/** @var Plugin|null */
	private static $instance = null;

	/** @var array<string,object> */
	private $services = array();

	public static function instance(): self {
		if ( null === self::$instance ) {
			self::$instance = new self();
		}

		return self::$instance;
	}

	private function __construct() {
		// HPOS must be declared before WooCommerce evaluates compatibility, so
		// it registers at file scope rather than waiting for plugins_loaded.
		( new HPOS() )->register();

		add_action( 'admin_notices', array( $this, 'woocommerce_missing_notice' ) );
		add_action( 'plugins_loaded', array( $this, 'boot' ) );
		add_action( 'admin_init', array( $this, 'maybe_upgrade' ) );
	}

	/**
	 * @param string $key Service key.
	 * @return object|null
	 */
	public function get( string $key ) {
		return $this->services[ $key ] ?? null;
	}

	public function boot() {
		if ( ! class_exists( 'WooCommerce' ) ) {
			return;
		}

		$this->wire();
		$this->register_hooks();
	}

	/**
	 * Build the object graph. Read top to bottom: infrastructure, then domain,
	 * then the layers that talk to the outside world.
	 */
	private function wire() {
		$logs       = new Log_Repository();
		$rules      = new Rule_Repository();
		$evaluator  = new Condition_Evaluator();
		$matcher    = new Rule_Matcher( $rules, $evaluator );
		$thresholds = new Threshold_Resolver();
		$classifier = new State_Classifier();
		$guard      = new Dedup_Guard();
		$channels   = new Channel_Registry();
		$recipients = new Recipient_Resolver();
		$dispatcher = new Dispatcher( $channels, $recipients, $logs );
		$engine     = new Alert_Engine( $matcher, $rules, $thresholds, $classifier, $guard, $dispatcher );
		$digests    = new Digest_Queue( $rules, $dispatcher );
		$engine->set_digest_queue( $digests );
		$addons = new Addon_Registry();
		$screen = new Screen();

		$this->services = array(
			'logs'       => $logs,
			'rules'      => $rules,
			'matcher'    => $matcher,
			'thresholds' => $thresholds,
			'classifier' => $classifier,
			'guard'      => $guard,
			'channels'   => $channels,
			'recipients' => $recipients,
			'dispatcher' => $dispatcher,
			'engine'     => $engine,
			'snapshot'   => new Stock_Snapshot( $engine ),
			'digests'    => $digests,
			'addons'     => $addons,
			'screen'     => $screen,
			'post_type'  => new Rule_Post_Type(),
			// Instantiated exactly once: a second Stock_Watcher would register
			// every WooCommerce stock hook twice.
			'watcher'    => new Stock_Watcher( $engine ),
			'menu'       => new Menu( $screen ),
			'assets'     => new Assets( $screen, $addons, $channels ),
			'retention'  => new Log_Retention( $logs ),
			'modules'    => new Free_Modules(),
		);
	}

	private function register_hooks() {
		// Before anything can read either registry: both memoize on first call,
		// so a module registered later would never be seen.
		$this->services['modules']->register();

		$this->services['post_type']->register();
		$this->services['watcher']->register();
		$this->services['snapshot']->register();
		$this->services['menu']->register();
		$this->services['screen']->register();
		$this->services['assets']->register();
		$this->services['retention']->register();
		$this->services['digests']->register();

		add_action( 'rest_api_init', array( $this, 'register_rest_routes' ) );
		add_filter( 'woocommerce_email_classes', array( $this, 'register_email_class' ) );
		add_action( 'init', array( $this, 'load_textdomain' ) );
		add_action( 'admin_init', array( $this, 'maybe_seed_fallback_rule' ) );
	}

	public function load_textdomain() {
		load_plugin_textdomain( 'wc-low-stock-alert', false, dirname( plugin_basename( LSAW_PLUGIN_FILE ) ) . '/languages' );
	}

	public function register_rest_routes() {
		$controllers = array(
			new Settings_Controller( $this->services['addons'] ),
			new Rules_Controller( $this->services['rules'], $this->services['matcher'] ),
			new Stats_Controller( $this->services['logs'], $this->services['snapshot'] ),
			new Roles_Controller( $this->services['recipients'], $this->services['channels'], $this->services['logs'] ),
			new Addons_Controller( $this->services['addons'], $this->services['channels'], $this->services['logs'] ),
		);

		/**
		 * Filter the REST controllers. Pro adds its routes here.
		 *
		 * @param \WP_REST_Controller[] $controllers
		 * @param Plugin                $plugin      Service registry, via get().
		 */
		$controllers = apply_filters( 'lsaw_rest_controllers', $controllers, $this );

		foreach ( $controllers as $controller ) {
			$controller->register_routes();
		}
	}

	/**
	 * @param array $emails Registered WC_Email instances keyed by class name.
	 * @return array
	 */
	public function register_email_class( $emails ) {
		$emails['WC_Email_LSAW_Low_Stock'] = new Integrations\Emails\WC_Email_LSAW_Low_Stock();

		return $emails;
	}

	/**
	 * Activation hooks do not fire when a plugin is merely updated, so the
	 * schema is reconciled here too. Costs one option read per admin request.
	 */
	public function maybe_upgrade() {
		Installer::maybe_upgrade();
	}

	/**
	 * Create the seeded "Global fallback" rule from the pre-3.0.0 options.
	 *
	 * Deferred out of the installer because the CPT registers on `init`, which
	 * has not run during activation — writing a post against an unregistered
	 * post type would produce a rule the repository can never read back.
	 */
	public function maybe_seed_fallback_rule() {
		if ( 'pending' !== get_option( Installer::SEED_OPTION ) ) {
			return;
		}

		$rules = $this->services['rules'] ?? null;

		if ( ! $rules instanceof Rule_Repository ) {
			return;
		}

		if ( $rules->count() > 0 ) {
			update_option( Installer::SEED_OPTION, 'skipped' );

			return;
		}

		$threshold = Options::global_threshold();

		$rules->create(
			array(
				'name'        => __( 'Global fallback', 'wc-low-stock-alert' ),
				'description' => __( 'Applies when nothing else matches.', 'wc-low-stock-alert' ),
				'enabled'     => true,
				'priority'    => 1,
				'scope'       => array(
					'type' => 'all',
					'ids'  => array(),
				),
				'conditions'  => array(
					'join'  => 'AND',
					'items' => array(
						array(
							'field'    => 'stock_quantity',
							'operator' => 'lte',
							'value'    => (string) $threshold,
						),
					),
				),
				'channels'    => array( 'email' ),
				'recipients'  => array(),
			)
		);

		update_option( Installer::SEED_OPTION, 'done' );
	}

	public function woocommerce_missing_notice() {
		if ( class_exists( 'WooCommerce' ) ) {
			return;
		}
		?>
		<div class="notice notice-error is-dismissible">
			<p>
				<strong><?php echo esc_html__( 'Low Stock Alert:', 'wc-low-stock-alert' ); ?></strong>
				<?php echo esc_html__( 'This plugin requires WooCommerce to be installed and activated.', 'wc-low-stock-alert' ); ?>
			</p>
		</div>
		<?php
	}

	public static function activate() {
		Installer::install();
		flush_rewrite_rules();
	}

	public static function deactivate() {
		Log_Retention::unschedule();
		Digest_Queue::unschedule();
	}
}
