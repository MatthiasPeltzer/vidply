import type { Player } from '../core/Player.js';
interface StreamingMediaEventHooks {
    onSeeked?: () => void;
}
export declare function attachStreamingMediaEvents(player: Player, media: HTMLMediaElement, signal: AbortSignal, hooks?: StreamingMediaEventHooks): void;
export declare function isTimeBuffered(media: HTMLMediaElement, time: number): boolean;
export declare function countCaptionCues(media: HTMLMediaElement, skip?: (track: TextTrack) => boolean): number;
export declare function maxCaptionCueStart(media: HTMLMediaElement, skip?: (track: TextTrack) => boolean): number;
export {};
//# sourceMappingURL=StreamingShared.d.ts.map