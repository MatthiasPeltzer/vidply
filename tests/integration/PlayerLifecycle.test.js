/**
 * Integration Tests: player lifecycle, load() result, options and languages
 * Uses the real control bar and managers; only renderers are replaced.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { Player } from '../../src/core/Player.js';
import { TranscriptManager } from '../../src/controls/TranscriptManager.js';
import { i18n } from '../../src/i18n/i18n.js';

const players = [];

function createPlayer(options = {}, { src = 'video.mp4', tracks = [], tag = 'video' } = {}) {
  const media = document.createElement(tag);
  if (src) media.src = src;
  for (const kind of tracks) {
    const track = document.createElement('track');
    track.kind = kind;
    track.src = `${kind}.vtt`;
    track.srclang = 'en';
    media.appendChild(track);
  }
  document.body.appendChild(media);
  const player = new Player(media, options);
  players.push(player);
  return player;
}

const ready = (player) =>
  player.state.ready
    ? Promise.resolve()
    : new Promise((resolve) => {
        player.once('ready', resolve);
      });

const settle = () => new Promise((resolve) => setTimeout(resolve, 60));

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/** Make `player` use fake renderers whose init() returns `results.shift()`. */
function useRenderers(player, results, rendererType = 'vimeo') {
  const created = [];
  player._detectRendererClass = vi.fn(
    async () =>
      class {
        rendererType = rendererType;
        init = vi.fn(() => results.shift() ?? Promise.resolve());
        destroy = vi.fn();
        play = vi.fn();
        pause = vi.fn();
        seek = vi.fn();
        setVolume = vi.fn();
        setMuted = vi.fn();
        setPlaybackSpeed = vi.fn();
        constructor() {
          created.push(this);
        }
      }
  );
  return created;
}

const VIMEO_A = { src: 'https://vimeo.com/1' };
const VIMEO_B = { src: 'https://vimeo.com/2' };

