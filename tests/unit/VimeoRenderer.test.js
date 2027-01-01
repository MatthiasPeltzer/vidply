/**
 * Unit Tests: VimeoRenderer
 * Tests the Vimeo video renderer
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { VimeoRenderer } from '../../src/renderers/VimeoRenderer.js';

function attachEmbedChromeMocks(mockPlayer) {
  mockPlayer.options.embedChrome = mockPlayer.options.embedChrome ?? 'vidply';
  mockPlayer.usesProviderNativeChrome = vi.fn((type) => {
    return (mockPlayer.options.embedChrome ?? 'vidply') === 'provider' && type === 'vimeo';
  });
  mockPlayer.syncEmbedChromeClass = vi.fn((type) => {
    const provider = mockPlayer.usesProviderNativeChrome(type ?? 'vimeo');
    mockPlayer.container?.classList.toggle('vidply-external-controls', provider);
    mockPlayer.container?.classList.toggle('vidply-embed-chrome-vidply', !provider);
  });
  mockPlayer.captionManager = { refreshTracks: vi.fn() };
}

describe('VimeoRenderer', () => {
  let renderer;
  let mockPlayer;

  beforeEach(() => {
    document.body.innerHTML = '';

    const videoElement = document.createElement('video');
    videoElement.src = 'https://vimeo.com/123456789';
    document.body.appendChild(videoElement);

    const container = document.createElement('div');
    document.body.appendChild(container);

    mockPlayer = {
      element: videoElement,
      currentSource: 'https://vimeo.com/123456789',
      container,
      videoWrapper: document.createElement('div'),
      options: {
        classPrefix: 'vidply',
        autoplay: false,
        muted: false,
        loop: false,
        startTime: 0
      },
      resolvePosterPath: (path) => path,
      showPosterOverlay: vi.fn(),
      hidePosterOverlay: vi.fn(),
      syncPlayOverlayVisibility: vi.fn(),
      getPlayButtonOverlayNode: vi.fn(),
      clearVideoPosterForExternalEmbed: vi.fn(),
      state: {
        duration: 0,
        playing: false,
        paused: true,
        ended: false,
        currentTime: 0,
        volume: 1,
        muted: false,
        seeking: false,
        buffering: false,
        playbackSpeed: 1
      },
      emit: vi.fn(),
      log: vi.fn(),
      handleError: vi.fn()
    };

    attachEmbedChromeMocks(mockPlayer);
    renderer = new VimeoRenderer(mockPlayer);
  });

  afterEach(() => {
    document.body.innerHTML = '';
    vi.clearAllMocks();
    // Clean up global Vimeo mock
    delete window.Vimeo;
  });

  describe('constructor', () => {
    it('should store player reference', () => {
      expect(renderer.player).toBe(mockPlayer);
    });

    it('should initialize vimeo to null', () => {
      expect(renderer.vimeo).toBeNull();
    });

    it('should initialize videoId to null', () => {
      expect(renderer.videoId).toBeNull();
    });

    it('should initialize isReady to false', () => {
      expect(renderer.isReady).toBe(false);
    });

    it('should initialize iframe to null', () => {
      expect(renderer.iframe).toBeNull();
    });
  });

  describe('extractVideoId', () => {
    it('should extract video ID from vimeo.com/ID format', () => {
      const id = renderer.extractVideoId('https://vimeo.com/123456789');
      expect(id).toBe('123456789');
    });

    it('should extract video ID from vimeo.com/video/ID format', () => {
      const id = renderer.extractVideoId('https://vimeo.com/video/123456789');
      expect(id).toBe('123456789');
    });

    it('should extract video ID from player.vimeo.com/video/ID format', () => {
      const id = renderer.extractVideoId('https://player.vimeo.com/video/123456789');
      expect(id).toBe('123456789');
    });

    it('should return null for invalid URL', () => {
      const id = renderer.extractVideoId('https://youtube.com/watch?v=123');
      expect(id).toBeNull();
    });

    it('should return null for empty URL', () => {
      const id = renderer.extractVideoId('');
      expect(id).toBeNull();
    });

    it('should handle URLs with query parameters', () => {
      const id = renderer.extractVideoId('https://vimeo.com/123456789?autoplay=1');
      expect(id).toBe('123456789');
    });
  });

  describe('init', () => {
    it('keeps VidPly chrome while the Vimeo SDK loads (default embedChrome)', async () => {
      let resolveApi;
      renderer.loadVimeoAPI = vi.fn(
        () =>
          new Promise((resolve) => {
            resolveApi = resolve;
          })
      );
      renderer.initializePlayer = vi.fn().mockResolvedValue(undefined);

      const pending = renderer.init();

      expect(mockPlayer.container.classList.contains('vidply-external-controls')).toBe(false);
      expect(mockPlayer.container.classList.contains('vidply-embed-chrome-vidply')).toBe(true);
      resolveApi();
      await pending;
    });

    it('shows VidPly controls again when the Vimeo SDK fails to load', async () => {
      renderer.loadVimeoAPI = vi.fn().mockRejectedValue(new Error('blocked'));

      await expect(renderer.init()).rejects.toThrow('blocked');

      expect(mockPlayer.container.classList.contains('vidply-external-controls')).toBe(false);
    });

    it('leaves controls alone for an invalid Vimeo URL', async () => {
      mockPlayer.currentSource = 'https://example.com/video';

      await expect(renderer.init()).rejects.toThrow('Invalid Vimeo URL');

      expect(mockPlayer.container.classList.contains('vidply-external-controls')).toBe(false);
    });
  });

  describe('play', () => {
    it('should not call vimeo.play when not ready', () => {
      renderer.isReady = false;
      renderer.vimeo = { play: vi.fn().mockResolvedValue(undefined) };

      renderer.play();

      expect(renderer.vimeo.play).not.toHaveBeenCalled();
    });

    it('should call vimeo.play when ready', () => {
      renderer.isReady = true;
      renderer.vimeo = { play: vi.fn().mockResolvedValue(undefined) };

      renderer.play();

      expect(renderer.vimeo.play).toHaveBeenCalled();
    });

    it('should handle play errors', () => {
      renderer.isReady = true;
      renderer.vimeo = { play: vi.fn().mockRejectedValue(new Error('Play error')) };

      expect(() => renderer.play()).not.toThrow();
    });
  });

  describe('pause', () => {
    it('should not call vimeo.pause when not ready', () => {
      renderer.isReady = false;
      renderer.vimeo = { pause: vi.fn().mockResolvedValue(undefined) };

      renderer.pause();

      expect(renderer.vimeo.pause).not.toHaveBeenCalled();
    });

    it('should call vimeo.pause when ready', () => {
      renderer.isReady = true;
      renderer.vimeo = { pause: vi.fn().mockResolvedValue(undefined) };

      renderer.pause();

      expect(renderer.vimeo.pause).toHaveBeenCalled();
    });
  });

  describe('seek', () => {
    it('should not call setCurrentTime when not ready', () => {
      renderer.isReady = false;
      renderer.vimeo = { setCurrentTime: vi.fn().mockResolvedValue(undefined) };

      renderer.seek(30);

      expect(renderer.vimeo.setCurrentTime).not.toHaveBeenCalled();
    });

    it('should call setCurrentTime when ready', () => {
      renderer.isReady = true;
      renderer.vimeo = { setCurrentTime: vi.fn().mockResolvedValue(undefined) };

      renderer.seek(30);

      expect(renderer.vimeo.setCurrentTime).toHaveBeenCalledWith(30);
    });
  });

  describe('setVolume', () => {
    it('should not call setVolume when not ready', () => {
      renderer.isReady = false;
      renderer.vimeo = { setVolume: vi.fn().mockResolvedValue(undefined) };

      renderer.setVolume(0.5);

      expect(renderer.vimeo.setVolume).not.toHaveBeenCalled();
    });

    it('should call setVolume when ready', () => {
      renderer.isReady = true;
      renderer.vimeo = { setVolume: vi.fn().mockResolvedValue(undefined) };

      renderer.setVolume(0.5);

      expect(renderer.vimeo.setVolume).toHaveBeenCalledWith(0.5);
    });

    it('should update player state volume', () => {
      renderer.isReady = true;
      renderer.vimeo = { setVolume: vi.fn().mockResolvedValue(undefined) };

      renderer.setVolume(0.7);

      expect(mockPlayer.state.volume).toBe(0.7);
    });
  });

  describe('setMuted', () => {
    beforeEach(() => {
      renderer.isReady = true;
      renderer.vimeo = { setVolume: vi.fn().mockResolvedValue(undefined) };
      mockPlayer.state.volume = 0.8;
    });

    it('should set volume to 0 when muting', () => {
      renderer.setMuted(true);

      expect(renderer.vimeo.setVolume).toHaveBeenCalledWith(0);
    });

    it('should restore previous volume when unmuting', () => {
      renderer.setMuted(false);

      expect(renderer.vimeo.setVolume).toHaveBeenCalledWith(0.8);
    });

    it('should update player state muted', () => {
      renderer.setMuted(true);

      expect(mockPlayer.state.muted).toBe(true);
    });
  });

  describe('setPlaybackSpeed', () => {
    it('should not call setPlaybackRate when not ready', () => {
      renderer.isReady = false;
      renderer.vimeo = { setPlaybackRate: vi.fn().mockResolvedValue(undefined) };

      renderer.setPlaybackSpeed(1.5);

      expect(renderer.vimeo.setPlaybackRate).not.toHaveBeenCalled();
    });

    it('should call setPlaybackRate when ready', () => {
      renderer.isReady = true;
      renderer.vimeo = { setPlaybackRate: vi.fn().mockResolvedValue(undefined) };

      renderer.setPlaybackSpeed(1.5);

      expect(renderer.vimeo.setPlaybackRate).toHaveBeenCalledWith(1.5);
    });

    it('should update player state playbackSpeed', () => {
      renderer.isReady = true;
      renderer.vimeo = { setPlaybackRate: vi.fn().mockResolvedValue(undefined) };

      renderer.setPlaybackSpeed(2);

      expect(mockPlayer.state.playbackSpeed).toBe(2);
    });
  });

  describe('destroy', () => {
    it('should call vimeo.destroy if available', () => {
      const destroyFn = vi.fn().mockResolvedValue(undefined);
      renderer.vimeo = { destroy: destroyFn };
      renderer.iframe = document.createElement('div');
      document.body.appendChild(renderer.iframe);

      renderer.destroy();

      expect(destroyFn).toHaveBeenCalled();
    });

    it('should remove iframe from DOM', () => {
      renderer.iframe = document.createElement('div');
      document.body.appendChild(renderer.iframe);
      renderer.vimeo = null;

      renderer.destroy();

      expect(renderer.iframe.parentNode).toBeNull();
    });

    it('should show original element', () => {
      mockPlayer.element.style.display = 'none';
      renderer.vimeo = null;
      renderer.iframe = null;

      renderer.destroy();

      expect(mockPlayer.element.style.display).toBe('');
    });

    it('should handle null vimeo gracefully', () => {
      renderer.vimeo = null;
      renderer.iframe = null;

      expect(() => renderer.destroy()).not.toThrow();
    });
  });

  describe('createIframe', () => {
    it('should hide original element', () => {
      renderer.createIframe();

      expect(mockPlayer.element.style.display).toBe('none');
    });

    it('should create iframe container', () => {
      renderer.createIframe();

      expect(renderer.iframe).not.toBeNull();
      expect(renderer.iframe.tagName).toBe('DIV');
    });

    it('should set iframe to 100% width', () => {
      renderer.createIframe();

      expect(renderer.iframe.style.width).toBe('100%');
    });

    it('should insert iframe before original element', () => {
      renderer.createIframe();

      expect(mockPlayer.element.previousSibling).toBe(renderer.iframe);
    });

    it('enables embed idle cover with VidPly chrome (poster + center play)', () => {
      renderer.createIframe();

      expect(mockPlayer.container.classList.contains('vidply-embed-idle-cover')).toBe(true);
      expect(mockPlayer.showPosterOverlay).toHaveBeenCalled();
    });
  });

  describe('iframe accessibility', () => {
    let titles;

    beforeEach(async () => {
      titles = { 2: 'Second video' };
      mockPlayer.i18n = { t: (key) => key };
      mockPlayer.setEmbedChromeReproducing = vi.fn();
      window.Vimeo = {
        Player: class {
          constructor(id) {
            const iframe = document.createElement('iframe');
            iframe.title = 'First video';
            document.getElementById(id).appendChild(iframe);
            this.on = vi.fn();
            this.ready = vi.fn().mockResolvedValue(undefined);
            this.destroy = vi.fn().mockResolvedValue(undefined);
            this.getDuration = vi.fn().mockResolvedValue(10);
            this.getVideoWidth = vi.fn().mockResolvedValue(16);
            this.getVideoHeight = vi.fn().mockResolvedValue(9);
            this.loadVideo = vi.fn(async (videoId) => {
              this.videoId = videoId;
            });
            this.getVideoTitle = vi.fn(async () => {
              const title = titles[this.videoId];
              if (title === undefined) throw new Error('no title');
              return title;
            });
          }
        }
      };
      mockPlayer.currentSource = 'https://vimeo.com/1';
    });

    const iframe = () => renderer.iframe.querySelector('iframe');

    it('updates the title after an in-place video change', async () => {
      await renderer.init();
      await renderer.loadSource('https://vimeo.com/2');

      await vi.waitFor(() => expect(iframe().title).toBe('Second video'));
    });

    it('uses a generic title when the SDK has none', async () => {
      await renderer.init();
      await renderer.loadSource('https://vimeo.com/3');

      await vi.waitFor(() => expect(iframe().title).toBe('player.vimeoPlayer'));
    });

    it('ignores the title of a video that was replaced again', async () => {
      await renderer.init();
      let finish;
      renderer.vimeo.getVideoTitle.mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            finish = resolve;
          })
      );
      await renderer.loadSource('https://vimeo.com/4');
      await renderer.loadSource('https://vimeo.com/2');
      await vi.waitFor(() => expect(iframe().title).toBe('Second video'));
      finish('Fourth video');
      await Promise.resolve();

      expect(iframe().title).toBe('Second video');
    });

    it('keeps the iframe out of the tab order with VidPly controls', async () => {
      await renderer.init();

      expect(renderer.iframe.hasAttribute('inert')).toBe(true);
      expect(iframe().getAttribute('tabindex')).toBe('-1');
      expect(iframe().getAttribute('aria-hidden')).toBe('true');
    });

    it('keeps the iframe reachable with Vimeo controls', async () => {
      mockPlayer.options.embedChrome = 'provider';
      await renderer.init();

      expect(renderer.iframe.hasAttribute('inert')).toBe(false);
      expect(iframe().hasAttribute('tabindex')).toBe(false);
      expect(iframe().hasAttribute('aria-hidden')).toBe(false);
    });

    it('creates no iframe when destroyed while the SDK loads', async () => {
      let finish;
      renderer.loadVimeoAPI = () =>
        new Promise((resolve) => {
          finish = resolve;
        });
      const pending = renderer.init();
      renderer.destroy();
      finish();
      await pending;

      expect(document.querySelector('iframe')).toBeNull();
      expect(renderer.vimeo).toBeNull();
    });
  });

  describe('initializePlayer', () => {
    it('requests Do Not Track from the Vimeo embed', async () => {
      const Player = vi.fn(() => {
        throw new Error('stop after options');
      });
      window.Vimeo = { Player };
      renderer.videoId = '123456789';
      renderer.createIframe();

      await expect(renderer.initializePlayer()).rejects.toThrow('stop after options');

      expect(Player.mock.calls[0][1].dnt).toBe(true);
    });
  });
});
