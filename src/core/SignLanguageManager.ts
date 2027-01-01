/**
 * Sign Language Video Manager
 * Handles picture-in-picture sign language video overlay
 */

import { DOMUtils } from '../utils/DOMUtils.js';
import { createIconElement } from '../icons/Icons.js';
import { DraggableResizable } from '../utils/DraggableResizable.js';
import { createLabeledSelect, preventDragOnElement } from '../utils/FormUtils.js';
import { DraggablePanel } from '../utils/DraggablePanel.js';
import type { Player } from './Player.js';
import type { SignLanguageMediaSource } from '../types/options.js';

/**
 * Bag of player-event handlers the sign-language overlay binds to so it
 * can mirror the main player's playback state.
 */
interface SignLanguageHandlers {
  play: () => void;
  pause: () => void;
  timeupdate: () => void;
  ratechange: () => void;
  fullscreenchange: (isFullscreen: boolean) => void;
  captionChange?: () => void;
}

interface SignLanguageSettingsHandlers {
  click: (e: MouseEvent) => void;
  keydown: (e: KeyboardEvent) => void;
}

interface SignLanguageInteractionHandlers {
  draggable: DraggableResizable | null;
  customKeyHandler: ((e: KeyboardEvent) => void) | null;
}

export class SignLanguageManager {
  player: Player;
  _mainViewMutedBefore: boolean;
  _mainViewUsingSourceSwap: boolean;
  /** True while a main-view source swap is loading; further toggles are ignored. */
  _mainViewSwapBusy = false;
  currentLanguage: string | null;
  customKeyHandler: ((e: KeyboardEvent) => void) | null;
  desiredPosition: string;
  draggable: DraggableResizable | null;
  handlers: SignLanguageHandlers | null;
  header: HTMLElement | null;
  inMainView: boolean;
  interactionHandlers: SignLanguageInteractionHandlers | null;
  mainViewOriginalSources: HTMLSourceElement[] | null;
  mainViewOriginalSrc: string | null;
  resizeHandles: HTMLElement[];
  selector: HTMLSelectElement | null;
  settingsButton: HTMLButtonElement | null;
  settingsHandlers: SignLanguageSettingsHandlers | null;
  sources: Record<string, string>;
  src: string | null;
  enabled: boolean;
  video: HTMLVideoElement | null;
  wrapper: HTMLElement | null;

  /**
   * Encapsulates the settings-menu DOM, lifecycle (show/hide/outside-
   * click/keyboard nav/positioning), and the drag/resize toggle items.
   * Owned here but lazily created once {@link _setupSettingsButton}
   * instantiates the button it needs to anchor from.
   */
  private _panel: DraggablePanel | null = null;

  // Back-compat getters for external callers (Player.ts exposes these
  // under `signLanguageSettingsMenu` / `signLanguageSettingsMenuVisible`)
  // and for internal readers of the shared menu-item state (which is now
  // panel-owned). Setters are no-ops by design — the panel is the
  // authoritative owner of these values.
  get settingsMenu(): HTMLElement | null {
    return this._panel?.settingsMenu ?? null;
  }
  set settingsMenu(_v: HTMLElement | null) {
    // panel-owned; ignored to keep legacy API surface inert.
  }

  get settingsMenuVisible(): boolean {
    return this._panel?.settingsMenuVisible ?? false;
  }
  set settingsMenuVisible(_v: boolean) {
    // panel-owned.
  }

  get settingsMenuJustOpened(): boolean {
    return this._panel?.justOpened ?? false;
  }
  set settingsMenuJustOpened(_v: boolean) {
    // panel-owned.
  }

  get dragOptionButton(): HTMLElement | null {
    return this._panel?.dragOptionButton ?? null;
  }
  get dragOptionText(): Element | null {
    return this._panel?.dragOptionText ?? null;
  }
  get resizeOptionButton(): HTMLElement | null {
    return this._panel?.resizeOptionButton ?? null;
  }
  get resizeOptionText(): Element | null {
    return this._panel?.resizeOptionText ?? null;
  }

  constructor(player: Player) {
    this.player = player;

    // Sources — playlists and load() set player.signLanguageSrc; options may lag.
    this.src = SignLanguageManager.resolveSrc(player);
    this.sources = SignLanguageManager.resolveSources(player);
    this.currentLanguage = null;
    this.desiredPosition = player.options.signLanguagePosition || 'bottom-right';

    // DOM elements
    this.wrapper = null;
    this.header = null;
    this.video = null;
    this.selector = null;
    this.settingsButton = null;
    this.resizeHandles = [];

    // State
    this.enabled = false;
    this.inMainView = false; // sign language shown in main video (src swap, like audio description)
    this.mainViewOriginalSrc = null;
    this.mainViewOriginalSources = null;
    this._mainViewUsingSourceSwap = false;
    this._mainViewMutedBefore = false;

    // Handlers
    this.handlers = null;
    this.settingsHandlers = null;
    this.interactionHandlers = null;
    this.draggable = null;
    this.customKeyHandler = null;
  }

  /**
   * Resolve the active sign-language URL from player state (playlist tracks
   * update `player.signLanguageSrc`; options are the init-time fallback).
   */
  static resolveSrc(player: Player): string | null {
    const src = player.signLanguageSrc ?? player.options.signLanguageSrc ?? null;
    return src && src.length > 0 ? src : null;
  }

  static resolveSources(player: Player): Record<string, string> {
    const fromPlayer = player.signLanguageSources;
    if (fromPlayer && Object.keys(fromPlayer).length > 0) {
      return { ...fromPlayer };
    }
    return { ...(player.options.signLanguageSources || {}) };
  }

  /**
   * Progressive format variants for a single sign track (MP4 + WebM, …).
   * Language-specific `signLanguageSources` stays one URL per locale.
   */
  static resolveMediaSources(player: Player): SignLanguageMediaSource[] {
    const fromPlayer = player.signLanguageMediaSources;
    const fromOptions = player.options.signLanguageMediaSources;
    const configured =
      fromPlayer && fromPlayer.length > 0
        ? fromPlayer
        : fromOptions && fromOptions.length > 0
          ? fromOptions
          : [];
    const normalized = SignLanguageManager.normalizeMediaSources(configured);
    if (normalized.length > 0) {
      return normalized;
    }
    const src = SignLanguageManager.resolveSrc(player);
    if (!src) {
      return [];
    }
    const type = SignLanguageManager.inferVideoTypeFromUrl(src);
    return [{ src, ...(type ? { type } : {}) }];
  }

  static normalizeMediaSources(input: unknown): SignLanguageMediaSource[] {
    if (!Array.isArray(input)) {
      return [];
    }
    const out: SignLanguageMediaSource[] = [];
    for (const item of input) {
      if (!item || typeof item !== 'object') {
        continue;
      }
      const src = (item as { src?: unknown }).src;
      if (typeof src !== 'string' || !src.trim()) {
        continue;
      }
      const type = (item as { type?: unknown }).type;
      out.push({
        src: src.trim(),
        ...(typeof type === 'string' && type.trim() ? { type: type.trim() } : {})
      });
    }
    return out;
  }