describe('Player lifecycle', () => {
  beforeEach(() => {
    Player.instances.length = 0;
  });

  afterEach(() => {
    players.splice(0).forEach((player) => player.destroy());
    vi.restoreAllMocks();
  });

  describe('destroy() while init() is pending', () => {
    async function expectStaysDestroyed(player, onReady) {
      player.destroy();
      await settle();

      expect(player.state.ready).toBe(false);
      expect(onReady).not.toHaveBeenCalled();
      expect(Player.instances).not.toContain(player);
      expect(document.querySelectorAll('.vidply-player')).toHaveLength(0);
    }

    it('stops right after construction', async () => {
      const onReady = vi.fn();
      await expectStaysDestroyed(createPlayer({ onReady }), onReady);
    });

    it('stops while the language loads', async () => {
      const language = deferred();
      vi.spyOn(i18n, 'ensureLanguage').mockReturnValue(language.promise);
      const onReady = vi.fn();
      const player = createPlayer({ onReady });

      player.destroy();
      language.resolve();
      await expectStaysDestroyed(player, onReady);
    });

    it('stops while the renderer initializes and never starts queued playback', async () => {
      const onReady = vi.fn();
      const onError = vi.fn();
      const player = createPlayer({ onReady, onError });
      const init = deferred();
      const created = useRenderers(player, [init.promise]);
      await vi.waitFor(() => expect(created).toHaveLength(1));

      player.play();
      player.destroy();
      init.reject(new Error('torn down'));
      await expectStaysDestroyed(player, onReady);

      expect(created[0].destroy).toHaveBeenCalledTimes(1);
      expect(created[0].play).not.toHaveBeenCalled();
      expect(onError).not.toHaveBeenCalled();
    });

    it('stops while the feature managers load', async () => {
      const managers = deferred();
      const onReady = vi.fn();
      const player = createPlayer({ onReady });
      const load = vi.spyOn(player, 'initFeatureManagers').mockReturnValue(managers.promise);
      await vi.waitFor(() => expect(load).toHaveBeenCalled());

      player.destroy();
      managers.resolve();
      await expectStaysDestroyed(player, onReady);
    });

    it('does not call onReady or autoplay when a ready listener destroys the player', async () => {
      const onReady = vi.fn();
      const player = createPlayer({ onReady, autoplay: true });
      const play = vi.spyOn(player, 'play');
      player.on('ready', () => player.destroy());
      await settle();

      expect(onReady).not.toHaveBeenCalled();
      expect(play).not.toHaveBeenCalled();
    });

    it('can be destroyed twice and creates no managers afterwards', async () => {
      const player = createPlayer({ floating: true, signLanguageSrc: 'sign.mp4' });
      await ready(player);
      player.destroy();

      expect(() => player.destroy()).not.toThrow();
      expect(await player.ensureTranscriptManager()).toBeNull();
      expect(await player.ensureAudioDescriptionManager()).toBeNull();
      expect(await player.ensureSignLanguageManager()).toBeNull();
      expect(await player.ensureFloatingPlayerManager()).toBeNull();
      expect(await player.load({ src: 'next.mp4' })).toBe(false);
    });
  });

  describe('load()', () => {
    let player;
    let onError;
    let errorEvent;

    beforeEach(async () => {
      onError = vi.fn();
      errorEvent = vi.fn();
      player = createPlayer({ onError });
      await ready(player);
      player.on('error', errorEvent);
    });

    it('resolves with true for a loaded source', async () => {
      const sourcechange = vi.fn();
      player.on('sourcechange', sourcechange);

      expect(await player.load({ src: 'next.mp4', type: 'video/mp4' })).toBe(true);
      expect(sourcechange).toHaveBeenCalledTimes(1);
    });

    it('resolves with false and reports a failed embed exactly once', async () => {
      const created = useRenderers(player, [Promise.reject(new Error('blocked'))]);
      const sourcechange = vi.fn();
      player.on('sourcechange', sourcechange);

      expect(await player.load(VIMEO_A)).toBe(false);

      expect(errorEvent).toHaveBeenCalledTimes(1);
      expect(onError).toHaveBeenCalledTimes(1);
      expect(sourcechange).not.toHaveBeenCalled();
      expect(created[0].destroy).toHaveBeenCalledTimes(1);
      expect(player.renderer).toBeNull();
    });

    it('reports later errors and loads again after a failure', async () => {
      useRenderers(player, [Promise.reject(new Error('blocked'))]);
      await player.load(VIMEO_A);

      player.handleError(new Error('later'));
      expect(errorEvent).toHaveBeenCalledTimes(2);

      expect(await player.load(VIMEO_B)).toBe(true);
    });

    it('lets a newer load replace one that never finishes', async () => {
      const created = useRenderers(player, [new Promise(() => {})]);
      const first = player.load(VIMEO_A);
      await vi.waitFor(() => expect(created).toHaveLength(1));
      const second = player.load(VIMEO_B);

      expect(await first).toBe(false);
      expect(await second).toBe(true);
      expect(created).toHaveLength(2);
      expect(created[0].destroy).toHaveBeenCalledTimes(1);
      expect(player.renderer).toBe(created[1]);
      expect(player.currentSource).toBe(VIMEO_B.src);
      expect(errorEvent).not.toHaveBeenCalled();
    });

    it('ignores the late failure of a replaced load', async () => {
      const init = deferred();
      const created = useRenderers(player, [init.promise]);
      const first = player.load(VIMEO_A);
      await vi.waitFor(() => expect(created).toHaveLength(1));
      const second = player.load(VIMEO_B);
      init.reject(new Error('old source'));

      expect(await first).toBe(false);
      expect(await second).toBe(true);
      expect(errorEvent).not.toHaveBeenCalled();
      expect(player.renderer).toBe(created[1]);
    });

    it('resolves with false when the player is destroyed meanwhile', async () => {
      const created = useRenderers(player, [new Promise(() => {})]);
      const loading = player.load(VIMEO_A);
      await vi.waitFor(() => expect(created).toHaveLength(1));
      player.destroy();

      expect(await loading).toBe(false);
      expect(onError).not.toHaveBeenCalled();
    });
  });

  describe('source fallbacks', () => {
    const fail = () => Promise.reject(new Error('unavailable'));
    const fallbacks = (...names) => names.map((name) => ({ src: name, type: 'video/mp4' }));

    async function playerWithFallbacks(...names) {
      const onError = vi.fn();
      const player = createPlayer({ onError });
      await ready(player);
      player._fallbackSources = fallbacks(...names);
      player._fallbackSourcesFor = 'https://vimeo.com/1';
      return { player, onError };
    }

    it('tries every source until one works', async () => {
      const { player, onError } = await playerWithFallbacks('b.mp4', 'c.mp4', 'd.mp4');
      const created = useRenderers(player, [fail(), fail(), fail()]);

      expect(await player.load(VIMEO_A)).toBe(true);
      expect(created).toHaveLength(4);
      expect(player.currentSource).toBe('d.mp4');
      expect(player.renderer).toBe(created[3]);
      expect(onError).not.toHaveBeenCalled();
    });

    it('reports one error when no source works', async () => {
      const { player, onError } = await playerWithFallbacks('b.mp4', 'c.mp4');
      const created = useRenderers(player, [fail(), fail(), fail()]);

      expect(await player.load(VIMEO_A)).toBe(false);
      expect(created).toHaveLength(3);
      expect(onError).toHaveBeenCalledTimes(1);
      expect(player.renderer).toBeNull();
    });

    it('moves on when a source fails after its renderer started', async () => {
      const { player, onError } = await playerWithFallbacks('b.mp4', 'c.mp4');
      const created = useRenderers(player, []);
      await player.load(VIMEO_A);

      player.handleError(new Error('manifest'), created[0]);
      await vi.waitFor(() => expect(player.currentSource).toBe('b.mp4'));
      await settle();
      player.handleError(new Error('late'), created[0]);
      expect(player.currentSource).toBe('b.mp4');

      player.handleError(new Error('media'), created[1]);
      await settle();
      expect(player.currentSource).toBe('c.mp4');
      expect(onError).not.toHaveBeenCalled();
    });

    it('resumes requested playback on the fallback', async () => {
      const { player } = await playerWithFallbacks('b.mp4');
      const init = deferred();
      const created = useRenderers(player, [init.promise]);
      const loading = player.load(VIMEO_A);
      await vi.waitFor(() => expect(created).toHaveLength(1));
      player.play();
      init.reject(new Error('unavailable'));

      expect(await loading).toBe(true);
      expect(created[1].play).toHaveBeenCalledTimes(1);
    });

    it('does not use the fallbacks of another source', async () => {
      const { player, onError } = await playerWithFallbacks('b.mp4');
      const created = useRenderers(player, [fail()]);

      expect(await player.load(VIMEO_B)).toBe(false);
      expect(created).toHaveLength(1);
      expect(onError).toHaveBeenCalledTimes(1);
    });
  });

  describe('language option', () => {
    afterEach(() => document.documentElement.removeAttribute('lang'));

    it.each([
      [{ language: 'en' }, 'Play'],
      [{}, 'Abspielen']
    ])('with %o on a German page the play button says %s', async (options, label) => {
      document.documentElement.lang = 'de';
      const player = createPlayer(options);
      await ready(player);

      expect(player.container.querySelector('.vidply-play-pause').getAttribute('aria-label')).toBe(
        label
      );
    });
  });

  describe('transcript', () => {
    it('creates one manager for parallel calls', async () => {
      const player = createPlayer({}, { tracks: ['captions'] });
      await ready(player);

      const [first, second] = await Promise.all([
        player.ensureTranscriptManager(),
        player.ensureTranscriptManager()
      ]);

      expect(first).toBeInstanceOf(TranscriptManager);
      expect(second).toBe(first);
    });
  });

  describe('languages', () => {
    it('keeps the language of every player on the page', async () => {
      const german = createPlayer({ language: 'de' });
      await ready(german);
      const spanish = createPlayer({ language: 'es' });
      await ready(spanish);

      expect(german.i18n.t('player.play')).toBe('Abspielen');
      expect(spanish.i18n.t('player.play')).toBe('Reproducir');

      german.controlBar.updatePlayPauseButton();
      expect(german.controlBar.controls.playPause.getAttribute('aria-label')).toBe('Abspielen');
    });

    it('translates and numbers the region names', async () => {
      const first = createPlayer({ language: 'de' });
      const second = createPlayer({ language: 'de' });
      first.instanceId = 1;
      second.instanceId = 2;
      await Promise.all([ready(first), ready(second)]);

      const names = (player) =>
        ['', '-controls', '-captions'].map((suffix) => {
          const el = suffix
            ? player.container.querySelector(`.vidply${suffix}[role="region"]`)
            : player.container;
          return el.getAttribute('aria-label');
        });
      expect(names(first)).toEqual(['Videoplayer', 'Videoplayer-Steuerung', 'Untertitel']);
      expect(names(second)).toEqual(['Videoplayer 2', 'Videoplayer-Steuerung 2', 'Untertitel 2']);
    });
  });

  describe('options', () => {
    it('audioDescription: false turns the feature off despite a source', async () => {
      const media = { tracks: ['captions', 'descriptions'] };
      const source = { audioDescriptionSrc: 'described.mp4' };
      const on = createPlayer(source, media);
      const off = createPlayer({ ...source, audioDescription: false }, media);
      await Promise.all([ready(on), ready(off)]);

      expect(on.audioDescriptionManager).not.toBeNull();
      expect(on.controlBar.controls.audioDescription).toBeTruthy();
      expect(off.audioDescriptionManager).toBeNull();
      expect(off.hasAudioDescriptionContent()).toBe(false);
      expect(off.controlBar.controls.audioDescription).toBeFalsy();
    });

    it('signLanguage: false turns the feature off despite a source', async () => {
      const source = { signLanguageSrc: 'sign.mp4' };
      const on = createPlayer(source);
      const off = createPlayer({ ...source, signLanguage: false });
      await Promise.all([ready(on), ready(off)]);

      expect(on.signLanguageManager).not.toBeNull();
      expect(on.controlBar.controls.signLanguage).toBeTruthy();
      expect(off.signLanguageManager).toBeNull();
      expect(off.controlBar.controls.signLanguage).toBeFalsy();
    });

    it('muteButton: false keeps the desktop volume button without right-click mute', async () => {
      const on = createPlayer();
      const off = createPlayer({ muteButton: false });
      await Promise.all([ready(on), ready(off)]);

      for (const [player, calls] of [
        [on, 1],
        [off, 0]
      ]) {
        const { controlBar } = player;
        controlBar.isTouchDevice = () => false;
        controlBar.element.replaceChildren();
        controlBar.createControls();
        const toggleMute = vi.spyOn(player, 'toggleMute').mockImplementation(() => {});
        controlBar.controls.mute.dispatchEvent(new MouseEvent('contextmenu'));
        expect(toggleMute).toHaveBeenCalledTimes(calls);
      }
    });

    it('muteButton: false removes the touch mute button', async () => {
      const player = createPlayer({ muteButton: false });
      await ready(player);
      const { controlBar } = player;
      controlBar.isTouchDevice = () => true;
      controlBar.element.replaceChildren();
      controlBar.controls = {};
      controlBar.createControls();

      expect(controlBar.element.querySelector('.vidply-mute')).toBeNull();

      player.options.muteButton = true;
      controlBar.element.replaceChildren();
      controlBar.createControls();
      expect(controlBar.element.querySelector('.vidply-mute')).not.toBeNull();
    });

    it('fillContainer adds its class only when enabled', async () => {
      const on = createPlayer({ fillContainer: true });
      const off = createPlayer();
      await Promise.all([ready(on), ready(off)]);

      expect(on.container.classList.contains('vidply-fill-container')).toBe(true);
      expect(off.container.classList.contains('vidply-fill-container')).toBe(false);
    });

    it('highContrast selects the starting theme and allows changing it', async () => {
      const player = createPlayer({ highContrast: true, theme: 'light' });
      await ready(player);
      expect(player.container.classList.contains('vidply-theme-high-contrast')).toBe(true);

      player.setTheme('light');
      expect(player.container.classList.contains('vidply-theme-high-contrast')).toBe(false);
      expect(player.container.classList.contains('vidply-theme-light')).toBe(true);
    });

    it('ariaLabels override the labels of one player', async () => {
      const custom = createPlayer({ ariaLabels: { play: 'Start', 'player.label': 'Lecture' } });
      const plain = createPlayer();
      await Promise.all([ready(custom), ready(plain)]);

      expect(custom.controlBar.controls.playPause.getAttribute('aria-label')).toBe('Start');
      expect(custom.container.getAttribute('aria-label')).toMatch(/^Lecture/);
      expect(plain.controlBar.controls.playPause.getAttribute('aria-label')).toBe('Play');
    });
  });
});
