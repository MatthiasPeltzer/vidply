import type { Player } from '../core/Player.js';

/**
 * Pause every other VidPly instance, including provider embeds that do not
 * expose a playing <video> or <audio> element.
 */
export function pauseOtherPlayers(player: Player): void {
  const pausedContainers = new Set<Element>();
  const PlayerConstructor = player.constructor as typeof Player;

  for (const other of PlayerConstructor.instances ?? []) {
    if (other === player || !other.state.playing) {
      continue;
    }

    pausedContainers.add(other.container);
    other.pause();
  }

  document.querySelectorAll('.vidply-player').forEach((playerElement) => {
    if (playerElement === player.container || pausedContainers.has(playerElement)) {
      return;
    }

    const media = playerElement.querySelector('video, audio') as HTMLMediaElement | null;
    if (media && !media.paused) {
      media.pause();
    }
  });
}

/**
 * Match native-media volume semantics for renderers backed by provider SDKs.
 */
export function notifyVolumeChange(player: Player, volume: number): void {
  if (player.shouldSyncVolumeFromMedia?.() === false) {
    return;
  }

  player.emit('volumechange', volume);
  player.options.onVolumeChange?.call(player, volume);
}