  static inferVideoTypeFromUrl(url: string): string {
    if (!url) {
      return '';
    }
    const cleanUrl = (url.split('?')[0] ?? '').toLowerCase();
    if (cleanUrl.endsWith('.mp4')) {
      return 'video/mp4';
    }
    if (cleanUrl.endsWith('.webm')) {
      return 'video/webm';
    }
    if (cleanUrl.endsWith('.ogv') || cleanUrl.endsWith('.ogg')) {
      return 'video/ogg';
    }
    return '';
  }

  _playbackSourcesForUrl(
    url: string | null,
    includeFormatVariants: boolean
  ): SignLanguageMediaSource[] {
    if (!url) {
      return [];
    }
    if (includeFormatVariants) {
      const variants = SignLanguageManager.resolveMediaSources(this.player);
      if (variants.length > 0) {
        return variants;
      }
    }
    const type = this._inferVideoType(url);
    return [{ src: url, ...(type ? { type } : {}) }];
  }

  _playbackSourcesForLanguage(
    langCode: string | null,
    primaryUrl: string | null
  ): SignLanguageMediaSource[] {
    if (langCode) {
      const map =
        this.player.signLanguageMediaSourcesByLang &&
        Object.keys(this.player.signLanguageMediaSourcesByLang).length > 0
          ? this.player.signLanguageMediaSourcesByLang
          : this.player.options.signLanguageMediaSourcesByLang || {};
      const forLang = SignLanguageManager.normalizeMediaSources(map[langCode]);
      if (forLang.length > 0) {
        return forLang;
      }
    }
    if (primaryUrl) {
      return this._playbackSourcesForUrl(primaryUrl, false);
    }
    return SignLanguageManager.resolveMediaSources(this.player);
  }

  _resolveSignPlaybackSources(
    hasMultipleSources: boolean,
    url: string | null,
    langCode: string | null
  ): SignLanguageMediaSource[] {
    if (hasMultipleSources) {
      return this._playbackSourcesForLanguage(langCode, url);
    }
    return this._playbackSourcesForUrl(url, true);
  }

  _createSourceElements(sources: SignLanguageMediaSource[]): HTMLSourceElement[] {
    return sources
      .filter((entry) => entry.src)
      .map((entry) => {
        const source = document.createElement('source');
        source.setAttribute('src', entry.src);
        const type = entry.type || this._inferVideoType(entry.src);
        if (type) {
          source.setAttribute('type', type);
        }
        return source;
      });
  }

  _mountSignSourcesOnVideo(video: HTMLVideoElement, sources: SignLanguageMediaSource[]) {
    video.removeAttribute('src');
    Array.from(video.querySelectorAll('source')).forEach((source) => source.remove());
    const elements = this._createSourceElements(sources);
    const trackNode = video.querySelector('track');
    elements.forEach((source) => {
      if (trackNode) {
        video.insertBefore(source, trackNode);
      } else {
        video.appendChild(source);
      }
    });
    video.load();
  }

  /**
   * Check if sign language is available
   */
  isAvailable() {
    return Object.keys(this.sources).length > 0 || Boolean(this.src);
  }

  /**
   * Enable sign language video
   */
  enable() {
    const hasMultipleSources = Object.keys(this.sources).length > 0;
    const hasSingleSource = Boolean(this.src);

    if (!hasMultipleSources && !hasSingleSource) {
      console.warn('No sign language video source provided');
      return;
    }

    if (this.wrapper) {
      // Already exists, just show it
      this.wrapper.style.display = 'block';
      this.enabled = true;
      this.player.state.signLanguageEnabled = true;
      this.player.emit('signlanguageenabled');

      // Focus settings button
      this.player.setManagedTimeout(() => {
        if (this.settingsButton && document.contains(this.settingsButton)) {
          this.settingsButton.focus({ preventScroll: true });
        }
      }, 150);
      return;
    }

    // Determine initial language
    let initialLang = null;
    let initialSrc = null;

    if (hasMultipleSources) {
      initialLang = this._determineInitialLanguage();
      initialSrc = this.sources[initialLang] ?? null;
      this.currentLanguage = initialLang;
    } else {
      initialSrc = this.src;
    }

    const playbackSources = this._resolveSignPlaybackSources(
      hasMultipleSources,
      initialSrc,
      initialLang
    );

    // Create UI
    this._createWrapper();
    this._createHeader(hasMultipleSources, initialLang);
    this._createVideo(playbackSources);
    this._createResizeHandles();

    // Assemble. The create methods mutate this.wrapper/this.video, but
    // TypeScript still sees them as null due to the earlier
    // `if (this.wrapper) return` narrowing, so re-read via a typed alias.
    const wrapper = this.wrapper as HTMLElement | null;
    const video = this.video as HTMLVideoElement | null;
    if (!wrapper || !video) {
      return;
    }
    wrapper.appendChild(this.header as Node);
    wrapper.appendChild(video);
    this.resizeHandles.forEach((handle) => wrapper.appendChild(handle));

    // Set initial size
    this._applyInitialSize();

    // Add to container
    this.player.container.appendChild(wrapper);

    // Position
    requestAnimationFrame(() => {
      this.constrainPosition();
    });

    // Sync with main video
    video.currentTime = this.player.state.currentTime;
    if (!this.player.state.paused) {
      video.play().catch((e: unknown) => {
        if (typeof console !== 'undefined' && console.debug) {
          console.debug('[VidPly] sign-language play() rejected:', e);
        }
      });
    }

    // Setup interaction
    this._setupInteraction();

    // Setup event handlers
    this._setupEventHandlers(hasMultipleSources);

    this.enabled = true;
    this.player.state.signLanguageEnabled = true;
    this.player.emit('signlanguageenabled');

    // Focus settings button
    this.player.setManagedTimeout(() => {
      if (this.settingsButton && document.contains(this.settingsButton)) {
        this.settingsButton.focus({ preventScroll: true });
      }
    }, 150);
  }

  /**
   * Disable sign language video
   */
  disable() {
    if (this.settingsMenuVisible) {
      this.hideSettingsMenu({ focusButton: false });
    }

    // Remove the mode badge so it doesn't linger past the overlay
    // (e.g. if user hides sign language while drag/resize mode was on).
    this._hideModeBadge();

    if (this.wrapper) {
      this.wrapper.style.display = 'none';
    }
    this.enabled = false;
    this.player.state.signLanguageEnabled = false;
    this.player.emit('signlanguagedisabled');
  }

  /**
   * Toggle sign language video
   */
  toggle() {
    if (this.enabled) {
      this.disable();
    } else {
      this.enable();
    }
  }

