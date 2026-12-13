/**
 * Control Bar Component
 */
import type { Player } from '../core/Player.js';
import { type EmbedProvider } from '../utils/EmbedProviderLinks.js';
type TimerHandle = ReturnType<typeof setTimeout>;
/**
 * The file the download button currently offers, together with the facts its
 * label is built from. Format and size belong to *this* URL, so the three
 * values are always resolved and applied together.
 */
type DownloadTarget = {
    url: string;
    format: string | null;
    sizeBytes: number | null;
};
export declare class ControlBar {
    player: Player;
    _overflowMenuItemRef: HTMLElement | null;
    controls: Record<string, HTMLElement>;
    currentPreviewTime: number | null;
    element: HTMLElement;
    hideTimeout: TimerHandle | undefined;
    isDraggingProgress: boolean;
    isDraggingVolume: boolean;
    openMenu: HTMLElement | null;
    openMenuButton: HTMLElement | null;
    overflowResizeObserver: ResizeObserver | null;
    /** Player-event subscriptions grouped by the method that registered them,
     *  so rebuilds can detach-and-re-add per group without leaking. */
    private _playerSubscriptions;
    /** Guards the one-time auto-hide DOM/player listener binding so control
     *  rebuilds (which re-call setupAutoHide) don't stack duplicate handlers. */
    private _autoHideBound;
    /** Guards the one-time window-resize/fullscreen overflow listeners so
     *  control rebuilds (which re-call setupOverflowDetection) don't stack them.
     *  The ResizeObserver is still recreated each call for the new rightButtons. */
    private _overflowGlobalBound;
    /** Deferred overflow layout checks (initial stagger + fullscreen) — cleared on destroy. */
    private _overflowDeferredTimers;
    previewSupported: boolean;
    previewThumbnailCache: Map<number, string>;
    previewThumbnailTimeout: TimerHandle | null;
    previewUsingMainVideo: boolean;
    previewVideo: HTMLVideoElement | null;
    previewVideoInitialized: boolean;
    previewVideoReady: boolean;
    rightButtons: HTMLElement;
    leftButtons: HTMLElement;
    timeDisplayContainer: HTMLElement | null;
    overflowMenuButton: HTMLElement | null;
    /** Track of the currently open volume slider so a single pair of
     *  document listeners (installed once in {@link init}) can update the
     *  right element while dragging without being re-registered per open. */
    _activeVolumeTrack: HTMLElement | null;
    /** Track of the currently rendered progress bar so document-level
     *  mousemove/mouseup handlers installed once in {@link init} can resolve
     *  the geometry without re-registering per drag. */
    _progressBarRect: DOMRect | null;
    constructor(player: Player);
    init(): void;
    /**
     * Register a player-event listener tagged with a lifecycle `group` so it
     * can be detached before the owning method re-runs on a control rebuild.
     */
    private subscribe;
    /**
     * Detach player-event listeners. With a `group`, only that group's
     * listeners are removed (and re-added by the method that owns it);
     * without one, every ControlBar subscription is removed (destroy path).
     */
    private detachPlayerEvents;
    /**
     * Install a single pair of document-level mousemove/mouseup handlers
     * that both the progress bar drag and the volume slider drag reuse.
     *
     * This replaces the previous pattern where {@link showVolumeSlider}
     * and {@link setupProgressBarEvents} each attached their own
     * `document.addEventListener` calls on every call — the volume variant
     * in particular accumulated two extra document listeners on every menu
     * open for the life of the page. All listeners here are tied to the
     * Player's lifecycle AbortController so `destroy()` removes them.
     */
    setupGlobalDragListeners(): void;
    isTouchDevice(): boolean;
    positionMenu(menu: HTMLElement, button: HTMLElement, immediate?: boolean): void;
    insertMenuIntoDOM(menu: HTMLElement, button: HTMLElement): void;
    private closeMenuIfOpen;
    private revealMenu;
    attachMenuCloseHandler(menu: HTMLElement, button: HTMLElement, preventCloseOnInteraction?: boolean): void;
    closeMenuAndReturnFocus(menu: HTMLElement | null, button: HTMLElement | null, returnFocus?: boolean): void;
    closeOpenMenu(): void;
    attachMenuKeyboardNavigation(menu: HTMLElement, button: HTMLElement): void;
    createElement(): void;
    createControls(): void;
    /**
     * Ensure all buttons in the controls have title attributes
     * Uses aria-label as title if title is not present
     */
    ensureButtonTooltips(container: HTMLElement): void;
    hasChapterTracks(): boolean;
    /**
     * Chromeless YouTube/Vimeo: keep playback speed off the bar (VidPly chrome, embed API limits).
     */
    shouldHideSpeedForEmbedChrome(): boolean;
    private shouldHideSpeedForProviderEmbedChrome;
    /** YouTube/Vimeo with VidPly chrome expose captions via the embed API, not <track> elements. */
    hasEmbedCaptionBridge(): boolean;
    /** Sidecar VTT / TextTrack transcript — not available for embed-only YouTube/Vimeo. */
    hasTranscriptSource(): boolean;
    /** Caption font/colors apply only to VidPly’s overlay, not provider in-frame captions. */
    hasCaptionStyleSource(): boolean;
    /**
     * Sidecar WebVTT, native `<track>`, or playlist caption files — not provider-embed caption ids alone.
     */
    private hasVidPlyProvidedCaptionTracks;
    hasCaptionTracks(): boolean;
    hasQualityLevels(): boolean;
    hasAudioDescription(): boolean;
    hasSignLanguage(): boolean;
    createProgressBar(): void;
    /**
     * Initialize preview thumbnail functionality for HTML5 video
     */
    initPreviewThumbnail(): void;
    /**
     * Lazily create the hidden preview video (only after playback started once)
     * Supports HTML5, HLS, and DASH renderers
     */
    ensurePreviewVideoInitialized(): void;
    /**
     * Pre-generate thumbnails during browser idle time
     * Uses requestIdleCallback to avoid impacting UI performance
     */
    pregenerateThumbnails(): void;
    /**
     * Generate preview thumbnail for a specific time
     * @param {number} time - Time in seconds
     * @returns {Promise<string>} Data URL of the thumbnail
     */
    generatePreviewThumbnail(time: number): Promise<string | null | undefined>;
    /**
     * Update preview thumbnail display
     * @param {number} time - Time in seconds
     */
    updatePreviewThumbnail(time: number): Promise<void>;
    getProgressSeekRange(): {
        start: number;
        end: number;
    };
    formatProgressTooltipTime(seekTime: number): string;
    updateLiveTimeDisplay(): void;
    setupProgressBarEvents(): void;
    createPlayPauseButton(): HTMLButtonElement;
    createRestartButton(): HTMLButtonElement;
    createPreviousButton(): HTMLButtonElement;
    createNextButton(): HTMLButtonElement;
    /**
     * Whether a control is offered on this bar right now. Bar rebuilds (e.g. a
     * playlist switching to a chromeless YouTube/Vimeo track) can leave stale,
     * detached references in `controls`, so presence alone is not enough.
     */
    hasControl(name: string): boolean;
    /**
     * Sync previous/next with the playlist: disabled at either end (unless the
     * playlist loops) and hidden when the playlist holds a single track.
     */
    updateTrackNavigation(): void;
    createPlaylistToggleButton(): HTMLButtonElement;
    createRewindButton(): HTMLButtonElement;
    createForwardButton(): HTMLButtonElement;
    createGoLiveButton(): HTMLButtonElement;
    createMuteButton(): HTMLButtonElement;
    createVolumeControl(): HTMLButtonElement;
    showVolumeSlider(button: HTMLElement): void;
    createTimeDisplay(): HTMLDivElement;
    /** Live-only UI is omitted entirely when liveStream is false. */
    private liveControlsAllowed;
    /** Under liveStream auto, live controls are injected only after detection. */
    private usesDynamicLiveControls;
    private shouldMountLiveControlsAtBuild;
    private ensureGoLiveButton;
    private removeGoLiveButton;
    private ensureLiveBadge;
    private removeLiveBadge;
    /**
     * Mount or remove Go Live / LIVE badge for liveStream auto. Forced-live players
     * mount at build; VOD-only players (liveStream false) never get these nodes.
     */
    private syncLiveOnlyControls;
    createChaptersButton(): HTMLButtonElement;
    showChaptersMenu(button: HTMLElement): void;
    createQualityButton(): HTMLButtonElement;
    showQualityMenu(button: HTMLElement): void;
    createCaptionStyleButton(): HTMLButtonElement;
    showCaptionStyleMenu(button: HTMLElement): void;
    createSpeedButton(): HTMLButtonElement;
    formatSpeedLabel(speed: number): string;
    showSpeedMenu(button: HTMLElement): void;
    createCaptionsButton(): HTMLButtonElement;
    showCaptionsMenu(button: HTMLElement, embedRefreshed?: boolean): void;
    updateCaptionsButton(): void;
    createTranscriptButton(): HTMLButtonElement;
    updateTranscriptButton(): void;
    createHelpButton(): HTMLButtonElement;
    createAudioDescriptionButton(): HTMLButtonElement;
    updateAudioDescriptionButton(): void;
    createSignLanguageButton(): HTMLButtonElement;
    updateSignLanguageButton(): void;
    /**
     * Create sign language in main view button (src swap, like audio description)
     */
    createSignLanguageInMainViewButton(): HTMLButtonElement;
    /**
     * Update sign language in main view button state
     */
    updateSignLanguageInMainViewButton(): void;
    /**
     * Update accessibility buttons visibility based on current track data.
     * Called when loading a new playlist track to show/hide buttons accordingly.
     */
    updateAccessibilityButtons(): void;
    createPipButton(): HTMLButtonElement;
    /**
     * @param downloadUrl File the button offers when nothing else resolves.
     * @param target Format/size that belong to `downloadUrl` — passed by
     *   playlists, which know their track's metadata; omitted for single media,
     *   where format and size are read from the element and player options.
     */
    resolveEmbedProviderLink(): {
        url: string;
        provider: EmbedProvider;
    } | null;
    private embedProviderLinkLabel;
    private embedProviderIconName;
    createEmbedProviderLinkButton(watchUrl: string, provider: EmbedProvider): HTMLAnchorElement;
    updateEmbedProviderLinkButton(): void;
    createDownloadButton(downloadUrl: string, target?: Partial<DownloadTarget>): HTMLButtonElement;
    /**
     * Point the download button at the file that is loaded now, creating or
     * hiding it as the current media allows one.
     *
     * Playlists swap the file behind the player without always rebuilding the
     * control bar — MSE renderers (DASH/HLS) skip the rebuild — so track
     * changes call this to keep button, label and target in sync.
     */
    updateDownloadButton(): void;
    /**
     * Resolve which file the download button offers.
     *
     * Playlist tracks may carry `downloadUrl` (plus optional `downloadFormat`
     * and `downloadFileSize`), which makes the button follow the selection.
     * Playlists without any of those, and single media, keep using the player
     * option and the `data-vidply-download-url` attribute.
     */
    /**
     * Sign language in main view replaces the primary `<video>` source; the download
     * button should offer that file, not the original main download URL.
     */
    resolveSignLanguageMainViewDownloadUrl(): string | null;
    resolveDownloadTarget(): DownloadTarget | null;
    /**
     * The selected playlist track, but only for playlists that describe their
     * downloads themselves. Older playlists say nothing about downloads, and
     * for those the element-level target must stay in charge.
     */
    resolveDownloadTrack(): Record<string, unknown> | null;
    /**
     * Write a resolved target onto the button: the URL it hands out, the data
     * attributes host pages read, and the label built from format and size.
     */
    applyDownloadTarget(button: HTMLButtonElement, target: DownloadTarget): void;
    /** Localized download label for a format/size pair. */
    composeDownloadLabel(format: string | null, sizeBytes: number | null): string;
    /**
     * Resolve the human-readable file format (e.g. "MP4") for the download
     * button from options, data attributes, the matching <source type>, or
     * the URL extension. Returns null when nothing can be determined.
     */
    resolveDownloadFormat(downloadUrl: string): string | null;
    /**
     * Resolve a known file size from options or data attributes (in bytes).
     * Returns null if no value was provided and a HEAD request should run.
     */
    resolveInitialDownloadSize(): number | null;
    /**
     * Update both aria-label and the visible tooltip text for the download button.
     */
    updateDownloadButtonLabel(button: HTMLButtonElement, label: string): void;
    createFullscreenButton(): HTMLButtonElement;
    attachEvents(): void;
    updatePlayPauseButton(): void;
    updateProgress(): void;
    updateDuration(): void;
    updateLiveControls(): void;
    updateVolumeDisplay(): void;
    updateBuffered(): void;
    updateSpeedDisplay(): void;
    updateFullscreenButton(): void;
    /**
     * Ensure quality button exists if qualities are available
     * This is called after renderer initialization to dynamically add the button
     */
    ensureQualityButton(): void;
    /**
     * Add caption-related controls once text tracks exist (HTML5 deferLoad, HLS, playlists).
     */
    syncCaptionControlsFromTracks(): void;
    /**
     * Dynamically add captions button if HLS subtitle tracks become available
     * Button order: Chapters, Captions, Caption Style, Speed, AD, Transcript, Playlist, Sign, Quality, PiP, Fullscreen
     */
    ensureCaptionsButton(): void;
    /**
     * Dynamically add caption style button if HLS subtitle tracks become available
     */
    removeCaptionStyleButton(): void;
    ensureCaptionStyleButton(): void;
    /**
     * Dynamically add transcript button if HLS subtitle tracks become available
     */
    ensureTranscriptButton(): void;
    /**
     * Remove caption-related buttons if no HLS subtitle tracks are available
     * and no native caption tracks exist. Called when switching to a stream
     * without subtitles.
     * @param {boolean} force - If true, skip the native captions check and force removal
     */
    removeHlsCaptionButtons(force?: boolean): void;
    /**
     * Disable all caption/subtitle tracks and clear the captions display
     */
    disableAllCaptions(): void;
    updateQualityIndicator(): void;
    setupAutoHide(): void;
    createOverflowMenuButton(): HTMLButtonElement;
    showOverflowMenu(button: HTMLElement): void;
    /**
     * Re-evaluate which buttons fit in the right-side area and which need to
     * be moved into the overflow ("more options") menu. Safe to call any
     * number of times — extracted from `setupOverflowDetection` so dynamic
     * button insertions (audio-description / sign-language) can request a
     * recheck without re-attaching observers.
     */
    measureControlButton(btn: HTMLElement): number;
    getOverflowPriority(btn: HTMLElement, priorityAttr: 'overflowPriority' | 'overflowPriorityMobile'): number;
    isFullscreenControlButton(btn: HTMLElement): boolean;
    /**
     * Width available for right-side control buttons. Uses the controls row
     * minus the left cluster so overflow detection reacts to narrow playlist
     * columns instead of the unconstrained scroll width of the button row.
     */
    getOverflowContainerWidth(): number;
    /**
     * Fit as many collapsible buttons as possible into the row budget while
     * keeping the overflow menu (optional) and fullscreen pinned at the end.
     */
    private fitCollapsibleButtons;
    private getLeftClusterCandidates;
    /**
     * Hide lower-priority left-cluster buttons when the row is too narrow.
     * Runs after the right cluster is resolved so the remaining width is accurate.
     */
    private applyLeftClusterOverflow;
    private updateOverflowMenuVisibility;
    checkOverflow(): void;
    private clearOverflowDeferredTimers;
    private scheduleOverflowDeferred;
    setupOverflowDetection(): void;
    show(): void;
    hide(): void;
    /**
     * Update preview video source when player source changes (for playlists)
     * Also re-initializes if preview wasn't set up initially
     */
    updatePreviewVideoSource(): void;
    /**
     * Cleanup preview thumbnail resources
     */
    cleanupPreviewThumbnail(): void;
    destroy(): void;
}
export {};
//# sourceMappingURL=ControlBar.d.ts.map