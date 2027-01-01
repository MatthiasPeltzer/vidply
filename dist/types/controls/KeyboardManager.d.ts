/**
 * Keyboard Accessibility Manager
 */
import type { Player } from '../core/Player.js';
import type { KeyboardShortcuts } from '../types/options.js';
export declare class KeyboardManager {
    player: Player;
    shortcuts: KeyboardShortcuts;
    private announcer;
    private _announceReady;
    private _prevMuted;
    private _prevVolumePercent;
    private _stateAnnouncers;
    private _announceVolume;
    constructor(player: Player);
    init(): void;
    /**
     * Subscribe to player state-change events so play/pause, mute, volume,
     * captions, fullscreen and speed changes are announced to assistive tech
     * regardless of whether the user used the keyboard, mouse or touch
     * (WCAG 4.1.3 Status Messages).
     *
     * These are the announcements `screenReaderAnnouncements: false` turns off.
     * Announcements tied to an explicit action — `Player.showNotice()` and the
     * sign-language drag/resize hints — keep speaking, since suppressing them
     * would leave that action with no feedback at all.
     */
    attachStateAnnouncements(): void;
    attachEvents(): void;
    /**
     * Focus the player region on pointer use outside native controls so keyboard
     * shortcuts (capture listener on the container) receive subsequent key events.
     * Clicks on the video surface or SVG play overlay do not focus a control by default.
     */
    attachPointerFocus(): void;
    handleKeydown(e: KeyboardEvent): void;
    executeAction(action: string, _event: KeyboardEvent): boolean;
    private canToggleTranscript;
    announceAction(action: string): void;
    /**
     * Live-region announcer scoped to *this* player instance so multi-player
     * pages do not cross-talk through a shared `#vidply-announcer` id. The
     * region is appended to `document.body` so it is reachable regardless of
     * the embedding container's stacking / overflow context.
     */
    announce(message: string, priority?: 'polite' | 'assertive'): void;
    updateShortcut(action: string, keys: string[]): void;
    destroy(): void;
}
//# sourceMappingURL=KeyboardManager.d.ts.map