  /**
   * Keep `<video>.muted` and `player.state.muted` in sync during main-view source swap
   * (volume UI reads state; direct `el.muted` writes desync and silence the sign track).
   */
  _applyMainViewMutedState(muted: boolean) {
    if (this.player.renderer?.setMuted) {
      this.player.renderer.setMuted(muted);
    } else if (this.player.element?.tagName === 'VIDEO') {
      (this.player.element as HTMLVideoElement).muted = muted;
    }
    this.player.state.muted = muted;
  }

  _shouldStripPosterForMainViewSwap(
    shouldKeepPoster: boolean,
    wasPlaying: boolean,
    currentTime: number
  ): boolean {
    return !shouldKeepPoster || wasPlaying || currentTime > 0;
  }

  _prepareMainViewPosterBeforeLoad(
    el: HTMLVideoElement,
    posterValue: string | null | undefined,
    shouldStripPoster: boolean
  ): void {
    if (shouldStripPoster) {
      // Poster as backdrop under the spinner while the emptied element loads;
      // the native poster must go, or it would flash again after load().
      this.player.showPosterOverlay?.();
      el.removeAttribute('poster');
      el.poster = '';
    } else if (posterValue) {
      el.poster = posterValue;
    }
  }

  async _seekMainViewAfterSwap(currentTime: number): Promise<void> {
    const el = this.player.element as HTMLVideoElement;
    await new Promise<void>((resolve) => {
      let timer: ReturnType<typeof setTimeout> | null = null;
      const done = () => {
        el.removeEventListener('seeked', done);
        if (timer) clearTimeout(timer);
        resolve();
      };
      el.addEventListener('seeked', done);
      timer = setTimeout(done, 3000);
      this.player.seek(currentTime);
    });
  }

  async _restoreMainViewPlaybackAfterSwap(currentTime: number, wasPlaying: boolean): Promise<void> {
    if (currentTime > 0) {
      await this._seekMainViewAfterSwap(currentTime);
    }
    if (wasPlaying) {
      try {
        this.player.play();
      } catch (e) {
        this.player.log?.('Sign language main view: play after source swap failed', e, 'warn');
      }
    } else {
      this.player.pause();
    }
  }

  async _runMainViewSourceSwap(options: {
    currentTime: number;
    wasPlaying: boolean;
    shouldKeepPoster: boolean;
    posterValue: string | null | undefined;
    swap: () => Promise<void>;
  }): Promise<void> {
    const { currentTime, wasPlaying, shouldKeepPoster, posterValue, swap } = options;
    const el = this.player.element as HTMLVideoElement;
    const shouldStripPoster = this._shouldStripPosterForMainViewSwap(
      shouldKeepPoster,
      wasPlaying,
      currentTime
    );

    const posterAttribute = el.getAttribute('poster') || posterValue;
    this._prepareMainViewPosterBeforeLoad(el, posterValue, shouldStripPoster);
    this.player.beginSourceSwapLoading?.();

    try {
      await swap();
      this._applyMainViewMutedState(this._mainViewMutedBefore);
      await this._restoreMainViewPlaybackAfterSwap(currentTime, wasPlaying);
    } finally {
      if (shouldStripPoster) {
        this.player.hidePosterOverlay?.();
        // Playback has started or seeked by now, so the native poster stays hidden
        // until the next load / stop.
        if (posterAttribute && !el.getAttribute('poster')) {
          el.setAttribute('poster', posterAttribute);
        }
      }
      this.player.endSourceSwapLoading?.();
    }
  }

  async _runExclusiveMainViewSwap(task: () => Promise<void>): Promise<void> {
    if (this._mainViewSwapBusy) return;
    this._mainViewSwapBusy = true;
    try {
      await task();
    } finally {
      this._mainViewSwapBusy = false;
    }
  }

  /**
   * Enable sign language in main view: replace main video src with sign language URL (like audio description).
   * Same video element, different URL; no overlay.
   */
  async enableInMainView() {
    return this._runExclusiveMainViewSwap(() => this._enableInMainView());
  }

  async _enableInMainView() {
    const hasMultipleSources = Object.keys(this.sources).length > 0;
    const hasSingleSource = Boolean(this.src);
    if (!hasMultipleSources && !hasSingleSource) return;
    if (!this.player.element || this.player.element.tagName !== 'VIDEO') return;
    if (this.inMainView) return;

    let signSrc;
    if (hasMultipleSources) {
      const initialLang = this._determineInitialLanguage();
      this.currentLanguage = initialLang;
      signSrc = this.sources[initialLang];
    } else {
      signSrc = this.src;
    }

    const el = this.player.element as HTMLVideoElement;
    const currentTime = this.player.state.currentTime;
    const wasPlaying = this.player.state.playing;
    const posterValue = el.poster || el.getAttribute('poster') || this.player.options.poster;
    const shouldKeepPoster = currentTime < 0.1 && !wasPlaying;

    const sourceElements: HTMLSourceElement[] = Array.from(el.querySelectorAll('source'));
    const firstSource = sourceElements[0];
    this.mainViewOriginalSrc =
      el.currentSrc && el.currentSrc.length > 0
        ? el.currentSrc
        : el.src && el.src.length > 0
          ? el.src
          : firstSource && firstSource.getAttribute('src')
            ? firstSource.getAttribute('src')
            : '';
    this._mainViewMutedBefore = this.player.state.muted;

    const activeLang = hasMultipleSources
      ? this.currentLanguage || this._determineInitialLanguage()
      : null;
    const mediaSources = this._resolveSignPlaybackSources(
      hasMultipleSources,
      signSrc ?? null,
      activeLang
    );
    if (mediaSources.length === 0) {
      return;
    }

    const useSourceElements = sourceElements.length > 0 || mediaSources.length > 0;
    if (useSourceElements) {
      if (sourceElements.length > 0) {
        this.mainViewOriginalSources = sourceElements;
        this.mainViewOriginalSources.forEach((source) => source.remove());
      }
      if (el.hasAttribute('src')) {
        el.removeAttribute('src');
      }
      Array.from(el.querySelectorAll('source')).forEach((source) => source.remove());
      const trackNode = el.querySelector('track');
      const signSourceElements = this._createSourceElements(mediaSources);
      signSourceElements.forEach((source) => {
        if (trackNode) {
          el.insertBefore(source, trackNode);
        } else {
          el.appendChild(source);
        }
      });
      this._mainViewUsingSourceSwap = true;
    } else {
      el.src = signSrc ?? '';
      this._mainViewUsingSourceSwap = false;
    }
    this._applyMainViewMutedState(this._mainViewMutedBefore);
    this.player.currentSource =
      this.player.signLanguageSrc ?? signSrc ?? mediaSources[0]?.src ?? '';
    if (typeof this.player.invalidateTrackCache === 'function') {
      this.player.invalidateTrackCache();
    }

    await this._runMainViewSourceSwap({
      currentTime,
      wasPlaying,
      shouldKeepPoster,
      posterValue: typeof posterValue === 'string' ? posterValue : null,
      swap: async () => {
        el.load();
        await this._waitForMediaReadyMainView(currentTime > 0 || wasPlaying);
        this._applyMainViewMutedState(this._mainViewMutedBefore);
      }
    });

    this.inMainView = true;
    this.player.state.signLanguageInMainView = true;
    if (this.player.videoWrapper) {
      this.player.videoWrapper.classList.add('vidply-sign-language-main-view-active');
    }
    this.player.emit('signlanguageinmainviewenabled');
  }

