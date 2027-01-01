/**
 * VidPly - Universal Video Player
 * Main Player Class
 */
import { EventEmitter } from '../utils/EventEmitter.js';
import { ControlBar } from '../controls/ControlBar.js';
import { CaptionManager } from '../controls/CaptionManager.js';
import { KeyboardManager } from '../controls/KeyboardManager.js';
import { MediaSessionManager } from './MediaSessionManager.js';
import { Translator } from '../i18n/i18n.js';
import { StorageManager } from '../utils/StorageManager.js';
import { DraggableResizable } from '../utils/DraggableResizable.js';
import { type NegotiatedMediaSource } from '../utils/MediaSourceNegotiation.js';
import { type LazyHandle } from './LazyInit.js';
import { PseudoFullscreenController } from './PseudoFullscreen.js';
import { ThemeManager, type ThemeName } from './ThemeManager.js';
import { PosterManager } from './PosterManager.js';
import { ResumeManager } from './ResumeManager.js';
import { ResponsiveManager } from './ResponsiveManager.js';
import { LiveStreamManager } from './LiveStreamManager.js';
import { DebugOverlay } from './DebugOverlay.js';
import { MetadataAlertsManager, type MetadataAlertConfig as _MetadataAlertConfig, type MetadataAlertOptions as _MetadataAlertOptions } from './MetadataAlertsManager.js';
export type MetadataAlertConfig = _MetadataAlertConfig;
export type MetadataAlertOptions = _MetadataAlertOptions;
import type { PlayerEventMap } from '../types/events.js';
import type { PlayerOptions } from '../types/options.js';
import type { PlayerState } from '../types/state.js';
import type { Renderer, RendererType } from '../types/renderer.js';
import type { AudioDescriptionManager } from './AudioDescriptionManager.js';
import type { SignLanguageManager } from './SignLanguageManager.js';
import type { FloatingPlayerManager } from './FloatingPlayerManager.js';
import type { TranscriptManager } from '../controls/TranscriptManager.js';
import type { PlaylistManager } from '../features/PlaylistManager.js';
import { TrackInfoView } from './TrackInfoView.js';
import { KeyboardHelp } from '../controls/KeyboardHelp.js';
/** Configuration accepted by Player.load() when switching to new media. */
export interface PlayerLoadConfig {
    src: string;
    type?: string;
    poster?: string | null;
    tracks?: Array<{
        kind?: string;
        label?: string;
        src?: string;
        srclang?: string;
        default?: boolean;
        [key: string]: unknown;
    }>;
    audioDescriptionSrc?: string | null;
    signLanguageSrc?: string | null;
    signLanguageSources?: Record<string, string>;
    signLanguageMediaSources?: import('../types/options.js').SignLanguageMediaSource[];
    signLanguageMediaSourcesByLang?: Record<string, import('../types/options.js').SignLanguageMediaSource[]>;
    [key: string]: unknown;
}
export declare class Player extends EventEmitter<PlayerEventMap> {
    static instances: Player[];
    /**
     * Available theme names. Kept as a static field for backward
     * compatibility with external callers that used
     * `Player.THEMES.includes(x)`; the canonical source is
     * `PLAYER_THEMES` in `./ThemeManager.ts`.
     */
    static readonly THEMES: readonly ThemeName[];
    /**
     * Manually schedule a lazy-initialised player for `selector` /
     * `element`. The player is constructed the first time the element
     * scrolls within `margin` of the viewport; if `IntersectionObserver`
     * is unavailable the player is constructed immediately.
     *
     * Returns a handle whose `cancel()` method removes the pending
     * observation, or `null` if no observation was scheduled (element
     * missing or eager fallback took effect).
     *
     * Implemented as a real static method (rather than a post-construction
     * assignment from `index.ts`) so the API belongs to the `Player`
     * symbol itself — which makes it easier to tree-shake and reason about.
     */
    static observeLazy(selector: string | HTMLElement, options?: Partial<PlayerOptions>, margin?: string): LazyHandle;
    element: HTMLMediaElement;
    container: HTMLElement;
    /**
     * Runtime options. Includes a `[key: string]: unknown` index for
     * internal-only dynamic keys that have not yet been promoted into
     * the public {@link PlayerOptions} interface.
     */
    options: PlayerOptions & Record<string, unknown>;
    state: PlayerState & Record<string, unknown>;
    renderer: Renderer | null;
    /** When true, always use provider-native embed chrome (e.g. YouTube iOS LAN fallback). */
    _forceProviderEmbedChrome: boolean;
    /** Viewport top of the container when native fullscreen was requested. */
    private _preFullscreenViewportTop;
    controlBar: ControlBar | null;
    captionManager: CaptionManager | null;
    keyboardManager: KeyboardManager | null;
    mediaSessionManager: MediaSessionManager | null;
    transcriptManager: TranscriptManager | null;
    playlistManager: PlaylistManager | null;
    keyboardHelp: KeyboardHelp | null;
    audioDescriptionManager: AudioDescriptionManager | null;
    signLanguageManager: SignLanguageManager | null;
    floatingPlayerManager: FloatingPlayerManager | null;
    liveStreamManager: LiveStreamManager | null;
    storage: StorageManager;
    instanceId: number;
    /** Translations in this player's language, including its `ariaLabels`. */
    i18n: Translator;
    _audioDescriptionDesiredState: boolean | undefined;
    _fallbackSources: Array<{
        src: string;
        type?: string;
        [key: string]: unknown;
    }> | null;
    /** Source that `_fallbackSources` belongs to; other sources must not use them. */
    _fallbackSourcesFor: string | null;
    /** First error of the fallback source that is currently starting. */
    private _fallbackError;
    /** play() was called on the media element and not taken back or refused since. */
    _playRequested: boolean;
    /** Playback was requested before the source failed. */
    private _resumeAfterFallback;
    _isAudioContent: boolean | undefined;
    _isFallingBack: boolean | undefined;
    _managersLoading: Promise<unknown> | null;
    _originalElement: HTMLElement;
    /** Lazily-created on first pseudo-fullscreen entry. Owns the scroll /
     *  inert / viewport bookkeeping that used to live as `_original*`
     *  fields directly on the player. */
    pseudoFullscreen: PseudoFullscreenController | null;
    /** Owns `applyTheme`/`setTheme`/`setThemeVariable`/`resetTheme`. Player
     *  keeps delegating public methods so the existing API is unchanged. */
    themeManager: ThemeManager;
    /** Owns poster resolution, canvas-capture, and overlay show/hide. */
    posterManager: PosterManager;
    /** Owns resume-playback prompt + progress persistence. Lazily
     *  created the first time `initResumePlayback` is called so sites
     *  that don't enable the feature don't pay the DOM / listener cost. */
    resumeManager: ResumeManager | null;
    /** Standalone track metadata header (single-item players without a playlist). */
    trackInfoView: TrackInfoView | null;
    /** Owns resize-observer, orientation matchMedia, and the
     *  cross-vendor fullscreenchange listeners. */
    responsiveManager: ResponsiveManager;
    /** Baseline `muted|volume` from page options; invalidates stale localStorage. */
    private _preferencesConfigKey;
    /** While true, HTML5 renderers ignore media `volumechange` sync. */
    private _isApplyingVolumeSettings;
    /** Owns `kind=metadata` text-track directives (PAUSE, FOCUS,
     *  #hashtag) + the per-selector alert UI. Lazily created on first
     *  `setupMetadataHandling()` call. */
    metadataAlertsManager: MetadataAlertsManager | null;
    _pendingSource: string | null;
    _sourceElementsCache: HTMLSourceElement[] | null;
    _sourceElementsDirty: boolean;
    _switchingRenderer: boolean | undefined;
    _trackElementsCache: HTMLTrackElement[] | null;
    _trackElementsDirty: boolean;
    _textTracksCache: TextTrack[] | null;
    _textTracksDirty: boolean | undefined;
    audioDescriptionCaptionTracks: unknown[];
    audioDescriptionSourceElement: HTMLSourceElement | null;
    audioDescriptionSrc: string | null;
    currentSignLanguage: string | null;
    currentSource: string | null;
    debouncedPositionPlayOverlay: ((...args: unknown[]) => void) | null;
    fullscreenChangeHandler: (() => void) | null;
    /** Mirrored from `MetadataAlertsManager` so the TextTrack cleanup
     *  path in `destroy()` can still find it by a fixed field name. */
    metadataCueChangeHandler: (() => void) | null;
    noticeElement: HTMLElement | null;
    noticeTimeout: ReturnType<typeof setTimeout> | null;
    orientationHandler: ((e: MediaQueryListEvent) => void) | null;
    orientationQuery: MediaQueryList | null;
    originalAudioDescriptionSource: string | null;
    originalSrc: string | null;
    playButtonOverlay: SVGSVGElement | null;
    /** Wrapper button for the audio play overlay. Video keeps the bare,
     *  presentational SVG because the video surface is itself clickable. */
    playButtonOverlayButton: HTMLButtonElement | null;
    resizeHandler: (() => void) | null;
    resizeObserver: ResizeObserver | null;
    resumePromptElement: HTMLElement | null;
    signLanguageDraggable: DraggableResizable | null;
    signLanguageHeader: HTMLElement | null;
    signLanguageSettingsButton: HTMLButtonElement | null;
    signLanguageSettingsMenu: HTMLElement | null;
    signLanguageSettingsMenuVisible: boolean;
    signLanguageSources: Record<string, string>;
    signLanguageMediaSources: import('../types/options.js').SignLanguageMediaSource[];
    signLanguageMediaSourcesByLang: Record<string, import('../types/options.js').SignLanguageMediaSource[]>;
    signLanguageSrc: string | null;
    signLanguageVideo: HTMLVideoElement | null;
    signLanguageWrapper: HTMLElement | null;
    timeouts: Set<ReturnType<typeof setTimeout>>;
    trackArtworkElement: HTMLElement | null;
    videoWrapper: HTMLElement | null;
    /** Centered buffering spinner (see `.vidply-loading` / `.vidply-buffering` in CSS) */
    loadingOverlayElement: HTMLElement | null;
    debugOverlay: DebugOverlay | null;
    /** Native `playing` listener — must be removed in destroy() */
    _bufferingHideOnMediaPlaying: (() => void) | null;
    /** Nested sign-language / audio-description main-view source swaps */
    _sourceSwapLoadingDepth: number;
    /** AbortController, whose signal feeds every window/document listener and
     *  every user-influenced fetch the Player creates. `destroy()` calls
     *  `abort()` so a torn-down player can never leak listeners or pending
     *  network calls. */
    private _lifecycleController;
    /** While `initializeRenderer()` is running, defer `play()` until init finishes. */
    private _rendererInitInFlight;
    private _playRequestedDuringRendererInit;
    /** Set first in {@link destroy}; async work that resumes later must stop. */
    private _destroyed;
    /** Identifies the newest {@link initializeRenderer} run. */
    private _rendererInitToken;
    /** Releases an older renderer init that waits for a torn-down embed. */
    private _supersedeRendererInit;
    /** Identifies the newest {@link load} call. */
    private _loadGeneration;
    /** Releases an older {@link load} that waits for an in-place source swap. */
    private _supersedeLoad;
    private _transcriptManagerPromise;
    /** Set during {@link load} when iOS primed playback must survive {@link initializeRenderer}. */
    private _preservePlaybackDuringRendererInit;
    constructor(element: string | HTMLElement, options?: Record<string, unknown>);
    /** Convenience getter for subsystems that take an AbortSignal. */
    get lifecycleSignal(): AbortSignal;
    /** True once {@link destroy} has run. */
    get isDestroyed(): boolean;
    /**
     * Get cached text tracks array
     * @returns {Array} Array of text tracks
     */
    get textTracks(): TextTrack[];
    /**
     * Get cached source elements array
     * @returns {Array} Array of source elements
     */
    get sourceElements(): HTMLSourceElement[];
    /**
     * Get cached track elements array
     * @returns {Array} Array of track elements
     */
    get trackElements(): HTMLTrackElement[];
    /**
     * Show a small in-player notice (non-blocking), also announced to screen readers.
     */
    showNotice(message: string, { timeout, priority }?: {
        timeout?: number | undefined;
        priority?: "polite" | "assertive" | undefined;
    }): void;
    init(): Promise<void>;
    /**
     * Ensure the transcript manager is available, creating it on demand.
     * This keeps the initial load fast when transcripts are not needed.
     */
    ensureTranscriptManager(): Promise<TranscriptManager | null>;
    private createTranscriptManager;
    /**
     * Toggle transcript visibility, lazily creating the manager if necessary.
     */
    toggleTranscript(): Promise<void>;
    /**
     * Ensure the audio description manager is available, creating it on demand.
     * This keeps the initial load fast when an audio description is not needed.
     */
    ensureAudioDescriptionManager(): Promise<AudioDescriptionManager | null>;
    /**
     * True when the current media actually exposes audio-description content:
     * an explicit described-audio source, `<source>` elements carrying
     * `data-desc-src` / `data-orig-src`, or a `descriptions` text track.
     * Mirrors `ControlBar.hasAudioDescription()` so the chunk load and the
     * button visibility stay in lock-step.
     */
    hasAudioDescriptionContent(): boolean;
    /**
     * Ensure the sign language manager is available, creating it on demand.
     * This keeps the initial load fast when sign language is not needed.
     */
    ensureSignLanguageManager(): Promise<SignLanguageManager | null>;
    /**
     * True when a sign-language video source (single `signLanguageSrc` or a
     * `signLanguageSources` map) is configured. Mirrors
     * `ControlBar.hasSignLanguage()`.
     */
    hasSignLanguageContent(): boolean;
    private resolveSignLanguageSrc;
    private resolveSignLanguageSources;
    /**
     * Lazy-load and instantiate the floating (in-page PiP) manager. Only
     * created when `options.floating === true` and the media element is a
     * <video>. Audio-only players never float.
     */
    ensureFloatingPlayerManager(): Promise<FloatingPlayerManager | null>;
    /**
     * Initialize feature managers if needed (called during init)
     */
    initFeatureManagers(): Promise<void>;
    /**
     * Detect language from HTML lang attribute
     * @returns {string|null} Language code if available in translations or as built-in, null otherwise
     */
    detectHtmlLanguage(): string | null;
    /**
     * Initialise the resume-playback feature. Lazily constructs a
     * `ResumeManager` on first use so disabled pages don't pay the DOM
     * / listener cost. Repeat calls are safe — the manager's own
     * `init()` is idempotent.
     */
    initResumePlayback(): void;
    /**
     * Render track metadata above the media for single-item players. Skipped
     * when a playlist manager owns the track-info header instead.
     */
    initStandaloneTrackInfo(): void;
    private buildStandaloneTrackInfoData;
    /**
     * Get a unique identifier for the current video
     * Uses data-video-id attribute if available, otherwise hashes the source URL
     * @returns {string|null} Video ID or null if not available
     */
    getVideoId(): string | null;
    /**
     * Simple string hash function
     * @param {string} str - String to hash
     * @returns {string} Hash string
     */
    _hashString(str: string): string;
    saveProgress(): void;
    checkForResume(): void;
    showResumePrompt(savedTime: number): void;
    hideResumePrompt(): void;
    applyTheme(): void;
    setTheme(themeName: ThemeName, customVariables?: Record<string, string>): void;
    getTheme(): ThemeName | undefined;
    setThemeVariable(variableName: string, value: string): void;
    resetTheme(): void;
    createContainer(): void;
    /**
     * Whether the centered play overlay should be created for this player.
     * `playButtonOverlay: 'auto'` keeps it video-only.
     */
    isPlayButtonOverlayEnabled(): boolean;
    /** The node actually inserted into the DOM: the button on audio, the SVG on video. */
    getPlayButtonOverlayNode(): HTMLElement | SVGSVGElement | null;
    /**
     * (Re-)insert the overlay into its host. Audio players hang it on the track
     * artwork, which `PlaylistManager` may only create once a track is loaded —
     * hence the separate, idempotent mount step.
     */
    mountPlayButtonOverlay(host?: HTMLElement | null): void;
    createPlayButtonOverlay(): void;
    /**
     * Purely additive buffering spinner. Never touches play overlay or any other UI —
     * only toggles `vidply-buffering` on the container and manages its own `.vidply-loading` node.
     * Skipped for external providers (YouTube, Vimeo, SoundCloud) which have native loading UI.
     */
    createBufferingLoadingOverlay(): void;
    positionPlayOverlayOnMobile(): void;
    /**
     * Center an overlay on the visible media surface. The video wrapper can be
     * taller than the media (controls, aspect-ratio boxes), so plain 50%/50% CSS
     * would sit too low — same logic as the play overlay button.
     */
    private positionOverlayOnMediaCenter;
    /**
     * Chromeless YouTube: provider pause play sits slightly above the host box center; tune via CSS var.
     */
    private youtubeChromelessPlayOverlayNudgePx;
    /**
     * Visible media surface used to center the play overlay. External renderers
     * hide the host <video>, so their iframe/container must be used instead.
     */
    private getPlayOverlayMediaElement;
    private isPlaylistPanelRightDesktop;
    /**
     * Create and initialize the renderer for the current source.
     *
     * @returns `false` when the player was destroyed or a newer call replaced this
     *   one in the meantime. Rejects when the source itself cannot be used.
     */
    initializeRenderer(): Promise<boolean>;
    /** Like {@link initializeRenderer}, but tries the remaining sources before rejecting. */
    private initializeRendererWithFallbacks;
    /** Whether untried alternatives exist for exactly this source. */
    _hasFallbackFor(src: string | null | undefined): boolean;
    /** A renderer whose source failed must not stay behind half-initialized. */
    private _teardownFailedRenderer;
    _detectRendererClass(src: string): Promise<new (player: Player) => Renderer>;
    _selectBestSource(sourceElements: HTMLSourceElement[]): {
        src: string;
        fallbacks: Array<{
            src: string;
            type: string;
        }>;
    };
    /** Playlist track JSON stores MSE-first `src`; pick a URL like `<source>` negotiation. */
    negotiateTrackPlaybackSource(track: {
        src?: string;
        type?: string;
        sources?: Array<{
            src?: string;
            type?: string;
        }>;
    }, options?: {
        preferNativeElement?: boolean;
    }): NegotiatedMediaSource;
    _fallbackToNextSource(): Promise<boolean>;
    /** Point the media element at a fallback that it plays itself (not through MSE). */
    private _bindFallbackSource;
    /**
     * Invalidate DOM query cache (call when tracks/sources change)
     */
    invalidateTrackCache(): void;
    /**
     * Find a text track by kind and optionally language
     * @param {string} kind - Track kind (captions, subtitles, descriptions, chapters, metadata)
     * @param {string} [language] - Optional language code
     * @returns {TextTrack|null} Found track or null
     */
    findTextTrack(kind: string, language?: string | null): TextTrack | undefined;
    /**
     * Find a source element by attribute
     * @param {string} attribute - Attribute name (e.g., 'data-desc-src')
     * @param {string} [value] - Optional attribute value
     * @returns {Element|null} Found source element or null
     */
    findSourceElement(attribute: string, value?: string | null): HTMLSourceElement | undefined;
    /**
     * Find a track element by its associated TextTrack
     * @param {TextTrack} track - The TextTrack object
     * @returns {Element|null} Found track element or null
     */
    findTrackElement(track: TextTrack): HTMLTrackElement | undefined;
    resolvePosterPath(posterPath: string | null | undefined): string;
    generatePosterFromVideo(time?: number): Promise<string | null>;
    autoGeneratePoster(): Promise<void>;
    showPosterOverlay(): void;
    hidePosterOverlay(): void;
    /**
     * Show the centered loading spinner while the main video source is swapped
     * (sign language / audio description main view). Pair with {@link endSourceSwapLoading}.
     */
    beginSourceSwapLoading(): void;
    /** Clear spinner started by {@link beginSourceSwapLoading} (supports nesting). */
    endSourceSwapLoading(): void;
    /** Strip playlist/idle poster art before YouTube/Vimeo/SoundCloud iframes load. */
    clearVideoPosterForExternalEmbed(): void;
    /** Native embed frame ratio (e.g. Vimeo `getVideoWidth` / `getVideoHeight`). */
    setEmbedAspectRatio(width: number, height: number): void;
    clearEmbedAspectRatio(): void;
    /**
     * Set a managed timeout that will be cleaned up on destroy
     * @param {Function} callback - Callback function
     * @param {number} delay - Delay in milliseconds
     * @returns {number} Timeout ID
     */
    setManagedTimeout(callback: () => void, delay: number): ReturnType<typeof setTimeout>;
    /**
     * Clear a managed timeout
     * @param {number} timeoutId - Timeout ID to clear
     */
    clearManagedTimeout(timeoutId: ReturnType<typeof setTimeout> | null | undefined): void;
    /**
     * Check if a source URL requires an external renderer (YouTube, Vimeo, SoundCloud, HLS, DASH)
     * @param {string} src - Source URL
     * @returns {boolean}
     */
    isExternalRendererUrl(src: string | null | undefined): boolean;
    /**
     * Load new media source (for playlists). Errors are reported through the
     * `error` event and `onError`; the promise never rejects.
     * @param {Object} config - Media configuration
     * @param {string} config.src - Media source URL
     * @param {string} config.type - Media MIME type
     * @param {string} [config.poster] - Poster image URL
     * @param {Array} [config.tracks] - Text tracks (captions, chapters, etc.)
     * @param {string} [config.audioDescriptionSrc] - Audio description video URL
     * @param {string} [config.signLanguageSrc] - Sign language video URL
     * @returns {Promise<boolean>} `true` when this source was loaded, `false` when
     *   it failed, was replaced by a newer call, or the player was destroyed
     */
    load(config: PlayerLoadConfig): Promise<boolean>;
    /**
     * Sync play/pause UI after a source swap. Destroying an HLS/DASH renderer or
     * clearing the media `src` can leave `state.playing` true without a matching
     * `pause` event on the element.
     */
    resetPlaybackStateForSourceChange(options?: {
        pauseElement?: boolean;
    }): void;
    /** After {@link load} succeeds — refresh UI without stopping active playback. */
    syncPlaybackUiAfterSourceLoad(retainMediaPlayback: boolean): void;
    /**
     * Align VidPly state and chrome with the media element (fixes iOS playlist taps
     * where `play` fired but a subsequent `load()` aborted playback without `pause`).
     */
    /** HTML5/HLS/DASH drive play state from the media element; embeds use renderer state. */
    usesMediaElementForPlaybackUi(): boolean;
    syncPlayOverlayVisibility(): void;
    syncPlaybackUiFromMediaElement(): void;
    /**
     * Ensure the current renderer has started its initial load (metadata/manifest)
     * without starting playback. This is useful for playlists to behave like
     * single videos on selection, while still keeping autoplay off.
     */
    ensureLoaded(): void;
    /** True while {@link load} / {@link initializeRenderer} must not pause or reset primed iPhone playback. */
    preservesPlaybackDuringSourceLoad(): boolean;
    /** iPhone playlist taps: keep WebKit playback alive while the renderer inits. */
    beginPreservedPlaybackDuringRendererInit(pendingSrc: string): void;
    endPreservedPlaybackDuringRendererInit(): void;
    /**
     * iOS playlist: remove embed/MSE renderer in the user-gesture turn before
     * {@link iosNativePlayInUserGesture} binds a native `<source>`.
     */
    teardownRendererForNativeGestureSwap(): void;
    /** True while {@link initializeRenderer} is running (playlist prefetch / track change). */
    isRendererInitializing(): boolean;
    /** Resolve playlist / FAL URLs to an absolute href for {@link HTMLMediaElement.src}. */
    resolveMediaSourceUrl(src: string): string;
    /** Guess MIME for a native `<source type>` (TYPO3 single-video markup uses this). */
    private inferNativeSourceMimeType;
    /**
     * Stage like Fluid `VideoSources.html`: one `<source src type>`, no `video.src`.
     * Competing `video.src` + `<source>` leaves iOS at `ns=3` / SRC_NOT_SUPPORTED.
     */
    private mountNativeSourceOnElement;
    /** Stage MP4/HLS on the media element before {@link initializeRenderer} (iPhone playlists). */
    stagePlaylistNativeSource(src: string, mimeType?: string): void;
    /**
     * iOS playlist tap: bind `<source type>` in the user gesture (matches TYPO3 single-video markup).
     * Text tracks must not be on the element yet — see {@link PlaylistManager.attachIosTextTracksAfterMediaLoad}.
     */
    private bindIosPlaylistMediaInUserGesture;
    /**
     * iOS native MP4/HLS: {@link HTMLMediaElement.play} in the user-gesture turn.
     * Prefer this over {@link Renderer.play} for playlists — WebKit rejects when
     * the element has no selected resource (NotSupportedError, rs=0 ns=3).
     */
    iosNativePlayInUserGesture(src: string, mimeType?: string): boolean;
    /**
     * Check if we need to change renderer type
     * @param {string} src - New source URL
     * @returns {boolean}
     */
    /**
     * Update the control bar to refresh button visibility based on available features
     */
    updateControlBar(): void;
    shouldChangeRenderer(src: string): boolean;
    /**
     * Effective embed chrome mode for a provider renderer type.
     */
    getEffectiveEmbedChrome(rendererType: RendererType): 'vidply' | 'provider';
    usesProviderNativeChrome(rendererType?: RendererType | null): boolean;
    shouldHideVidplyControls(): boolean;
    _pendingEmbedRendererType(): RendererType | null;
    /** Keep embed flags in sync when playlists hot-swap YouTube/Vimeo without recreating the player. */
    syncExternalEmbedOptionsForSource(src?: string | null): void;
    /**
     * Toggle classes for provider-native vs VidPly embed chrome.
     * @param pendingRendererType Optional type before the renderer instance exists.
     */
    syncEmbedChromeClass(pendingRendererType?: RendererType): void;
    /** True while a chromeless embed is actively playing (hides center overlay). */
    setEmbedChromeReproducing(active: boolean): void;
    play(): void;
    pause(): void;
    stop(): void;
    toggle(): void;
    /**
     * Seek to a non-negative finite second offset. Non-finite or non-numeric
     * inputs are silently dropped instead of being forwarded to the renderer
     * where they would set `currentTime = NaN` on an HTMLMediaElement.
     */
    seek(time: number): void;
    seekForward(interval?: number): void;
    seekBackward(interval?: number): void;
    isLiveStream(): boolean;
    isBehindLive(): boolean;
    getSecondsBehindLive(): number;
    getLiveSeekRange(): {
        start: number;
        end: number;
    } | null;
    seekToLive(): void;
    /**
     * HTML5 renderers call this before syncing `media.volume` / `media.muted`
     * into player state so programmatic init is not overwritten (Chrome timing).
     */
    shouldSyncVolumeFromMedia(): boolean;
    /**
     * Apply the resolved options volume/mute to the renderer and player state.
     */
    applyVolumeAndMuteSettings(): void;
    /**
     * Set the volume to a finite number in [0, 1]. Non-numeric or NaN
     * input is silently ignored.
     */
    setVolume(volume: number): void;
    getVolume(): number;
    mute(): void;
    unmute(): void;
    toggleMute(): void;
    /**
     * Set playback speed in [0.25, 2]. Silently rejects non-finite input.
     */
    setPlaybackSpeed(speed: number): void;
    getPlaybackSpeed(): number;
    savePlayerPreferences(): void;
    enterFullscreen(): void;
    exitFullscreen(): void;
    /**
     * After leaving fullscreen: put the player back where it was in the viewport
     * and return focus to the fullscreen button (WCAG 2.4.3). Waits two frames so
     * the browser has restored the page layout first.
     */
    restoreFocusAfterFullscreen(): void;
    toggleFullscreen(): void;
    _enablePseudoFullscreen(): void;
    _disablePseudoFullscreen(): void;
    enterPiP(): void;
    exitPiP(): void;
    togglePiP(): void;
    enableCaptions(): void;
    disableCaptions(): void;
    toggleCaptions(): void;
    /**
     * Check if a track file exists. Bounded by a 8s `AbortSignal.timeout`
     * and the player's lifecycle controller, so a slow / hung server cannot
     * keep a request alive past `destroy()`.
     */
    validateTrackExists(url: string): Promise<boolean>;
    /**
     * Strip VTT formatting tags from caption text
     * @param {string} text - Caption text with VTT formatting
     * @returns {string} Plain text without formatting
     */
    stripVTTFormatting(text: string | null | undefined): string;
    /**
     * Find matching caption time based on text content
     * Useful for syncing between videos of different lengths (e.g., with/without audio description)
     * @param {string} targetText - Caption text to search for
     * @param {Array} tracks - Array of caption tracks to search in
     * @returns {number|null} Start time of matching caption, or null if not found
     */
    findMatchingCaptionTime(targetText: string | null | undefined, tracks: Array<{
        kind?: string;
        track?: TextTrack | null;
    }> | null | undefined): number | null;
    enableAudioDescription(): Promise<void | undefined>;
    disableAudioDescription(): Promise<void | undefined>;
    toggleAudioDescription(): Promise<void>;
    enableSignLanguage(): Promise<void | undefined>;
    disableSignLanguage(): Promise<void | undefined>;
    toggleSignLanguage(): Promise<void>;
    toggleSignLanguageInMainView(): Promise<void>;
    setupSignLanguageInteraction(): void | undefined;
    switchSignLanguage(langCode: string): void | undefined;
    showSignLanguageSettingsMenu(): void | undefined;
    hideSignLanguageSettingsMenu({ focusButton }?: {
        focusButton?: boolean | undefined;
    }): void | undefined;
    constrainSignLanguagePosition(): void | undefined;
    saveSignLanguagePreferences(): void | undefined;
    cleanupSignLanguage(): void | undefined;
    showSettings(): void;
    hideSettings(): void;
    /**
     * Lazily build (on first use) and toggle the keyboard-shortcuts help
     * dialog. Reflects the live `keyboardShortcuts` bindings, including any
     * consumer overrides.
     */
    toggleKeyboardHelp(): void;
    showKeyboardHelp(): void;
    hideKeyboardHelp(): void;
    getCurrentTime(): number;
    getDuration(): number;
    isPlaying(): boolean;
    isPaused(): boolean;
    isEnded(): boolean;
    isMuted(): boolean;
    isFullscreen(): boolean;
    /**
     * @param source Renderer whose own source failed. Such an error is certain to
     *   belong to the current source, so it is handled during a source switch too.
     */
    handleError(error: unknown, source?: Renderer): void;
    log(...messages: unknown[]): void;
    /**
     * Wire up resize / orientation / fullscreen listeners. Delegates to
     * `ResponsiveManager`; Player keeps the method name for backward
     * compatibility with external callers that start the feature
     * manually after swapping the container.
     */
    setupResponsiveHandlers(): void;
    destroy(): void;
    /**
     * Set up metadata track handling. Delegates to
     * `MetadataAlertsManager` — Player lazily constructs it so pages
     * without metadata tracks pay no cost.
     */
    setupMetadataHandling(): void;
    normalizeMetadataSelector(selector: unknown): string | null;
    resolveMetadataConfig(map: Record<string, unknown> | null | undefined, key: string | null | undefined): MetadataAlertConfig | null;
    cacheMetadataAlertContent(element: HTMLElement | null | undefined, config?: MetadataAlertConfig): void;
    restoreMetadataAlertContent(element: HTMLElement | null | undefined, config?: MetadataAlertConfig): void;
    focusMetadataTarget(target: string | null | undefined, fallbackElement?: HTMLElement | null): void;
    /** Internal helper: lazily creates the manager for external
     *  entry points that didn't come via `setupMetadataHandling`. */
    private _ensureMetadataManager;
    handleMetadataAlert(selector: string, options?: MetadataAlertOptions): HTMLElement | undefined;
    handleMetadataHashtags(hashtags: string[] | null | undefined): void;
    handleMetadataCue(cue: VTTCue | TextTrackCue): void;
}
//# sourceMappingURL=Player.d.ts.map