<?php
/**
 * The set of delivery channels available to the dispatcher.
 *
 * @package WC_Low_Stock_Alert
 */

namespace LSAW\Channels;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Channel_Registry {

	/** @var Channel[]|null */
	private $channels = null;

	/**
	 * @return Channel[] Keyed by channel id.
	 */
	public function all(): array {
		if ( null !== $this->channels ) {
			return $this->channels;
		}

		$channels = array( 'email' => new Email_Channel() );

		/**
		 * Register additional delivery channels. The Pro plugin's Slack,
		 * Discord, Twilio and webhook channels arrive through here; the
		 * dispatcher then fans out over them with no free-file edit.
		 *
		 * @param Channel[] $channels Keyed by channel id.
		 */
		$registered = apply_filters( 'lsaw_register_channels', $channels );

		$this->channels = array();
		foreach ( (array) $registered as $channel ) {
			if ( $channel instanceof Channel ) {
				$this->channels[ $channel->id() ] = $channel;
			}
		}

		return $this->channels;
	}

	/**
	 * @param string $id Channel id.
	 * @return Channel|null
	 */
	public function get( string $id ): ?Channel {
		$all = $this->all();

		return $all[ $id ] ?? null;
	}

	/**
	 * Channel descriptors for the admin app, so the rule editor knows which
	 * channel checkboxes to enable.
	 *
	 * @return array<int,array{id:string,label:string,available:bool}>
	 */
	public function to_rest(): array {
		$out = array();

		foreach ( $this->all() as $channel ) {
			$out[] = array(
				'id'        => $channel->id(),
				'label'     => $channel->label(),
				'available' => $channel->is_available(),
			);
		}

		return $out;
	}
}
