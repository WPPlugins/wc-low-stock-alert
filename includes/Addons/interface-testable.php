<?php
/**
 * An add-on that can be exercised on demand from its card.
 *
 * `/addons/<key>/test` was written for delivery channels, where the test is
 * "post a sample message". An add-on that owns no channel — Reports sends a
 * digest, not an alert — has nothing for that route to call, so it implements
 * this instead and the controller asks the add-on directly.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Addons;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

interface Testable {

	/**
	 * Run the add-on's own test action.
	 *
	 * @return array{ok:bool,message:string} Outcome, shaped for the REST reply.
	 */
	public function run_test(): array;
}