  /**
   * Disable sign language in main view: restore main video src.
   */
  async disableInMainView() {
    return this._runExclusiveMainViewSwap(() => this._disableInMainView());
  }

  async _disableInMainView() {
    if (!this.inMainView) return;
    if (!this.mainViewOriginalSrc && !this.mainViewOriginalSources) {
      this.inMainView = false;
      this.player.state.signLanguageInMainView = false;
      if (this.player.videoWrapper) {
        this.player.videoWrapper.classList.remove('vidply-sign-language-main-view-active');
      }
      this.player.emit('signlanguageinmainviewdisabled');
      return;
    }

    const el = this.player.element as HTMLVideoElement;
    const currentTime = this.player.state.currentTime;
    const wasPlaying = this.player.state.playing;
    const posterValue = el.poster || el.getAttribute('poster') || this.player.options.poster;
    const shouldKeepPoster = currentTime < 0.1 && !wasPlaying;

    if (
      this._mainViewUsingSourceSwap &&
      this.mainViewOriginalSources &&
      this.mainViewOriginalSources.length > 0
    ) {
      (Array.from(el.querySelectorAll('source')) as HTMLSourceElement[]).forEach(
        (source: HTMLSourceElement) => source.remove()
      );
      const trackNode = el.querySelector('track');
      this.mainViewOriginalSources.forEach((source: HTMLSourceElement) => {
        if (trackNode) {
          el.insertBefore(source, trackNode);
        } else {
          el.appendChild(source);
        }
      });
      this._mainViewUsingSourceSwap = false;
    } else if (this.mainViewOriginalSrc) {
      el.src = this.mainViewOriginalSrc;
    }
    this._applyMainViewMutedState(this._mainViewMutedBefore);
    this.player.currentSource = this.mainViewOriginalSrc || el.querySelector('source')?.src || '';
    if (typeof this.player.invalidateTrackCache === 'function') {
      this.player.invalidateTrackCache();
    }

    await this._runMainViewSourceSwap({
      currentTime,
      wasPlaying,
      shouldKeepPoster,
      posterValue: typeof posterValue === 'string' ? posterValue : null,
      swap: async () => {
        el.load();
        await this._waitForMediaReadyMainView(currentTime > 0 || wasPlaying);
        this._applyMainViewMutedState(this._mainViewMutedBefore);
      }
    });

    this.mainViewOriginalSrc = null;
    this.mainViewOriginalSources = null;
    this.inMainView = false;
    this.player.state.signLanguageInMainView = false;
    if (this.player.videoWrapper) {
      this.player.videoWrapper.classList.remove('vidply-sign-language-main-view-active');
    }
    this.player.emit('signlanguageinmainviewdisabled');
  }

  /**
   * Wait for media ready (like AudioDescriptionManager).
   */
  async _waitForMediaReadyMainView(needSeek = false) {
    const el = this.player.element;
    const loadedMetaPromise = new Promise<void>((resolve) => {
      if (el.readyState >= 1) {
        resolve();
        return;
      }
      const onLoad = () => {
        el.removeEventListener('loadedmetadata', onLoad);
        el.removeEventListener('error', onError);
        resolve();
      };
      const onError = () => {
        el.removeEventListener('loadedmetadata', onLoad);
        el.removeEventListener('error', onError);
        resolve();
      };
      el.addEventListener('loadedmetadata', onLoad);
      el.addEventListener('error', onError, { once: true });
    });
    const timeoutPromise = new Promise((r) => setTimeout(r, 10000));
    await Promise.race([loadedMetaPromise, timeoutPromise]);
    await new Promise((r) => setTimeout(r, 300));
    if (needSeek) {
      await new Promise<void>((resolve) => {
        if (el.readyState >= 3) resolve();
        else {
          const onCanPlay = () => {
            el.removeEventListener('canplay', onCanPlay);
            el.removeEventListener('canplaythrough', onCanPlay);
            resolve();
          };
          el.addEventListener('canplay', onCanPlay, { once: true });
          el.addEventListener('canplaythrough', onCanPlay, { once: true });
          setTimeout(() => {
            el.removeEventListener('canplay', onCanPlay);
            el.removeEventListener('canplaythrough', onCanPlay);
            resolve();
          }, 3000);
        }
      });
    }
  }

  /**
   * Toggle sign language in main view (src swap, like audio description).
   */
  toggleInMainView() {
    if (this.inMainView) {
      void this.disableInMainView();
    } else {
      void this.enableInMainView();
    }
  }

  /**
   * Switch to a different sign language
   */
  switchLanguage(langCode: string) {
    if (!this.sources[langCode]) return;
    if (this.inMainView && this._mainViewSwapBusy) return;

    this.currentLanguage = langCode;

    if (this.video) {
      const currentTime = this.video.currentTime;
      const wasPlaying = !this.video.paused;
      const nextSources = this._playbackSourcesForLanguage(langCode, this.sources[langCode]);
      this._mountSignSourcesOnVideo(this.video, nextSources);
      this.video.currentTime = currentTime;
      if (wasPlaying) {
        // Autoplay can be rejected by browser policy; debug-log
        // unknown errors instead of silently swallowing.
        this.video.play().catch((e: unknown) => {
          if (typeof console !== 'undefined' && console.debug) {
            console.debug('[VidPly] sign-language play() rejected:', e);
          }
        });
      }
    }

    if (this.inMainView && this.player.element && this.player.element.tagName === 'VIDEO') {
      const el = this.player.element as HTMLVideoElement;
      const currentTime = this.player.state.currentTime;
      const wasPlaying = this.player.state.playing;
      const posterValue = el.poster || el.getAttribute('poster') || this.player.options.poster;
      const shouldKeepPoster = currentTime < 0.1 && !wasPlaying;
      const nextSources = this._playbackSourcesForLanguage(langCode, this.sources[langCode]);

      if (this._mainViewUsingSourceSwap) {
        Array.from(el.querySelectorAll('source')).forEach((source) => source.remove());
        const trackNode = el.querySelector('track');
        const signSourceElements = this._createSourceElements(nextSources);
        signSourceElements.forEach((source) => {
          if (trackNode) {
            el.insertBefore(source, trackNode);
          } else {
            el.appendChild(source);
          }
        });
      } else {
        el.src = this.sources[langCode];
      }
      this.player.currentSource = this.sources[langCode];
      if (typeof this.player.invalidateTrackCache === 'function') {
        this.player.invalidateTrackCache();
      }

      void this._runExclusiveMainViewSwap(() =>
        this._runMainViewSourceSwap({
          currentTime,
          wasPlaying,
          shouldKeepPoster,
          posterValue: typeof posterValue === 'string' ? posterValue : null,
          swap: async () => {
            el.load();
            await this._waitForMediaReadyMainView(true);
            this._applyMainViewMutedState(this._mainViewMutedBefore);
          }
        })
      );
    }

    this.player.emit('signlanguagelanguagechanged', langCode);
  }

