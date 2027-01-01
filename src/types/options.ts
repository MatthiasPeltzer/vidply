import type { Player } from '../core/Player.js';

export interface SignLanguageMediaSource {
  src: string;
  type?: string;
}

export interface KeyboardShortcuts {
  'play-pause'?: string[];
  'volume-up'?: string[];
  'volume-down'?: string[];
  'seek-forward'?: string[];
  'seek-backward'?: string[];
  mute?: string[];
  fullscreen?: string[];
  captions?: string[];
  'caption-style-menu'?: string[];
  'speed-up'?: string[];
  'speed-down'?: string[];
  'speed-menu'?: string[];
  'quality-menu'?: string[];
  'chapters-menu'?: string[];
  'transcript-toggle'?: string[];
  help?: string[];
}

export interface PlayerOptions {
  // Display
  width: number | string | null;
  height: number | string | null;
  poster: string | null;
  responsive: boolean;
  /** Video players fill the height of their parent, which needs a height of its own. */
  fillContainer: boolean;
  /** Render `.vidply-track-info` for standalone players; playlists use their own header. */
  showTrackInfo: boolean;
  mediaType?: 'video' | 'audio';
  /**
   * Internal: the player is created for a YouTube/Vimeo/SoundCloud track
   * (playlist recreation), so VidPly controls start hidden instead of showing
   * until the embed renderer is ready.
   */
  externalEmbed?: boolean;
  /**
   * Internal: embed provider for {@link externalEmbed} playlist recreation
   * (used before `currentSource` is set).
   */
  externalEmbedRenderer?: 'youtube' | 'vimeo' | 'soundcloud';
  /**
   * Who renders transport UI for YouTube/Vimeo embeds. Default `vidply` uses
   * chromeless iframes and the VidPly control bar. `provider` keeps native
   * embed controls (legacy behaviour).
   */
  embedChrome?: 'vidply' | 'provider';
  /**
   * SoundCloud widget chrome cannot be fully hidden; defaults to `provider`
   * unless explicitly set to `vidply` (VidPly bar below reduced widget).
   */
  embedChromeSoundcloud?: 'vidply' | 'provider';

  // Media metadata (used for the Media Session API: OS / lock-screen
  // controls and now-playing info). For playlists, the per-track
  // title/artist/poster take precedence over these.
  title?: string | null;
  artist?: string | null;
  album?: string | null;
  /** Short plain-text summary shown in the track-info header. */
  description?: string | null;
  /** RTE HTML for the collapsible long description in the track-info header. */
  longDescription?: string | null;
  /** Preformatted, already localised publish date for the track-info header. */
  date?: string | null;
  episodeNumber?: string | null;

  // Integrate with the OS media controls via the Media Session API
  // (lock-screen / notification controls, headset buttons, now-playing
  // metadata and artwork). Set to false to opt out.
  mediaSession: boolean;

  // Playback
  autoplay: boolean;
  loop: boolean;
  muted: boolean;
  volume: number;
  playbackSpeed: number;
  preload: 'none' | 'metadata' | 'auto';
  initialDuration: number;
  deferLoad: boolean;
  requirePlaybackForAccessibilityToggles: boolean;
  startTime: number;
  playsInline: boolean;

  // Controls
  controls: boolean;
  hideControlsDelay: number;
  playPauseButton: boolean;
  /**
   * Centered play button on top of the media.
   *
   *   'auto'  — (default) video only, matching the historic behaviour.
   *   true    — also render it for audio players, on top of the track
   *             artwork. Useful for podcast/episode presentations.
   *   false   — never render it.
   *
   * On audio the overlay is a real `<button>` (the audio element itself is
   * not a click target), so it is keyboard operable and labelled via i18n.
   */
  playButtonOverlay: boolean | 'auto';
  progressBar: boolean;
  currentTime: boolean;
  duration: boolean;
  volumeControl: boolean;
  /**
   * `false` removes the mute button on touch devices and right-click mute on
   * the desktop volume button. The `mute` shortcut keeps working.
   */
  muteButton: boolean;
  chaptersButton: boolean;
  qualityButton: boolean;
  captionStyleButton: boolean;
  speedButton: boolean;
  hideSpeedForHls: boolean;
  hideSpeedForHlsVideo: boolean;
  hideSpeedForDash: boolean;
  hideSpeedForDashVideo: boolean;
  captionsButton: boolean;
  transcriptButton: boolean;
  fullscreenButton: boolean;
  pipButton: boolean;
  floating: boolean;
  floatingPosition: 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';
  floatingMinViewportWidth: number;
  downloadButton: boolean;
  /** Link to YouTube/Vimeo/SoundCloud watch page (new tab) when the source is an embed. */
  embedProviderLinkButton: boolean;
  downloadUrl: string | null;
  downloadFormat: string | null;
  downloadFileSize: number | null;
  downloadFetchSize: boolean;
  playlistToggleButton?: boolean;
  helpButton: boolean;

  // Seeking
  seekInterval: number;
  seekIntervalLarge: number;

