import type { Player } from '../core/Player.js';

/**
 * Landmark names must be unique on a page, so from the second player on the
 * player number is appended ("Captions", "Captions 2", …).
 */
export function numberedRegionLabel(player: Pick<Player, 'instanceId'>, label: string): string {
  return player.instanceId > 1 ? `${label} ${player.instanceId}` : label;
}