  _inferVideoType(url: string): string {
    if (!url) return '';
    const cleanUrl = (url.split('?')[0] ?? '').toLowerCase();
    if (cleanUrl.endsWith('.mp4')) return 'video/mp4';
    if (cleanUrl.endsWith('.webm')) return 'video/webm';
    if (cleanUrl.endsWith('.ogv') || cleanUrl.endsWith('.ogg')) return 'video/ogg';
    return '';
  }

  /**
   * Get language label
   */
  getLanguageLabel(langCode: string): string {
    const langNames: Record<string, string> = {
      en: 'English',
      de: 'Deutsch',
      es: 'Español',
      fr: 'Français',
      it: 'Italiano',
      ja: '日本語',
      pt: 'Português',
      ar: 'العربية',
      hi: 'हिन्दी'
    };
    return langNames[langCode] || langCode.toUpperCase();
  }

  /**
   * Determine initial sign language
   */
  _determineInitialLanguage(): string {
    // Try caption language
    if (this.player.captionManager && this.player.captionManager.currentTrack) {
      const captionLang = this.player.captionManager.currentTrack.language
        ?.toLowerCase()
        .split('-')[0];
      if (captionLang && this.sources[captionLang]) {
        return captionLang;
      }
    }

    // Try player language
    if (this.player.options.language) {
      const playerLang = this.player.options.language.toLowerCase().split('-')[0];
      if (playerLang && this.sources[playerLang]) {
        return playerLang;
      }
    }

    // First available
    return Object.keys(this.sources)[0] ?? '';
  }

  /**
   * Create wrapper element
   */
  _createWrapper() {
    this.wrapper = document.createElement('div');
    this.wrapper.className = 'vidply-sign-language-wrapper';
    this.wrapper.setAttribute('tabindex', '0');
    this.wrapper.setAttribute('aria-label', this.player.i18n.t('player.signLanguageDragResize'));
  }

  /**
   * Create header element
   */
  _createHeader(hasMultipleSources: boolean, initialLang: string | null) {
    const classPrefix = this.player.options.classPrefix;

    this.header = DOMUtils.createElement('div', {
      className: `${classPrefix}-sign-language-header`,
      attributes: { tabindex: '0' }
    });

    const headerLeft = DOMUtils.createElement('div', {
      className: `${classPrefix}-sign-language-header-left`
    });

    const title = DOMUtils.createElement('h3', {
      textContent: this.player.i18n.t('player.signLanguageVideo')
    });

    // Settings button
    this._createSettingsButton(headerLeft);

    // Language selector
    if (hasMultipleSources) {
      this._createLanguageSelector(headerLeft, initialLang);
    }

    headerLeft.appendChild(title);

    // Close button
    const closeButton = this._createCloseButton();

    this.header.appendChild(headerLeft);
    this.header.appendChild(closeButton);
  }

  /**
   * Create settings button and wire it to a {@link DraggablePanel}
   * that owns the drag/resize settings menu and its lifecycle.
   */
  _createSettingsButton(container: HTMLElement) {
    const classPrefix = this.player.options.classPrefix;
    const ariaLabel = this.player.i18n.t('player.signLanguageSettings');

    this.settingsButton = DOMUtils.createElement('button', {
      className: `${classPrefix}-sign-language-settings`,
      attributes: {
        type: 'button',
        'aria-label': ariaLabel,
        'aria-expanded': 'false'
      }
    }) as HTMLButtonElement;
    this.settingsButton.appendChild(createIconElement('settings'));
    DOMUtils.attachTooltip(this.settingsButton, ariaLabel, classPrefix);

    // The panel ties the settings-menu DOM, outside-click dismissal,
    // keyboard navigation, and drag/resize toggle items together
    // with the shared lifecycle signal. The manager still owns the
    // side effects that happen when a mode actually toggles (badge,
    // announcement, focus target), so the click callbacks below run
    // the manager's own toggle methods.
    this._panel = new DraggablePanel({
      player: this.player,
      namespace: 'sign-language',
      settingsButton: this.settingsButton,
      getDraggable: () => this.draggable,
      i18nKeys: {
        enableDrag: 'player.enableSignDragMode',
        disableDrag: 'player.disableSignDragMode',
        enableDragAria: 'player.enableSignDragModeAria',
        disableDragAria: 'player.disableSignDragModeAria',
        enableResize: 'player.enableSignResizeMode',
        disableResize: 'player.disableSignResizeMode',
        enableResizeAria: 'player.enableSignResizeModeAria',
        disableResizeAria: 'player.disableSignResizeModeAria',
        closeMenu: 'transcript.closeMenu'
      },
      menuAlign: 'center',
      getMenuParent: () => this.wrapper,
      getBadgeHost: () => this.wrapper,
      // Existing CSS uses `.vidply-sign-mode-badge` (shorter than
      // the namespace default) — pin the class so the styling
      // keeps applying without having to duplicate the rule.
      badgeClass: `${this.player.options.classPrefix}-sign-mode-badge`,
      onDragItemClick: (panel) => {
        this.toggleKeyboardDragMode();
        // Keep focus off the settings button so arrow keys go to
        // the draggable overlay.
        panel.hide({ focusButton: false });
        if (this.draggable?.keyboardDragMode) {
          setTimeout(() => {
            this.wrapper?.focus?.({ preventScroll: true });
          }, 20);
        }
      },
      onResizeItemClick: (panel) => {
        const enabled = this.toggleResizeMode({ focus: false });
        if (enabled) {
          panel.hide({ focusButton: false });
          setTimeout(() => {
            this.wrapper?.focus?.({ preventScroll: true });
          }, 20);
        } else {
          panel.hide({ focusButton: true });
        }
      }
    });

    this.settingsHandlers = {
      click: (e: MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        this._panel?.markJustOpenedForClick();
        this._panel?.toggle();
      },
      keydown: (e: KeyboardEvent) => {
        if (e.key === 'd' || e.key === 'D') {
          e.preventDefault();
          e.stopPropagation();
          this.toggleKeyboardDragMode();
        } else if (e.key === 'r' || e.key === 'R') {
          e.preventDefault();
          e.stopPropagation();
          this.toggleResizeMode();
        } else if (e.key === 'Escape' && this.settingsMenuVisible) {
          e.preventDefault();
          e.stopPropagation();
          this.hideSettingsMenu();
        }
      }
    };

    this.settingsButton.addEventListener('click', this.settingsHandlers.click);
    this.settingsButton.addEventListener('keydown', this.settingsHandlers.keydown);
    container.appendChild(this.settingsButton);
  }

