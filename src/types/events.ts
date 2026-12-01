/**
 * Public payload for the `playlisttrackchange` event. Mirrors what
 * `PlaylistManager` actually emits at runtime so consumers can rely on
 * the index/total/item triple.
 */
export interface PlaylistTrack {
  src?: string;
  title?: string;
  artist?: string;
  poster?: string;
  duration?: number;
  /**
   * Publish date of the track, as a **preformatted, already localised
   * string** (e.g. "18. Mai 2021"). The player renders it verbatim — the
   * host application knows the content language, the library does not.
   */
  date?: string;
  /** Host-supplied RTE HTML for the collapsible long description. */
  longDescription?: string;
  episodeNumber?: string;
  type?: string;
  /**
   * File the download button offers while this track is selected. Set it on
   * every downloadable track — as soon as one track carries it, the button
   * follows the playlist instead of the player's `downloadUrl` option.
   */
  downloadUrl?: string;
  /** Format shown in the download label, e.g. "MP3". Inferred from `type` or the URL when omitted. */
  downloadFormat?: string;
  /** Size of `downloadUrl` in bytes. Skips the HEAD request the button would otherwise send. */
  downloadFileSize?: number;
  captions?: Array<{ src: string; lang: string; label?: string; default?: boolean }>;
  audioDescription?: string;
  signLanguage?: string;
  signLanguageSources?: Record<string, string>;
  signLanguageMediaSources?: import('./options.js').SignLanguageMediaSource[];
  [key: string]: unknown;
}

/**
 * Reason the player entered/left the floating ("own PiP") mode.
 *  - 'pinned' — explicitly toggled by the user via the PiP button.
 *  - 'auto'   — auto-floated because the player scrolled out of view.
 *  - null     — floating was disabled / player returned to its slot.
 */
export type FloatingChangeDetail = 'pinned' | 'auto' | null;

export interface PlayerEventMap {
  // Note: an open `[key: string]: any` index signature was deliberately
  // omitted so typos in event names now fail typecheck instead of being
  // silently treated as `any`.

  // Playback
  ready: void;
  play: void;
  playing: void;
  pause: void;
  ended: void;
  waiting: void;
  canplay: void;
  seeking: void;
  seeked: void;
  timeupdate: number;
  durationchange: number;
  livechange: boolean;
  liveedgechange: { behindLive: boolean; liveEdge: number | null };
  ratechange: number;
  loadedmetadata: void;
  progress: TimeRanges | number;
  volumechange: number | void;
  playbackspeedchange: number;

  // Source
  sourcechange: Record<string, unknown>;
  qualitychange: { quality: string; index: number };

  // Fullscreen & PiP
  fullscreenchange: boolean;
  enterfullscreen: void;
  exitfullscreen: void;
  pipchange: boolean;
  /** Floating ("own PiP") player toggled. */
  floatingchange: FloatingChangeDetail;

  // Captions
  captionsenabled: TextTrack;
  captionsdisabled: void;
  captionchange: VTTCue;
  captionschange: void;
  textcuesupdate: void;

  // Theme
  themechange: { theme: string; previousTheme?: string };

  // Resume
  resumepromptshow: { savedTime: number };
  resumeprompthide: void;

  // Settings
  settingsopen: void;
  settingsclose: void;

  // Keyboard shortcuts help
  keyboardhelpopen: void;
  keyboardhelpclose: void;

  // Audio description
  audiodescriptionenabled: void;
  audiodescriptiondisabled: void;
  audiodescriptioncuestart: { time: number; endTime: number; text: string; cue: TextTrackCue };
  audiodescriptioncueend: { time: number; endTime: number; text: string; cue: TextTrackCue };

  // Sign language
  signlanguageenabled: void;
  signlanguagedisabled: void;
  signlanguageinmainviewenabled: void;
  signlanguageinmainviewdisabled: void;
  signlanguagelanguagechanged: string;

  // Playlist
  playlisttrackchange: {
    index: number;
    item: PlaylistTrack;
    total: number;
    previousIndex?: number;
  };
  playlisttrackselect: { index: number; item: PlaylistTrack };

  // Metadata (chapter cues)
  metadata: { type: string; data: unknown };
  'metadata:pause': { time: number; text: string };
  'metadata:focus': { selector: string; options?: Record<string, unknown> };
  'metadata:hashtags': { hashtags: string[]; time?: number };

  // Error
  error: { code: number; message: string; details?: unknown } | unknown;

  // HLS-specific
  hlsmanifestparsed: unknown;
  hlslevelswitched: unknown;
  hlssubtitletracksupdated: unknown;
  hlssubtitletrackswitch: unknown;

  // DASH-specific
  dashmanifestloaded: unknown;
  dashqualitychanged: unknown;
  dashsubtitletracksupdated: { tracks: unknown[] };
  dashstreaminitialized: void;
  dashmanifestparsed: { qualities: unknown[] };
}
