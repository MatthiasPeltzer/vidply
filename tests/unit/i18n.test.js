/**
 * i18n (Internationalization) Unit Tests
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { i18n, Translator } from '../../src/i18n/i18n.js';
import { en } from '../../src/i18n/languages/en.js';
import { de } from '../../src/i18n/languages/de.js';
import { es } from '../../src/i18n/languages/es.js';
import { fr } from '../../src/i18n/languages/fr.js';
import { ja } from '../../src/i18n/languages/ja.js';

const flattenTranslationKeys = (value, prefix = '') =>
  Object.entries(value).flatMap(([key, child]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return child && typeof child === 'object' && !Array.isArray(child)
      ? flattenTranslationKeys(child, path)
      : [path];
  });
const builtInEnglishKeys = flattenTranslationKeys(en).sort();

describe('i18n', () => {
  beforeEach(() => {
    // Reset to English before each test
    i18n.setLanguage('en');
  });

  describe('setLanguage / getLanguage', () => {
    it('should set and get the current language', () => {
      i18n.setLanguage('en');
      expect(i18n.getLanguage()).toBe('en');
    });

    it('should fall back to English for unknown language', () => {
      const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      i18n.setLanguage('unknown');
      expect(i18n.getLanguage()).toBe('en');

      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('Language "unknown" not found')
      );

      consoleSpy.mockRestore();
    });
  });

  describe('t (translate)', () => {
    it('should translate simple keys', () => {
      expect(i18n.t('player.play')).toBe('Play');
      expect(i18n.t('player.pause')).toBe('Pause');
      expect(i18n.t('player.volume')).toBe('Volume');
    });

    it('should translate nested keys', () => {
      expect(i18n.t('captions.off')).toBe('Off');
      expect(i18n.t('captions.fontSize')).toBe('Font Size');
      expect(i18n.t('transcript.title')).toBe('Transcript');
    });

    it('should return the key if translation not found', () => {
      expect(i18n.t('nonexistent.key')).toBe('nonexistent.key');
      expect(i18n.t('player.nonexistent')).toBe('player.nonexistent');
    });

    it('should replace placeholders with values', () => {
      const result = i18n.t('player.rewindSeconds', { seconds: 10 });
      expect(result).toBe('Rewind 10 seconds');
    });

    it('should replace multiple placeholders', () => {
      const result = i18n.t('playlist.trackOf', { current: 3, total: 10 });
      expect(result).toBe('Track 3 of 10');
    });

    it('should handle count-based translations', () => {
      expect(i18n.t('time.hour', { count: 1 })).toBe('1 hour');
      expect(i18n.t('time.hours', { count: 2 })).toBe('2 hours');
      expect(i18n.t('time.minute', { count: 1 })).toBe('1 minute');
      expect(i18n.t('time.minutes', { count: 5 })).toBe('5 minutes');
      expect(i18n.t('time.second', { count: 1 })).toBe('1 second');
      expect(i18n.t('time.seconds', { count: 30 })).toBe('30 seconds');
    });

    it('inserts replacement values literally, not as $-replacement patterns', () => {
      // Values that would be misinterpreted by String.prototype.replace when a
      // string (rather than a function) is used as the replacement argument:
      // $& (whole match), $1 (capture), $$ (literal $), $` (prefix).
      i18n.addTranslation('en', { custom: { dollar: 'Value: {v}' } });
      expect(i18n.t('custom.dollar', { v: '$& $1 $$ $`' })).toBe('Value: $& $1 $$ $`');
    });
  });

  describe('addTranslation', () => {
    it('should add translations for a new language', () => {
      i18n.addTranslation('test', {
        player: {
          play: 'Test Play',
          pause: 'Test Pause'
        }
      });

      i18n.setLanguage('test');
      expect(i18n.t('player.play')).toBe('Test Play');
      expect(i18n.t('player.pause')).toBe('Test Pause');
    });

    it('should merge translations with existing language', () => {
      i18n.addTranslation('en', {
        custom: {
          key: 'Custom Value'
        }
      });

      expect(i18n.t('custom.key')).toBe('Custom Value');
      // Original translations should still work
      expect(i18n.t('player.play')).toBe('Play');
    });
  });

  describe('ensureLanguage', () => {
    it('should return current language for empty input', async () => {
      const result = await i18n.ensureLanguage('');
      expect(result).toBe('en');
    });

    it('should return normalized language if already loaded', async () => {
      const result = await i18n.ensureLanguage('EN');
      expect(result).toBe('en');
    });

    it('should return null for unavailable language', async () => {
      const result = await i18n.ensureLanguage('xyz');
      expect(result).toBeNull();
    });
  });

  describe('translation coverage', () => {
    it('keeps every built-in language aligned with English keys', () => {
      for (const translation of [de, es, fr, ja]) {
        expect(flattenTranslationKeys(translation).sort()).toEqual(builtInEnglishKeys);
      }
    });

    it('should have all player controls translated', () => {
      const playerKeys = [
        'player.play',
        'player.pause',
        'player.stop',
        'player.volume',
        'player.mute',
        'player.unmute',
        'player.fullscreen',
        'player.exitFullscreen',
        'player.captions',
        'player.settings',
        'player.speed',
        'player.loading',
        'player.error'
      ];

      playerKeys.forEach((key) => {
        const translation = i18n.t(key);
        expect(translation).not.toBe(key, `Missing translation for: ${key}`);
      });
    });

    it('should have all caption settings translated', () => {
      const captionKeys = [
        'captions.off',
        'captions.select',
        'captions.fontSize',
        'captions.fontFamily',
        'captions.color',
        'captions.backgroundColor',
        'captions.opacity'
      ];

      captionKeys.forEach((key) => {
        const translation = i18n.t(key);
        expect(translation).not.toBe(key, `Missing translation for: ${key}`);
      });
    });

    it('should have all accessibility features translated', () => {
      const a11yKeys = [
        'audioDescription.enable',
        'audioDescription.disable',
        'signLanguage.show',
        'signLanguage.hide',
        'transcript.title',
        'transcript.close',
        'transcript.loading'
      ];

      a11yKeys.forEach((key) => {
        const translation = i18n.t(key);
        expect(translation).not.toBe(key, `Missing translation for: ${key}`);
      });
    });
  });

  describe('fallback behavior', () => {
    it('should fall back to English for missing translations in other languages', async () => {
      // Add a partial language
      i18n.addTranslation('partial', {
        player: {
          play: 'Partial Play'
          // Missing other keys
        }
      });

      i18n.setLanguage('partial');

      // Should use partial translation
      expect(i18n.t('player.play')).toBe('Partial Play');

      // Should fall back to English for missing keys
      expect(i18n.t('player.pause')).toBe('Pause');
    });
  });
});

describe('Translator', () => {
  beforeEach(() => {
    i18n.addTranslation('de', de);
    i18n.addTranslation('es', es);
  });

  it('keeps its own language', () => {
    const german = new Translator();
    const spanish = new Translator();
    german.setLanguage('de');
    spanish.setLanguage('es');

    expect(german.t('player.play')).toBe('Abspielen');
    expect(spanish.t('player.play')).toBe('Reproducir');
    expect(german.getLanguage()).toBe('de');
  });

  it('falls back to English for an unknown language', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const translator = new Translator();
    translator.setLanguage('xx');

    expect(translator.getLanguage()).toBe('en');
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('accepts full and short override keys and fills placeholders', () => {
    const translator = new Translator({
      play: 'Start',
      'playlist.title': 'Episodes',
      volumePercent: 'Level {percent}'
    });

    expect(translator.t('player.play')).toBe('Start');
    expect(translator.t('playlist.title')).toBe('Episodes');
    expect(translator.t('player.volumePercent', { percent: 40 })).toBe('Level 40');
    expect(translator.t('player.pause')).toBe('Pause');
  });

  it('ignores values that are not strings', () => {
    expect(new Translator({ play: 5, pause: null }).t('player.play')).toBe('Play');
    expect(new Translator(null).t('player.play')).toBe('Play');
  });
});
