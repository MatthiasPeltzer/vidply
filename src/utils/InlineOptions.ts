import type { PlayerOptions } from '../types/options.js';
import { isForbiddenKey } from './Sanitize.js';

const INLINE_OPTION_KEYS: ReadonlySet<keyof PlayerOptions> = new Set<keyof PlayerOptions>([
  'width',
  'height',
  'poster',
  'responsive',
  'fillContainer',
  'showTrackInfo',
  'mediaType',
  'embedChrome',
  'embedChromeSoundcloud',
  'title',
  'artist',
  'album',
  'description',
  'longDescription',
  'date',
  'episodeNumber',
  'mediaSession',
  'autoplay',
  'loop',
  'muted',
  'volume',
  'playbackSpeed',
  'preload',
  'initialDuration',
  'deferLoad',
  'requirePlaybackForAccessibilityToggles',
  'startTime',
  'playsInline',
  'controls',
  'hideControlsDelay',
  'playPauseButton',
  'playButtonOverlay',
  'progressBar',
  'currentTime',
  'duration',
  'volumeControl',
  'muteButton',
  'chaptersButton',
  'qualityButton',
  'captionStyleButton',
  'speedButton',
  'hideSpeedForHls',
  'hideSpeedForHlsVideo',
  'hideSpeedForDash',
  'hideSpeedForDashVideo',
  'captionsButton',
  'transcriptButton',
  'fullscreenButton',
  'pipButton',
  'floating',
  'floatingPosition',
  'floatingMinViewportWidth',
  'downloadButton',
  'embedProviderLinkButton',
  'downloadUrl',
  'downloadFormat',
  'downloadFileSize',
  'downloadFetchSize',
  'playlistToggleButton',
  'helpButton',
  'seekInterval',
  'seekIntervalLarge',
  'liveStream',
  'liveBehindThreshold',
  'goLiveButton',
  'captions',
  'captionsDefault',
  'captionsFontSize',
  'captionsFontFamily',
  'captionsColor',
  'captionsBackgroundColor',
  'captionsOpacity',
  'audioDescription',
  'audioDescriptionSrc',
  'audioDescriptionButton',
  'audioDescriptionMode',
  'audioDescriptionSpeech',
  'audioDescriptionExtended',
  'signLanguage',
  'signLanguageSrc',
  'signLanguageButton',
  'signLanguagePosition',
  'signLanguageDisplayMode',
  'signLanguageSources',
  'signLanguageMediaSources',
  'signLanguageMediaSourcesByLang',
  'transcript',
  'transcriptPosition',
  'keyboard',
  'keyboardShortcuts',
  'ariaLabels',
  'screenReaderAnnouncements',
  'highContrast',
  'focusHighlight',
  'metadataAlerts',
  'metadataHashtags',
  'language',
  'languages',
  'languageFiles',
  'resumePlayback',
  'resumeThreshold',
  'resumePrompt',
  'thumbnailPreview',
  'thumbnailCacheSize',
  'thumbnailPregenerate',
  'thumbnailInterval',
  'thumbnailWidth',
  'thumbnailHeight',
  'thumbnailQuality',
  'lazyInit',
  'lazyMargin',
  'theme',
  'themeVariables',
  'debug',
  'debugOverlay',
  'pauseOthersOnPlay'
]);

function sanitizeValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item));
  }
  if (!value || typeof value !== 'object') {
    return value;
  }

  const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
    if (isForbiddenKey(key)) continue;
    out[key] = sanitizeValue(nested);
  }
  return out;
}

/**
 * Keep data-attribute JSON on a strict, data-only option surface. Script
 * loader options are intentionally excluded: executable configuration must
 * come from the trusted JavaScript API, not CMS-controlled markup.
 */
export function sanitizeInlineOptions(input: unknown): Partial<PlayerOptions> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return {};
  }

  const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (!INLINE_OPTION_KEYS.has(key as keyof PlayerOptions) || isForbiddenKey(key)) {
      continue;
    }
    out[key] = sanitizeValue(value);
  }
  return out as Partial<PlayerOptions>;
}
