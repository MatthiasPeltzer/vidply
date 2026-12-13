import { describe, expect, it } from 'vitest';
import { sanitizeInlineOptions } from '../../src/utils/InlineOptions.js';

describe('InlineOptions', () => {
  it('keeps supported data options and removes script-loader configuration', () => {
    const options = sanitizeInlineOptions({
      autoplay: true,
      language: 'de',
      hlsScriptUrl: 'https://attacker.example/payload.js',
      hlsScriptIntegrity: 'sha384-attacker',
      dashScriptUrl: 'https://attacker.example/dash.js',
      dashScriptIntegrity: 'sha384-attacker',
      onPlay: 'globalAttack()',
      metadataDirectives: 'global',
      classPrefix: 'attacker-prefix'
    });

    expect(options).toEqual(
      expect.objectContaining({
        autoplay: true,
        language: 'de'
      })
    );
    expect(options).not.toHaveProperty('hlsScriptUrl');
    expect(options).not.toHaveProperty('hlsScriptIntegrity');
    expect(options).not.toHaveProperty('dashScriptUrl');
    expect(options).not.toHaveProperty('dashScriptIntegrity');
    expect(options).not.toHaveProperty('onPlay');
    expect(options).not.toHaveProperty('metadataDirectives');
    expect(options).not.toHaveProperty('classPrefix');
  });

  it('sanitizes forbidden keys in nested option values', () => {
    const input = JSON.parse(
      '{"keyboardShortcuts":{"play-pause":["Space"],"constructor":{"polluted":true}},' +
        '"signLanguageMediaSources":[{"src":"sign.mp4","__proto__":{"polluted":true}}]}'
    );

    const options = sanitizeInlineOptions(input);

    expect(options.keyboardShortcuts.constructor).toBeUndefined();
    expect(options.signLanguageMediaSources[0].__proto__).toBeUndefined();
    expect({}.polluted).toBeUndefined();
  });
});
