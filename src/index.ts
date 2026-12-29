/**
 * VidPly - Universal Video Player
 * Main Entry Point
 */

import { Player } from './core/Player.js';
import { observeForLazyInit } from './core/LazyInit.js';
import { PlaylistManager } from './features/PlaylistManager.js';
import { isForbiddenKey } from './utils/Sanitize.js';
import { sanitizeInlineOptions } from './utils/InlineOptions.js';
import type { PlayerOptions, SignLanguageMediaSource } from './types/options.js';

// Re-export so existing consumers of `import { LazyHandle } from 'vidply'`
// keep working; the canonical definition now lives in core/LazyInit.
export type { LazyHandle } from './core/LazyInit.js';

/**
 * Filter `__proto__` / `constructor` / `prototype` keys from an attacker-
 * influenced JSON object before merging it into the player options. This
 * avoids prototype-pollution turning a malformed `data-vidply-options`
 * attribute into a global gadget.
 */
function sanitizeOptionsObject(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return {};
  }
  const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (isForbiddenKey(key)) continue;
    out[key] = value;
  }
  return out;
}

/**
 * Parse a `data-vidply-options` JSON string. Robust against malformed input
 * — a single broken attribute on one element no longer aborts the auto-init
 * loop for every other player on the page.
 */
function parseInlineOptions(element: HTMLElement): Partial<PlayerOptions> {
  const raw = element.dataset.vidplyOptions;
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    return sanitizeInlineOptions(parsed);
  } catch (err) {
    console.warn('[VidPly] Ignored malformed data-vidply-options:', err);
    return {};
  }
}

function initializePlayers(): void {
  const elements = document.querySelectorAll<HTMLElement>('[data-vidply]');

  elements.forEach((element) => {
    const options = parseInlineOptions(element);
    const dataOptions = parseDataAttributes(element.dataset);
    const mergedOptions: Partial<PlayerOptions> = { ...dataOptions, ...options };

    const lazyInit = element.dataset.vidplyLazy !== 'false' && mergedOptions.lazyInit !== false;
    const lazyMargin =
      element.dataset.vidplyLazyMargin || (mergedOptions.lazyMargin as string) || '500px';

    if (lazyInit && 'IntersectionObserver' in window) {
      observeForLazyInit<Partial<PlayerOptions>>(
        element,
        mergedOptions,
        lazyMargin,
        (target, opts) => {
          new Player(target, opts);
        }
      );
    } else {
      new Player(element, mergedOptions);
    }
  });
}

