import type { Player } from '../core/Player.js';
/**
 * Landmark names must be unique on a page, so from the second player on the
 * player number is appended ("Captions", "Captions 2", …).
 */
export declare function numberedRegionLabel(player: Pick<Player, 'instanceId'>, label: string): string;
//# sourceMappingURL=RegionLabel.d.ts.map