  /**
   * Live stream mode. `'auto'` detects live HLS/DASH/HTML5 sources;
   * `true` / `false` force live or on-demand behaviour.
   */
  liveStream: boolean | 'auto';
  /** Seconds behind the live edge before skip-forward / go-live controls appear. */
  liveBehindThreshold: number;
  /** Show a "Go live" button when the user is behind the live edge. */
  goLiveButton: boolean;

  // Captions
  captions: boolean;
  captionsDefault: boolean;
  captionsFontSize: string;
  captionsFontFamily: string;
  captionsColor: string;
  captionsBackgroundColor: string;
  captionsOpacity: number;

  // Audio Description
  /** `false` turns the feature off, even when a described source or track exists. */
  audioDescription: boolean;
  audioDescriptionSrc: string | null;
  audioDescriptionButton: boolean;
  audioDescriptionMode: 'auto' | 'swap' | 'vtt_speech';
  audioDescriptionSpeech: boolean;
  audioDescriptionExtended: boolean;

  // Sign Language
  /** `false` turns the feature off, even when a sign language source exists. */
  signLanguage: boolean;
  signLanguageSrc: string | null;
  signLanguageButton: boolean;
  signLanguagePosition: 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';
  signLanguageDisplayMode: 'pip' | 'main' | 'both';
  signLanguageSources?: Record<string, string>;
  /** Progressive sign video variants (e.g. MP4 + WebM) for native `<source>` fallback. */
  signLanguageMediaSources?: SignLanguageMediaSource[];
  /** Format fallbacks per locale when using `signLanguageSources`. */
  signLanguageMediaSourcesByLang?: Record<string, SignLanguageMediaSource[]>;

  // Transcripts
  transcript: boolean;
  /** @deprecated Has no effect; there is only one position. */
  transcriptPosition?: string;
  /** @deprecated Has no effect; the transcript cannot be moved to another element. */
  transcriptContainer?: HTMLElement | string | null;

  // Keyboard
  keyboard: boolean;
  keyboardShortcuts: KeyboardShortcuts;

  // Accessibility
  /**
   * Custom labels by translation key: `player.play`, or short `play` for keys in
   * the `player` group. Placeholders such as `{percent}` are filled in.
   */
  ariaLabels: Record<string, string>;
  screenReaderAnnouncements: boolean;
  /** Start with the `high-contrast` theme, whatever `theme` is set to. */
  highContrast: boolean;
  /** @deprecated Has no effect; the focus indicator is always visible (WCAG 2.4.7). */
  focusHighlight?: boolean;
  metadataAlerts: Record<string, unknown>;
  metadataHashtags: Record<string, unknown>;

  // Languages
  /** UI language. Empty: language of the page (`<html lang>`), otherwise English. */
  language: string;
  languages: string[];
  languageFiles?: Record<string, string>;
  languageFile?: string;
  languageFileUrl?: string;

  // Resume Playback
  resumePlayback: boolean;
  resumeThreshold: number;
  resumePrompt: boolean;

  // Thumbnail Preview
  thumbnailPreview: boolean;
  thumbnailCacheSize: number;
  thumbnailPregenerate: boolean;
  thumbnailInterval: number;
  thumbnailWidth: number;
  thumbnailHeight: number;
  thumbnailQuality: number;

  // Lazy Loading
  lazyInit: boolean;
  lazyMargin: string;

  // Theming
  theme: 'dark' | 'light' | 'minimal' | 'high-contrast';
  themeVariables: Record<string, string>;

  // Streaming script URLs (trusted JavaScript only; custom URLs require SRI)
  hlsScriptUrl?: string;
  hlsScriptIntegrity?: string;
  dashScriptUrl?: string;
  dashScriptIntegrity?: string;

  /**
   * Controls how metadata-cue directives (FOCUS:..., #hashtag) drive DOM
   * side effects (focus() and metadata alerts). Opt-in — DOM mutation is
   * disabled by default to keep cue-driven side effects from being a
   * vector for caption-source authors.
   *
   *   false       — (default) emit `metadata:focus` / `metadata:hashtags`
   *                 events, but never call .focus() or open alerts. Safe.
   *   'container' — perform DOM side effects, but resolve selectors only
   *                 against descendants of the player container.
   *   true | 'global' — legacy behavior: resolve selectors against the
   *                 entire document. Useful for cross-page deep linking,
   *                 but accepts content authors as trusted.
   */
  metadataDirectives?: boolean | 'container' | 'global';

  // Advanced
  debug: boolean;
  /** On-screen log (also enabled with `?vidplyDebug=1` on the page URL). */
  debugOverlay: boolean;
  classPrefix: string;
  iconType: string;
  pauseOthersOnPlay: boolean;

  // Callbacks
  onReady: ((this: Player) => void) | null;
  onPlay: ((this: Player) => void) | null;
  onPause: ((this: Player) => void) | null;
  onEnded: ((this: Player) => void) | null;
  onTimeUpdate: ((this: Player, time: number) => void) | null;
  onVolumeChange: ((this: Player, volume: number) => void) | null;
  onError: ((this: Player, error: unknown) => void) | null;
}