  /**
   * Create language selector
   */
  _createLanguageSelector(container: HTMLElement, initialLang: string | null) {
    const classPrefix = this.player.options.classPrefix;
    const selectId = `${classPrefix}-sign-language-select-${Date.now()}`;

    const options = Object.keys(this.sources).map((langCode) => ({
      value: langCode,
      text: this.getLanguageLabel(langCode),
      selected: langCode === initialLang
    }));

    const { label, select } = createLabeledSelect({
      i18n: this.player.i18n,
      classPrefix,
      labelClass: `${classPrefix}-sign-language-label`,
      selectClass: `${classPrefix}-sign-language-select`,
      labelText: 'settings.language',
      selectId,
      options,
      onChange: (e) => {
        e.stopPropagation();
        this.switchLanguage((e.target as HTMLSelectElement).value);
      }
    });

    this.selector = select as HTMLSelectElement;

    const selectorWrapper = DOMUtils.createElement('div', {
      className: `${classPrefix}-sign-language-selector-wrapper`
    });
    selectorWrapper.appendChild(label);
    selectorWrapper.appendChild(this.selector);

    preventDragOnElement(selectorWrapper);
    container.appendChild(selectorWrapper);
  }

  /**
   * Create close button
   */
  _createCloseButton() {
    const classPrefix = this.player.options.classPrefix;
    const ariaLabel = this.player.i18n.t('player.closeSignLanguage');

    const closeButton = DOMUtils.createElement('button', {
      className: `${classPrefix}-sign-language-close`,
      attributes: {
        type: 'button',
        'aria-label': ariaLabel
      }
    });
    closeButton.appendChild(createIconElement('close'));
    DOMUtils.attachTooltip(closeButton, ariaLabel, classPrefix);

    // Bind to the player lifecycle so the listener is dropped on teardown
    // even if the button is detached without going through cleanup().
    closeButton.addEventListener(
      'click',
      () => {
        this.disable();
        const signLanguageButton = this.player.controlBar?.controls?.signLanguage;
        if (signLanguageButton) {
          this.player.setManagedTimeout(() => {
            signLanguageButton.focus({ preventScroll: true });
          }, 0);
        }
      },
      { signal: this.player.lifecycleSignal }
    );

    return closeButton;
  }

  /**
   * Create video element
   */
  _createVideo(sources: SignLanguageMediaSource[]) {
    this.video = document.createElement('video');
    this.video.className = 'vidply-sign-language-video';
    this.video.setAttribute('aria-label', this.player.i18n.t('player.signLanguage'));
    this.video.muted = true;
    this.video.setAttribute('playsinline', '');
    this._mountSignSourcesOnVideo(this.video, sources);
  }

