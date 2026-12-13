import type { Player } from '../core/Player.js';
/**
 * Pause every other VidPly instance, including provider embeds that do not
 * expose a playing <video> or <audio> element.
 */
export declare function pauseOtherPlayers(player: Player): void;
/**
 * Match native-media volume semantics for renderers backed by provider SDKs.
 */
export declare function notifyVolumeChange(player: Player, volume: number): void;
//# sourceMappingURL=PlaybackCoordination.d.ts.map