function parseDataAttributes(dataset: DOMStringMap): Partial<PlayerOptions> {
  const options: Record<string, unknown> = Object.create(null) as Record<string, unknown>;

  const attributeMap: Record<string, keyof PlayerOptions> = {
    signLanguageSrc: 'signLanguageSrc',
    signLanguageButton: 'signLanguageButton',
    signLanguagePosition: 'signLanguagePosition',
    signLanguageDisplayMode: 'signLanguageDisplayMode',
    audioDescriptionSrc: 'audioDescriptionSrc',
    audioDescriptionButton: 'audioDescriptionButton',
    audioDescriptionMode: 'audioDescriptionMode',
    audioDescriptionSpeech: 'audioDescriptionSpeech',
    audioDescriptionExtended: 'audioDescriptionExtended',
    autoplay: 'autoplay',
    loop: 'loop',
    muted: 'muted',
    controls: 'controls',
    poster: 'poster',
    width: 'width',
    height: 'height',
    language: 'language',
    captions: 'captions',
    captionsDefault: 'captionsDefault',
    transcript: 'transcript',
    transcriptButton: 'transcriptButton',
    keyboard: 'keyboard',
    responsive: 'responsive',
    pipButton: 'pipButton',
    fullscreenButton: 'fullscreenButton',
    floating: 'floating',
    floatingPosition: 'floatingPosition',
    floatingMinViewportWidth: 'floatingMinViewportWidth',
    lazyInit: 'lazyInit',
    lazyMargin: 'lazyMargin',
    theme: 'theme',
    embedChrome: 'embedChrome',
    embedChromeSoundcloud: 'embedChromeSoundcloud'
  };

  for (const [dataKey, optionKey] of Object.entries(attributeMap)) {
    if (isForbiddenKey(optionKey)) continue;
    const value = dataset[dataKey];
    if (value === undefined) continue;
    if (value === 'true') {
      options[optionKey] = true;
    } else if (value === 'false') {
      options[optionKey] = false;
    } else if (value !== '' && !Number.isNaN(Number(value))) {
      options[optionKey] = Number(value);
    } else {
      options[optionKey] = value;
    }
  }

  const signLanguageSources: Record<string, string> = Object.create(null) as Record<string, string>;
  for (const key of Object.keys(dataset)) {
    if (key.startsWith('signLanguageSrc') && key !== 'signLanguageSrc') {
      const langMatch = key.match(/^signLanguageSrc([A-Z][a-z]*)$/);
      if (langMatch && langMatch[1]) {
        const langCode = langMatch[1].toLowerCase();
        const value = dataset[key];
        if (value !== undefined) {
          signLanguageSources[langCode] = value;
        }
      }
    }
  }

  if (Object.keys(signLanguageSources).length > 0) {
    options.signLanguageSources = signLanguageSources;
    if (dataset.signLanguageSrc && !options.signLanguageSrc) {
      options.signLanguageSrc = dataset.signLanguageSrc;
    }
  }

  const signLanguageMediaSourcesByLang = Object.create(null) as Record<
    string,
    SignLanguageMediaSource[]
  >;
  for (const key of Object.keys(dataset)) {
    const webmMatch = key.match(/^signLanguageSrc([A-Z][a-z]*)Webm$/);
    if (!webmMatch || !webmMatch[1]) {
      continue;
    }
    const langCode = webmMatch[1].toLowerCase();
    const webmSrc = dataset[key];
    const mp4Src = signLanguageSources[langCode];
    if (webmSrc && mp4Src) {
      signLanguageMediaSourcesByLang[langCode] = [
        { src: mp4Src, type: 'video/mp4' },
        { src: webmSrc, type: 'video/webm' }
      ];
    }
  }
  if (Object.keys(signLanguageMediaSourcesByLang).length > 0) {
    options.signLanguageMediaSourcesByLang = signLanguageMediaSourcesByLang;
  }

  if (!options.signLanguageMediaSources && dataset.signLanguageSrc && dataset.signLanguageSrcWebm) {
    options.signLanguageMediaSources = [
      { src: dataset.signLanguageSrc, type: 'video/mp4' },
      { src: dataset.signLanguageSrcWebm, type: 'video/webm' }
    ];
  }

  if (dataset.vidplyLanguageFiles) {
    try {
      const parsed: unknown = JSON.parse(dataset.vidplyLanguageFiles);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        options.languageFiles = sanitizeOptionsObject(parsed) as Record<string, string>;
      }
    } catch (e) {
      console.warn('Invalid JSON in data-vidply-language-files:', e);
    }
  }

  if (dataset.vidplyLanguageFile) {
    try {
      const parsed: unknown = JSON.parse(dataset.vidplyLanguageFile);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        options.languageFiles = sanitizeOptionsObject(parsed) as Record<string, string>;
      }
    } catch {
      if (dataset.vidplyLanguageFileCode && dataset.vidplyLanguageFileUrl) {
        options.languageFile = dataset.vidplyLanguageFileCode;
        options.languageFileUrl = dataset.vidplyLanguageFileUrl;
      }
    }
  } else if (dataset.vidplyLanguageFileCode && dataset.vidplyLanguageFileUrl) {
    options.languageFile = dataset.vidplyLanguageFileCode;
    options.languageFileUrl = dataset.vidplyLanguageFileUrl;
  }

  return options as Partial<PlayerOptions>;
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializePlayers);
} else {
  initializePlayers();
}

export { Player, PlaylistManager };
export type { PlayerOptions, SignLanguageMediaSource } from './types/options.js';
export type { PlayerEventMap, PlaylistTrack, FloatingChangeDetail } from './types/events.js';
export type { PlayerState } from './types/state.js';
export type { Renderer, QualityLevel } from './types/renderer.js';
export default Player;