  /**
   * Create resize handles
   */
  _createResizeHandles() {
    const classPrefix = this.player.options.classPrefix;

    this.resizeHandles = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].map((dir) => {
      const handle = DOMUtils.createElement('div', {
        className: `${classPrefix}-sign-resize-handle ${classPrefix}-sign-resize-${dir}`,
        attributes: {
          'data-direction': dir,
          'data-vidply-managed-resize': 'true',
          'aria-hidden': 'true'
        }
      });
      handle.style.display = 'none';
      return handle;
    });
  }

  /**
   * Apply initial size
   */
  _applyInitialSize() {
    const wrapper = this.wrapper;
    if (!wrapper) return;
    const saved = this.player.storage.getSignLanguagePreferences() as {
      size?: { width?: string };
    } | null;
    const savedWidth = saved?.size?.width?.match(/^(\d+(?:\.\d+)?)px$/);
    const availableWidth =
      this.player.videoWrapper?.getBoundingClientRect().width || window.innerWidth || 280;
    const width = savedWidth ? Number(savedWidth[1]) : 280;
    wrapper.style.width = `${Math.min(Math.max(width, 150), Math.max(availableWidth, 150))}px`;
    wrapper.style.height = 'auto';
  }

  /**
   * Setup interaction (drag and resize)
   */
  _setupInteraction() {
    const isMobile = window.innerWidth < 768;
    const isFullscreen = this.player.state.fullscreen;

    // Historically, drag/resize was disabled on mobile unless fullscreen to avoid scroll conflicts.
    // Now that we support touch/pointer dragging with proper `touch-action` handling, enable it
    // by default on iOS/Android as well. Allow opting out via option.
    if (isMobile && !isFullscreen && this.player?.options?.signLanguageDragOnMobile === false) {
      if (this.draggable) {
        this.draggable.destroy();
        this.draggable = null;
      }
      return;
    }

    if (this.draggable) return;

    const wrapper = this.wrapper;
    if (!wrapper) return;

    const classPrefix = this.player.options.classPrefix;

    this.draggable = new DraggableResizable(wrapper, {
      // Allow dragging from anywhere on the sign-language window (better for touch).
      // We still block dragging when interacting with controls via `onDragStart` below.
      dragHandle: this.wrapper,
      resizeHandles: this.resizeHandles,
      constrainToViewport: true,
      maintainAspectRatio: true,
      minWidth: 150,
      minHeight: 100,
      classPrefix: `${classPrefix}-sign`,
      keyboardDragKey: 'd',
      keyboardResizeKey: 'r',
      keyboardStep: 10,
      keyboardStepLarge: 50,
      pointerResizeIndicatorText: this.player.i18n.t('player.signLanguageResizeActive'),
      onResizeEnd: () => this.savePreferences(),
      onPointerResizeToggle: (enabled) => {
        this.resizeHandles.forEach((handle) => {
          handle.style.display = enabled ? 'block' : 'none';
        });
        // Pair the resize-mode visual state with a translatable
        // badge and a live-region announcement. Fired for all
        // entry/exit paths (menu toggle, R key, Escape, Home).
        if (enabled) {
          this._showModeBadge(this.player.i18n.t('player.signResizeModeHint'));
          this.player.keyboardManager?.announce(
            this.player.i18n.t('player.signLanguageResizeActive')
          );
        } else {
          this._hideModeBadge();
          this.player.keyboardManager?.announce(
            this.player.i18n.t('player.signResizeModeDisabled')
          );
          this.savePreferences();
        }
      },
      onDragStart: (e) => {
        const target = e.target as HTMLElement;
        if (
          target.closest(`.${classPrefix}-sign-language-close`) ||
          target.closest(`.${classPrefix}-sign-language-settings`) ||
          target.closest(`.${classPrefix}-sign-language-select`) ||
          target.closest(`.${classPrefix}-sign-language-label`) ||
          target.closest(`.${classPrefix}-sign-language-settings-menu`)
        ) {
          return false;
        }
        return true;
      }
    });

    this._setupCustomKeyHandler();

    this.interactionHandlers = {
      draggable: this.draggable,
      customKeyHandler: this.customKeyHandler
    };
  }

  /**
   * Setup custom keyboard handler
   */
  _setupCustomKeyHandler() {
    this.customKeyHandler = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();

      if (this.settingsMenuVisible) return;

      if (key === 'home') {
        e.preventDefault();
        e.stopPropagation();
        if (this.draggable) {
          if (this.draggable.pointerResizeMode) {
            this.draggable.disablePointerResizeMode();
          }
          this.draggable.manuallyPositioned = false;
          this.constrainPosition();
        }
        return;
      }

      if (key === 'r') {
        e.preventDefault();
        e.stopPropagation();
        if (this.toggleResizeMode()) {
          this.wrapper?.focus({ preventScroll: true });
        }
        return;
      }

      if (key === 'escape') {
        e.preventDefault();
        e.stopPropagation();
        if (this.draggable?.pointerResizeMode) {
          // disablePointerResizeMode() fires onPointerResizeToggle,
          // which hides the badge and announces the change.
          this.draggable.disablePointerResizeMode();
          return;
        }
        if (this.draggable?.keyboardDragMode) {
          // disableKeyboardDragMode on the draggable has no
          // callback, so mirror the cleanup that
          // toggleKeyboardDragMode() does when it turns the
          // mode off.
          this.draggable.disableKeyboardDragMode();
          this._hideModeBadge();
          this._updateDragOptionState();
          this.player.keyboardManager?.announce(this.player.i18n.t('player.signDragModeDisabled'));
          return;
        }
        this.disable();
        const signLanguageButton = this.player.controlBar?.controls?.signLanguage;
        if (signLanguageButton) {
          setTimeout(() => {
            signLanguageButton.focus({ preventScroll: true });
          }, 0);
        }
      }
    };

    this.wrapper?.addEventListener('keydown', this.customKeyHandler);
  }

  /**
   * Setup event handlers
   */
  _setupEventHandlers(hasMultipleSources: boolean) {
    this.handlers = {
      play: () => {
        this.video?.play().catch((e: unknown) => {
          if (typeof console !== 'undefined' && console.debug) {
            console.debug('[VidPly] sign-language play() rejected:', e);
          }
        });
      },
      pause: () => {
        if (this.video) this.video.pause();
      },
      timeupdate: () => {
        if (this.video && Math.abs(this.video.currentTime - this.player.state.currentTime) > 0.5) {
          this.video.currentTime = this.player.state.currentTime;
        }
      },
      ratechange: () => {
        if (this.video) this.video.playbackRate = this.player.state.playbackSpeed;
      },
      fullscreenchange: (isFullscreen) => {
        if (!this.wrapper || this.wrapper.style.display === 'none') {
          return;
        }

        if (window.innerWidth < 768) {
          this._setupInteraction();
        }

        this.player.setManagedTimeout(() => {
          requestAnimationFrame(() => {
            if (isFullscreen !== this.player.state.fullscreen) {
              return;
            }
            if (!isFullscreen) {
              this._applyInitialSize();
            }
            this.constrainPosition();
          });
        }, 500);
      }
    };

    this.player.on('play', this.handlers.play);
    this.player.on('pause', this.handlers.pause);
    this.player.on('timeupdate', this.handlers.timeupdate);
    this.player.on('ratechange', this.handlers.ratechange);
    this.player.on('fullscreenchange', this.handlers.fullscreenchange);

    if (hasMultipleSources) {
      this.handlers.captionChange = () => {
        if (this.player.captionManager?.currentTrack && this.selector) {
          const captionLang = this.player.captionManager.currentTrack.language
            ?.toLowerCase()
            .split('-')[0];
          if (captionLang && this.sources[captionLang] && this.currentLanguage !== captionLang) {
            this.switchLanguage(captionLang);
            this.selector.value = captionLang;
          }
        }
      };
      this.player.on('captionsenabled', this.handlers.captionChange);
    }
  }

  /**
   * Constrain position within video wrapper
   */
  constrainPosition() {
    if (!this.wrapper || !this.player.videoWrapper) return;

    if (this.draggable?.manuallyPositioned) return;

    if (!this.wrapper.style.width) {
      this.wrapper.style.width = '280px';
    }

    const videoWrapperRect = this.player.videoWrapper.getBoundingClientRect();
    const containerRect = this.player.container.getBoundingClientRect();
    const wrapperRect = this.wrapper.getBoundingClientRect();

    const videoWrapperLeft = videoWrapperRect.left - containerRect.left;
    const videoWrapperTop = videoWrapperRect.top - containerRect.top;
    const videoWrapperWidth = videoWrapperRect.width;
    const videoWrapperHeight = videoWrapperRect.height;

    const wrapperWidth = wrapperRect.width || 280;
    const wrapperHeight = wrapperRect.height || (280 * 9) / 16;

    let left, top;
    const margin = 16;
    const controlsHeight = 95;

    const position = this.desiredPosition || 'bottom-right';

    switch (position) {
      case 'bottom-right':
        left = videoWrapperLeft + videoWrapperWidth - wrapperWidth - margin;
        top = videoWrapperTop + videoWrapperHeight - wrapperHeight - controlsHeight;
        break;
      case 'bottom-left':
        left = videoWrapperLeft + margin;
        top = videoWrapperTop + videoWrapperHeight - wrapperHeight - controlsHeight;
        break;
      case 'top-right':
        left = videoWrapperLeft + videoWrapperWidth - wrapperWidth - margin;
        top = videoWrapperTop + margin;
        break;
      case 'top-left':
        left = videoWrapperLeft + margin;
        top = videoWrapperTop + margin;
        break;
      default:
        left = videoWrapperLeft + videoWrapperWidth - wrapperWidth - margin;
        top = videoWrapperTop + videoWrapperHeight - wrapperHeight - controlsHeight;
    }

    left = Math.max(
      videoWrapperLeft,
      Math.min(left, videoWrapperLeft + videoWrapperWidth - wrapperWidth)
    );
    top = Math.max(
      videoWrapperTop,
      Math.min(top, videoWrapperTop + videoWrapperHeight - wrapperHeight - controlsHeight)
    );

    this.wrapper.style.left = `${left}px`;
    this.wrapper.style.top = `${top}px`;
    this.wrapper.style.right = 'auto';
    this.wrapper.style.bottom = 'auto';
  }

  /**
   * Show the settings menu. Delegates to the shared {@link DraggablePanel},
   * which owns the DOM, outside-click dismissal, keyboard navigation and
   * positioning. Kept as a named method so external callers (other
   * managers, tests) that referenced the legacy API keep working.
   */
  showSettingsMenu() {
    this._panel?.show();
  }

  /** @see {@link showSettingsMenu} */
  hideSettingsMenu({ focusButton = true } = {}) {
    this._panel?.hide({ focusButton });
  }

  // Badge management moved into {@link DraggablePanel}; these
  // delegates keep the legacy names so internal call sites and
  // subclassers (if any) continue to work. Announcements for
  // assistive tech still go through the shared KeyboardManager
  // live region so AT doesn't read both the badge text and the
  // live-region copy.
  _showModeBadge(text: string) {
    this._panel?.showBadge(text);
  }

  _hideModeBadge() {
    this._panel?.hideBadge();
  }

  /**
   * Toggle keyboard drag mode
   */
  toggleKeyboardDragMode() {
    if (!this.draggable) return;

    const wasEnabled = this.draggable.keyboardDragMode;
    this.draggable.toggleKeyboardDragMode();
    const isEnabled = this.draggable.keyboardDragMode;

    if (!wasEnabled && isEnabled) {
      this._enableMoveMode();
      this._showModeBadge(this.player.i18n.t('player.signDragModeHint'));
      this.player.keyboardManager?.announce(this.player.i18n.t('player.signLanguageDragActive'));
    } else if (wasEnabled && !isEnabled) {
      this._hideModeBadge();
      this.player.keyboardManager?.announce(this.player.i18n.t('player.signDragModeDisabled'));
    }

    this._updateDragOptionState();
  }

  /**
   * Enable move mode visual feedback
   */
  _enableMoveMode() {
    this.wrapper?.classList.add(`${this.player.options.classPrefix}-sign-move-mode`);
    this._updateResizeOptionState();
    setTimeout(() => {
      this.wrapper?.classList.remove(`${this.player.options.classPrefix}-sign-move-mode`);
    }, 2000);
  }

  /**
   * Toggle resize mode
   */
  toggleResizeMode({ focus = true } = {}) {
    if (!this.draggable) return false;

    if (this.draggable.pointerResizeMode) {
      this.draggable.disablePointerResizeMode({ focus });
      this._updateResizeOptionState();
      return false;
    }

    this.draggable.enablePointerResizeMode({ focus });
    this._updateResizeOptionState();
    return true;
  }

  // Thin delegates to the panel's refreshState. Kept as named methods
  // so the existing internal call sites (e.g. `toggleKeyboardDragMode`)
  // read naturally without a double-dot chain to the panel.
  _updateDragOptionState() {
    this._panel?.refreshDragState();
  }

  _updateResizeOptionState() {
    this._panel?.refreshResizeState();
  }

  /**
   * Save preferences
   */
  savePreferences() {
    if (!this.wrapper || this.player.state.fullscreen) return;

    this.player.storage.saveSignLanguagePreferences({
      size: { width: this.wrapper.style.width }
    });
  }

  /**
   * Update sources (called when playlist changes)
   */
  updateSources(
    signLanguageSrc?: string | null,
    signLanguageSources?: Record<string, string> | null
  ) {
    this.src = signLanguageSrc || null;
    this.sources = signLanguageSources || {};
    // Reset state for new playlist item (cleanup is called separately before this)
    this.currentLanguage = null;
  }

  /**
   * Cleanup
   */
  cleanup() {
    if (this.inMainView && this.player.element) {
      const el = this.player.element;
      if (
        this._mainViewUsingSourceSwap &&
        this.mainViewOriginalSources &&
        this.mainViewOriginalSources.length > 0
      ) {
        (Array.from(el.querySelectorAll('source')) as HTMLSourceElement[]).forEach(
          (source: HTMLSourceElement) => source.remove()
        );
        const trackNode = el.querySelector('track');
        this.mainViewOriginalSources.forEach((source: HTMLSourceElement) => {
          if (trackNode) {
            el.insertBefore(source, trackNode);
          } else {
            el.appendChild(source);
          }
        });
        this._mainViewUsingSourceSwap = false;
      } else if (this.mainViewOriginalSrc) {
        el.src = this.mainViewOriginalSrc;
      }
      this._applyMainViewMutedState(this._mainViewMutedBefore);
      if (typeof this.player.invalidateTrackCache === 'function') {
        this.player.invalidateTrackCache();
      }
      el.load();
      this.mainViewOriginalSrc = null;
      this.mainViewOriginalSources = null;
      this.inMainView = false;
      this.player.state.signLanguageInMainView = false;
      if (this.player.videoWrapper) {
        this.player.videoWrapper.classList.remove('vidply-sign-language-main-view-active');
      }
      this.player.emit('signlanguageinmainviewdisabled');
    }
    if (this.settingsMenuVisible) {
      this.hideSettingsMenu({ focusButton: false });
    }

    // The panel owns its outside-click listener (bound to the
    // player's lifecycleSignal) and will drop that listener
    // automatically during player teardown. We still destroy the
    // panel here so its DOM is removed synchronously when the
    // wrapper goes away.
    if (this._panel) {
      this._panel.destroy();
      this._panel = null;
    }

    // Remove settings handlers
    if (this.settingsHandlers && this.settingsButton) {
      this.settingsButton.removeEventListener('click', this.settingsHandlers.click);
      this.settingsButton.removeEventListener('keydown', this.settingsHandlers.keydown);
    }
    this.settingsHandlers = null;

    // Remove event handlers
    if (this.handlers) {
      this.player.off('play', this.handlers.play);
      this.player.off('pause', this.handlers.pause);
      this.player.off('timeupdate', this.handlers.timeupdate);
      this.player.off('ratechange', this.handlers.ratechange);
      this.player.off('fullscreenchange', this.handlers.fullscreenchange);
      if (this.handlers.captionChange) {
        this.player.off('captionsenabled', this.handlers.captionChange);
      }
      this.handlers = null;
    }

    // Remove custom key handler
    if (this.wrapper && this.customKeyHandler) {
      this.wrapper.removeEventListener('keydown', this.customKeyHandler);
    }

    // Destroy draggable
    if (this.draggable) {
      if (this.draggable.pointerResizeMode) {
        this.draggable.disablePointerResizeMode();
      }
      this.draggable.destroy();
      this.draggable = null;
    }

    this.interactionHandlers = null;

    // Remove the mode badge before tearing down the wrapper, so the
    // reference doesn't outlive the DOM tree it belongs to.
    this._hideModeBadge();

    // Remove video and wrapper
    if (this.wrapper?.parentNode) {
      if (this.video) {
        this.video.pause();
        this.video.src = '';
      }
      this.wrapper.parentNode.removeChild(this.wrapper);
    }

    this.wrapper = null;
    this.video = null;
    this.settingsButton = null;
  }

  /**
   * Destroy
   */
  destroy() {
    this.cleanup();
    this.enabled = false;
  }
}
