/**
 * Unit Tests: PlaylistManager
 * Tests playlist functionality
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { PlaylistManager } from '../../src/features/PlaylistManager.js';
import { TrackInfoView } from '../../src/core/TrackInfoView.js';

// Mock dependencies
vi.mock('../../src/utils/DOMUtils.js', () => ({
  DOMUtils: {
    createElement: vi.fn((tag, options = {}) => {
      const el = document.createElement(tag);
      if (options.className) el.className = options.className;
      if (options.textContent) el.textContent = options.textContent;
      if (options.attributes) {
        Object.entries(options.attributes).forEach(([key, value]) => {
          if (value !== undefined && value !== null) {
            el.setAttribute(key, String(value));
          }
        });
      }
      return el;
    }),
    escapeHTML: vi.fn((str) => str.replace(/[&<>"']/g, ''))
  }
}));

vi.mock('../../src/icons/Icons.js', () => ({
  createIconElement: vi.fn((iconName) => {
    const span = document.createElement('span');
    span.className = `icon-${iconName}`;
    return span;
  })
}));

const i18n = {
  t: vi.fn((key, params = {}) => {
    const templates = {
      'playlist.title': 'Playlist',
      'playlist.untitled': 'Untitled',
      'playlist.trackUntitled': `Track ${params.number || ''}`,
      'playlist.trackOf': `${params.current || ''} of ${params.total || ''}`,
      'playlist.by': ' by ',
      'playlist.nowPlaying': `Now playing ${params.current || ''} of ${params.total || ''}: ${params.title || ''}${params.artist || ''}`,
      'playlist.keyboardInstructions': 'Use arrow keys to navigate',
      'trackInfo.descriptionShow': 'Show description',
      'trackInfo.descriptionHide': 'Hide description'
    };
    return templates[key] || key;
  })
};

vi.mock('../../src/utils/TimeUtils.js', () => ({
  TimeUtils: {
    formatTime: vi.fn((seconds) => {
      const mins = Math.floor(seconds / 60);
      const secs = Math.floor(seconds % 60);
      return `${mins}:${secs.toString().padStart(2, '0')}`;
    }),
    formatDuration: vi.fn((seconds) => {
      const mins = Math.floor(seconds / 60);
      const secs = Math.floor(seconds % 60);
      return `${mins} minutes, ${secs} seconds`;
    })
  }
}));

describe('PlaylistManager', () => {
  let manager;
  let mockPlayer;
  let container;

  const mockTracks = [
    { src: 'track1.mp3', title: 'Track 1', artist: 'Artist 1', duration: 180 },
    { src: 'track2.mp3', title: 'Track 2', artist: 'Artist 2', duration: 240 },
    { src: 'track3.mp3', title: 'Track 3', artist: 'Artist 3', duration: 200 }
  ];

  beforeEach(() => {
    document.body.innerHTML = '';
    vi.useFakeTimers();

    container = document.createElement('div');
    document.body.appendChild(container);

    mockPlayer = {
      i18n,
      element: document.createElement('video'),
      container,
      videoWrapper: document.createElement('div'),
      controlBar: {
        element: document.createElement('div'),
        controls: {},
        createControls: vi.fn(),
        attachEvents: vi.fn(),
        setupAutoHide: vi.fn(),
        checkOverflow: vi.fn(),
        syncCaptionControlsFromTracks: vi.fn(),
        updateTrackNavigation: vi.fn()
      },
      positionPlayOverlayOnMobile: vi.fn(),
      options: {
        deferLoad: false
      },
      state: {
        duration: 0,
        currentTime: 0,
        playing: false,
        paused: true,
        fullscreen: false,
        audioDescriptionEnabled: false
      },
      emit: vi.fn(),
      on: vi.fn(),
      off: vi.fn(),
      load: vi.fn().mockResolvedValue(undefined),
      play: vi.fn(),
      pause: vi.fn(),
      playlistManager: null,
      ensureLoaded: vi.fn(),
      hidePosterOverlay: vi.fn(),
      syncPlaybackUiFromMediaElement: vi.fn(),
      beginPreservedPlaybackDuringRendererInit: vi.fn(),
      endPreservedPlaybackDuringRendererInit: vi.fn(),
      stagePlaylistNativeSource: vi.fn(),
      initializeRenderer: vi.fn().mockResolvedValue(undefined),
      updateControlBar: vi.fn(),
      invalidateTrackCache: vi.fn(),
      mountPlayButtonOverlay: vi.fn(),
      currentSource: null,
      isExternalRendererUrl: vi.fn(() => false),
      shouldChangeRenderer: vi.fn(() => false),
      isExternalRendererUrl: vi.fn(() => false),
      log: vi.fn()
    };

    container.appendChild(mockPlayer.element);
    mockPlayer.videoWrapper = document.createElement('div');
    mockPlayer.videoWrapper.className = 'vidply-video-wrapper';
    container.appendChild(mockPlayer.videoWrapper);
  });

  afterEach(() => {
    document.body.innerHTML = '';
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  describe('constructor', () => {
    it('should store player reference', () => {
      manager = new PlaylistManager(mockPlayer);
      expect(manager.player).toBe(mockPlayer);
    });

    it('should initialize empty tracks array', () => {
      manager = new PlaylistManager(mockPlayer);
      expect(manager.tracks).toEqual([]);
    });

    it('should initialize currentIndex to -1', () => {
      manager = new PlaylistManager(mockPlayer);
      expect(manager.currentIndex).toBe(-1);
    });

    it('should set default options', () => {
      manager = new PlaylistManager(mockPlayer);

      expect(manager.options.autoAdvance).toBe(true);
      expect(manager.options.autoPlayFirst).toBe(true);
      expect(manager.options.loop).toBe(false);
      expect(manager.options.showPanel).toBe(true);
      expect(manager.options.panelPosition).toBe('below');
    });

    it('should accept custom options', () => {
      manager = new PlaylistManager(mockPlayer, {
        autoAdvance: false,
        loop: true
      });

      expect(manager.options.autoAdvance).toBe(false);
      expect(manager.options.loop).toBe(true);
    });

    it('should register with player', () => {
      manager = new PlaylistManager(mockPlayer);
      expect(mockPlayer.playlistManager).toBe(manager);
    });

    it('should attach event listeners', () => {
      manager = new PlaylistManager(mockPlayer);

      expect(mockPlayer.on).toHaveBeenCalledWith('ended', expect.any(Function));
      expect(mockPlayer.on).toHaveBeenCalledWith('error', expect.any(Function));
    });

    it('should load tracks if provided in options', () => {
      manager = new PlaylistManager(mockPlayer, { tracks: mockTracks });

      expect(manager.tracks).toEqual(mockTracks);
    });
  });

  describe('panelPosition', () => {
    it('defaults to below', () => {
      manager = new PlaylistManager(mockPlayer, { showPanel: true });
      expect(manager.options.panelPosition).toBe('below');
      expect(container.classList.contains('vidply-playlist-panel-right')).toBe(false);
    });

    it('applies the right-side layout class when configured', () => {
      manager = new PlaylistManager(mockPlayer, { showPanel: true, panelPosition: 'right' });
      expect(container.classList.contains('vidply-playlist-panel-right')).toBe(true);
    });

    it('normalizes unknown values to below', () => {
      manager = new PlaylistManager(mockPlayer, { showPanel: true, panelPosition: 'left' });
      expect(manager.options.panelPosition).toBe('below');
      expect(container.classList.contains('vidply-playlist-panel-right')).toBe(false);
    });

    it('reads panel position from data attributes', () => {
      container.setAttribute('data-playlist-panel-position', 'right');
      manager = new PlaylistManager(mockPlayer, { showPanel: true });
      manager.loadOptionsFromAttributes(container);
      expect(manager.options.panelPosition).toBe('right');
      expect(container.classList.contains('vidply-playlist-panel-right')).toBe(true);
    });

    it('adds the layout class when a playlist loads', () => {
      manager = new PlaylistManager(mockPlayer, { showPanel: true, panelPosition: 'right' });
      manager.loadPlaylist(mockTracks);
      expect(container.classList.contains('vidply-has-playlist')).toBe(true);
      expect(container.classList.contains('vidply-playlist-panel-right')).toBe(true);
    });

    it('wraps the media area when the panel is on the right', () => {
      manager = new PlaylistManager(mockPlayer, { showPanel: true, panelPosition: 'right' });
      expect(container.querySelector('.vidply-playlist-main')).not.toBeNull();
      expect(container.querySelector('.vidply-playlist-main .vidply-video-wrapper')).not.toBeNull();
      expect(container.querySelector(':scope > .vidply-playlist-panel')).not.toBeNull();
    });

    it('removes the media wrapper when switching back to below', () => {
      manager = new PlaylistManager(mockPlayer, { showPanel: true, panelPosition: 'right' });
      manager.options.panelPosition = 'below';
      manager.loadOptionsFromAttributes(container);
      expect(container.querySelector('.vidply-playlist-main')).toBeNull();
    });

    it('inserts track artwork before the video wrapper inside the main column', () => {
      mockPlayer.element.remove();
      mockPlayer.element = document.createElement('audio');
      mockPlayer.videoWrapper.appendChild(mockPlayer.element);

      manager = new PlaylistManager(mockPlayer, {
        showPanel: true,
        panelPosition: 'right',
        autoPlayFirst: false
      });
      manager.loadPlaylist([
        { src: 'track1.mp3', type: 'audio/mp3', title: 'Track 1', poster: 'poster.jpg' },
        { src: 'track2.mp3', type: 'audio/mp3', title: 'Track 2' }
      ]);
      manager.updateTrackInfo({
        src: 'track1.mp3',
        type: 'audio/mp3',
        title: 'Track 1',
        poster: 'poster.jpg'
      });

      const main = container.querySelector('.vidply-playlist-main');
      const artwork = main?.querySelector('.vidply-track-artwork');
      const wrapper = main?.querySelector('.vidply-video-wrapper');
      expect(main).not.toBeNull();
      expect(artwork).not.toBeNull();
      expect(wrapper).not.toBeNull();
      expect(main?.firstElementChild).toBe(artwork);
      expect(artwork?.nextElementSibling).toBe(wrapper);
    });

    it('reuses player artwork and resolves poster paths when switching to audio', () => {
      mockPlayer.element.remove();
      mockPlayer.element = document.createElement('audio');
      mockPlayer.videoWrapper.appendChild(mockPlayer.element);
      mockPlayer.resolvePosterPath = vi.fn((url) => `/resolved/${url}`);

      const playerArtwork = document.createElement('div');
      playerArtwork.className = 'vidply-track-artwork';
      mockPlayer.trackArtworkElement = playerArtwork;
      container.appendChild(playerArtwork);

      manager = new PlaylistManager(mockPlayer, { showPanel: false, autoPlayFirst: false });
      manager.trackArtworkElement = null;
      manager.updateTrackArtwork({
        src: 'track1.mp3',
        type: 'audio/mp3',
        title: 'Track 1',
        poster: 'album.jpg'
      });

      expect(mockPlayer.resolvePosterPath).toHaveBeenCalledWith('album.jpg');
      expect(manager.trackArtworkElement).toBe(playerArtwork);
      expect(playerArtwork.style.display).toBe('block');
      expect(playerArtwork.style.backgroundImage).toContain('/resolved/album.jpg');
      expect(container.querySelectorAll('.vidply-track-artwork')).toHaveLength(1);
    });

    it('finds artwork inside playlist-main after player recreation layout', () => {
      mockPlayer.element.remove();
      mockPlayer.element = document.createElement('audio');
      mockPlayer.videoWrapper.appendChild(mockPlayer.element);
      mockPlayer.resolvePosterPath = vi.fn((url) => url);

      manager = new PlaylistManager(mockPlayer, {
        showPanel: false,
        autoPlayFirst: false,
        panelPosition: 'right'
      });
      manager.trackArtworkElement = null;

      const main = document.createElement('div');
      main.className = 'vidply-playlist-main';
      const artwork = document.createElement('div');
      artwork.className = 'vidply-track-artwork';
      const wrapper = document.createElement('div');
      wrapper.className = 'vidply-video-wrapper';
      main.append(artwork, wrapper);
      container.appendChild(main);
      manager.playlistMainElement = main;
      manager.container = container;

      manager.updateTrackArtwork({
        src: 'track.mp3',
        type: 'audio/mpeg',
        title: 'Audio track',
        poster: '/fileadmin/poster.jpg'
      });

      expect(manager.trackArtworkElement).toBe(artwork);
      expect(artwork.style.display).toBe('block');
      expect(artwork.style.backgroundImage).toContain('/fileadmin/poster.jpg');
      expect(main.firstElementChild).toBe(artwork);
    });

    it('does not show track artwork for external embed tracks on an audio host', () => {
      mockPlayer.element = document.createElement('audio');
      manager = new PlaylistManager(mockPlayer, { showPanel: true, panelPosition: 'right' });

      const main = container.querySelector('.vidply-playlist-main');
      const artwork = document.createElement('div');
      artwork.className = 'vidply-track-artwork';
      artwork.style.display = 'block';
      artwork.style.backgroundImage = 'url("/fileadmin/poster.jpg")';
      main?.prepend(artwork);
      manager.trackArtworkElement = artwork;

      manager.updateTrackArtwork({
        title: 'Vimeo track',
        type: 'vimeo',
        src: 'https://vimeo.com/72632269',
        poster: '/fileadmin/vimeo-poster.jpg'
      });

      expect(artwork.style.display).toBe('none');
      expect(artwork.style.backgroundImage).toBe('');
    });

    it('hides track artwork for external embed tracks even on a video host', () => {
      mockPlayer.element = document.createElement('video');
      manager = new PlaylistManager(mockPlayer, { showPanel: true, panelPosition: 'right' });

      const main = container.querySelector('.vidply-playlist-main');
      const artwork = document.createElement('div');
      artwork.className = 'vidply-track-artwork';
      artwork.style.display = 'block';
      artwork.style.backgroundImage = 'url("/fileadmin/poster.jpg")';
      main?.prepend(artwork);

      manager.updateTrackArtwork({
        title: 'SoundCloud track',
        type: 'soundcloud',
        src: 'https://soundcloud.com/example/track',
        poster: '/fileadmin/sc-poster.jpg'
      });

      expect(artwork.style.display).toBe('none');
      expect(artwork.style.backgroundImage).toBe('');
    });

    it('rebuilds the media wrapper after player recreation', () => {
      manager = new PlaylistManager(mockPlayer, { showPanel: true, panelPosition: 'right' });
      expect(container.querySelector('.vidply-playlist-main')).not.toBeNull();

      const newContainer = document.createElement('div');
      document.body.appendChild(newContainer);
      newContainer.appendChild(mockPlayer.videoWrapper);
      manager.playlistPanel = container.querySelector('.vidply-playlist-panel');
      manager.tracks = mockTracks;
      manager.container = newContainer;
      manager.playlistMainElement = document.createElement('div');

      manager.loadOptionsFromAttributes(newContainer);
      expect(newContainer.querySelector('.vidply-playlist-main')).not.toBeNull();
      expect(
        newContainer.querySelector('.vidply-playlist-main .vidply-video-wrapper')
      ).not.toBeNull();
      expect(newContainer.classList.contains('vidply-has-playlist')).toBe(true);
      expect(newContainer.classList.contains('vidply-playlist-panel-right')).toBe(true);

      newContainer.remove();
    });

    it('removes layout classes on destroy', () => {
      manager = new PlaylistManager(mockPlayer, { showPanel: true, panelPosition: 'right' });
      manager.loadPlaylist(mockTracks);
      manager.destroy();
      expect(container.classList.contains('vidply-has-playlist')).toBe(false);
      expect(container.classList.contains('vidply-playlist-panel-right')).toBe(false);
    });
  });

  describe('getTrackMediaType', () => {
    beforeEach(() => {
      manager = new PlaylistManager(mockPlayer);
    });

    it('should detect YouTube URLs', () => {
      expect(manager.getTrackMediaType({ src: 'https://youtube.com/watch?v=123' })).toBe('youtube');
      expect(manager.getTrackMediaType({ src: 'https://youtu.be/123' })).toBe('youtube');
      expect(manager.getTrackMediaType({ src: 'https://www.youtube-nocookie.com/embed/123' })).toBe(
        'youtube'
      );
    });

    it('should detect Vimeo URLs', () => {
      expect(manager.getTrackMediaType({ src: 'https://vimeo.com/123456' })).toBe('vimeo');
    });

    it('should detect SoundCloud URLs', () => {
      expect(manager.getTrackMediaType({ src: 'https://soundcloud.com/artist/track' })).toBe(
        'soundcloud'
      );
      expect(manager.getTrackMediaType({ src: 'https://api.soundcloud.com/tracks/123' })).toBe(
        'soundcloud'
      );
    });

    it('should detect HLS URLs', () => {
      expect(manager.getTrackMediaType({ src: 'https://example.com/stream.m3u8' })).toBe('hls');
    });

    it('should detect audio type from MIME type', () => {
      expect(manager.getTrackMediaType({ src: 'song.mp3', type: 'audio/mpeg' })).toBe('audio');
    });

    it('should default to video', () => {
      expect(manager.getTrackMediaType({ src: 'video.mp4' })).toBe('video');
    });
  });

  describe('loadPlaylist', () => {
    beforeEach(() => {
      manager = new PlaylistManager(mockPlayer, { autoPlayFirst: false });
    });

    it('should store tracks', () => {
      manager.loadPlaylist(mockTracks);
      expect(manager.tracks).toEqual(mockTracks);
    });

    it('should keep currentIndex unset until the user selects a track', () => {
      manager.currentIndex = 2;
      manager.loadPlaylist(mockTracks);
      expect(manager.currentIndex).toBe(-1);
    });

    it('should add playlist class to container', () => {
      manager.loadPlaylist(mockTracks);
      expect(container.classList.contains('vidply-has-playlist')).toBe(true);
    });

    it('should sync previous/next buttons with the loaded tracks', () => {
      manager.loadPlaylist(mockTracks);
      expect(mockPlayer.controlBar.updateTrackNavigation).toHaveBeenCalled();
    });

    it('should auto-play first track when enabled', () => {
      manager.options.autoPlayFirst = true;
      const playSpy = vi.spyOn(manager, 'play');

      manager.loadPlaylist(mockTracks);

      expect(playSpy).toHaveBeenCalledWith(0);
    });

    it('should preview the first track without loading or selecting when autoPlayFirst is false', () => {
      const loadTrackSpy = vi.spyOn(manager, 'loadTrack');
      const presentSpy = vi.spyOn(manager, 'presentIdleTrack');

      manager.loadPlaylist(mockTracks);

      expect(presentSpy).toHaveBeenCalledWith(0);
      expect(loadTrackSpy).not.toHaveBeenCalled();
      expect(manager.currentIndex).toBe(-1);
    });

    it('should idle-preview an external embed with poster overlay only', () => {
      mockPlayer.showPosterOverlay = vi.fn();
      mockPlayer.container = container;
      container.className = 'vidply-player';

      const embedTracks = [
        {
          src: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
          type: 'youtube',
          title: 'YouTube track',
          poster: 'poster.jpg',
          duration: 120
        }
      ];

      manager = new PlaylistManager(mockPlayer, { autoPlayFirst: false });
      manager.loadPlaylist(embedTracks);

      expect(mockPlayer.showPosterOverlay).toHaveBeenCalled();
      expect(container.classList.contains('vidply-playlist-idle-embed')).toBe(true);
      expect(manager.currentIndex).toBe(-1);
      expect(mockPlayer.load).not.toHaveBeenCalled();
    });
  });

  describe('play', () => {
    beforeEach(() => {
      mockPlayer.renderer = { play: vi.fn() };
      manager = new PlaylistManager(mockPlayer, { autoPlayFirst: false });
      manager.tracks = mockTracks;
    });

    it('should update currentIndex', async () => {
      await manager.play(1);
      vi.advanceTimersByTime(200);
      expect(manager.currentIndex).toBe(1);
    });

    it('should load track into player', async () => {
      await manager.play(1);

      expect(mockPlayer.load).toHaveBeenCalledWith(
        expect.objectContaining({
          src: 'track2.mp3'
        })
      );
    });

    it('should emit playlisttrackchange event', async () => {
      await manager.play(0);

      expect(mockPlayer.emit).toHaveBeenCalledWith(
        'playlisttrackchange',
        expect.objectContaining({
          index: 0,
          total: 3
        })
      );
    });

    it('should call renderer.play after load completes', async () => {
      await manager.play(0);

      expect(mockPlayer.renderer.play).toHaveBeenCalledTimes(1);
    });

    it('should use renderer.play when source is attached but readyState is 0', () => {
      mockPlayer.currentSource = 'track1.mp3';
      mockPlayer.element.setAttribute('src', 'track1.mp3');
      Object.defineProperty(mockPlayer.element, 'readyState', {
        configurable: true,
        get: () => 0
      });
      manager.tracks = mockTracks;
      manager.currentIndex = 0;

      manager.startUserPlayback(0);

      expect(mockPlayer.renderer.play).toHaveBeenCalledTimes(1);
      expect(mockPlayer.load).not.toHaveBeenCalled();
    });

    it('should skip load when user play targets an already attached track', async () => {
      mockPlayer.currentSource = 'track1.mp3';
      mockPlayer.element.setAttribute('src', 'track1.mp3');
      manager.tracks = mockTracks;

      await manager.play(0, true);

      expect(mockPlayer.load).not.toHaveBeenCalled();
      expect(mockPlayer.renderer.play).toHaveBeenCalledTimes(1);
    });

    it('should load embed tracks only once when init outlasts the old autoplay delay', async () => {
      let resolveLoad;
      mockPlayer.load.mockImplementation(
        () =>
          new Promise((resolve) => {
            resolveLoad = resolve;
          })
      );

      const playPromise = manager.play(1);
      vi.advanceTimersByTime(200);

      expect(mockPlayer.load).toHaveBeenCalledTimes(1);

      resolveLoad();
      await playPromise;

      expect(mockPlayer.load).toHaveBeenCalledTimes(1);
      expect(mockPlayer.renderer.play).toHaveBeenCalledTimes(1);
    });

    it('should warn on invalid index', async () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      await manager.play(-1);

      expect(warnSpy).toHaveBeenCalled();
    });

    it('should warn on out of range index', async () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      await manager.play(10);

      expect(warnSpy).toHaveBeenCalled();
    });
  });

  describe('failed load', () => {
    beforeEach(() => {
      manager = new PlaylistManager(mockPlayer, { autoPlayFirst: false });
      manager.tracks = mockTracks;
      mockPlayer.renderer = { play: vi.fn() };
      mockPlayer.load.mockResolvedValue(false);
    });

    const expectUnlockedWithoutPlayback = () => {
      expect(manager.isChangingTrack).toBe(false);
      expect(manager._pendingUserPlay).toBe(false);
      expect(mockPlayer.renderer.play).not.toHaveBeenCalled();
      expect(mockPlayer.emit).not.toHaveBeenCalledWith('playlisttrackchange', expect.anything());
    };

    it('play() starts nothing and unlocks the playlist', async () => {
      await manager.play(1, true);

      expectUnlockedWithoutPlayback();
    });

    it('loadTrack() starts nothing and unlocks the playlist', async () => {
      manager._pendingUserPlay = true;
      await manager.loadTrack(1);

      expectUnlockedWithoutPlayback();
    });

    it('does not skip to the next track, unlike an error after loading', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      const next = vi.spyOn(manager, 'next').mockImplementation(() => {});
      mockPlayer.load.mockImplementation(async () => {
        manager.handleTrackError(new Error('load failed'));
        return false;
      });
      await manager.loadTrack(1);
      vi.advanceTimersByTime(2000);
      expect(next).not.toHaveBeenCalled();

      manager.handleTrackError(new Error('decode error'));
      vi.advanceTimersByTime(2000);
      expect(next).toHaveBeenCalledTimes(1);
    });

    it('leaves the state of a newer track alone', async () => {
      let finishFirst;
      mockPlayer.load.mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            finishFirst = resolve;
          })
      );
      mockPlayer.load.mockImplementationOnce(() => new Promise(() => {}));
      const first = manager.play(0);
      void manager.play(1, true);
      finishFirst(false);
      await first;

      expect(manager.isChangingTrack).toBe(true);
      expect(manager._pendingUserPlay).toBe(true);
      expect(manager.currentIndex).toBe(1);
    });
  });

  describe('recreated player', () => {
    const videoTrack = { src: 'clip.mp4', type: 'video/mp4', title: 'Clip' };
    const audioTrack = { src: 'song.mp3', type: 'audio/mpeg', title: 'Song' };
    let created;
    let loadResult;

    beforeEach(() => {
      created = [];
      loadResult = true;
      const host = document.createElement('div');
      document.body.appendChild(host);
      mockPlayer.destroy = vi.fn();
      manager = new PlaylistManager(mockPlayer, {
        autoPlayFirst: false,
        recreatePlayers: true,
        hostElement: host,
        PlayerClass: class {
          constructor(element) {
            Object.assign(this, mockPlayer, {
              element,
              instanceId: 7,
              state: { ...mockPlayer.state, ready: true },
              renderer: { play: vi.fn() },
              emit: vi.fn(),
              load: vi.fn(async () => loadResult)
            });
            created.push(this);
          }
        }
      });
      manager.tracks = [videoTrack, audioTrack];
    });

    it('plays the track and renames the playlist region', async () => {
      await manager.play(1);

      expect(created).toHaveLength(1);
      expect(created[0].renderer.play).toHaveBeenCalled();
      expect(manager.playlistPanel.getAttribute('aria-label')).toBe('Playlist 7');
      expect(manager.playlistPanel.hasAttribute('aria-labelledby')).toBe(false);
    });

    it('starts nothing when its load fails', async () => {
      loadResult = false;
      await manager.play(1, true);

      expect(created[0].renderer.play).not.toHaveBeenCalled();
      expect(created[0].emit).not.toHaveBeenCalledWith('playlisttrackchange', expect.anything());
      expect(manager.isChangingTrack).toBe(false);
      expect(manager._pendingUserPlay).toBe(false);
    });
  });

  describe('next', () => {
    beforeEach(() => {
      manager = new PlaylistManager(mockPlayer, { autoPlayFirst: false });
      manager.tracks = mockTracks;
      manager.currentIndex = 0;
    });

    it('should play next track', () => {
      const playSpy = vi.spyOn(manager, 'play');

      manager.next();

      expect(playSpy).toHaveBeenCalledWith(1);
    });

    it('should not advance past last track without loop', () => {
      manager.currentIndex = 2;
      const playSpy = vi.spyOn(manager, 'play');

      manager.next();

      expect(playSpy).not.toHaveBeenCalled();
    });

    it('should loop to first track when loop enabled', () => {
      manager.options.loop = true;
      manager.currentIndex = 2;
      const playSpy = vi.spyOn(manager, 'play');

      manager.next();

      expect(playSpy).toHaveBeenCalledWith(0);
    });
  });

  describe('previous', () => {
    beforeEach(() => {
      manager = new PlaylistManager(mockPlayer, { autoPlayFirst: false });
      manager.tracks = mockTracks;
      manager.currentIndex = 1;
    });

    it('should play previous track', () => {
      const playSpy = vi.spyOn(manager, 'play');

      manager.previous();

      expect(playSpy).toHaveBeenCalledWith(0);
    });

    it('should not go before first track without loop', () => {
      manager.currentIndex = 0;
      const playSpy = vi.spyOn(manager, 'play');

      manager.previous();

      expect(playSpy).not.toHaveBeenCalled();
    });

    it('should loop to last track when loop enabled', () => {
      manager.options.loop = true;
      manager.currentIndex = 0;
      const playSpy = vi.spyOn(manager, 'play');

      manager.previous();

      expect(playSpy).toHaveBeenCalledWith(2);
    });
  });

  describe('handleTrackEnd', () => {
    beforeEach(() => {
      manager = new PlaylistManager(mockPlayer, { autoPlayFirst: false });
      manager.tracks = mockTracks;
      manager.currentIndex = 0;
    });

    it('should auto-advance when enabled', () => {
      const nextSpy = vi.spyOn(manager, 'next');

      manager.handleTrackEnd();

      expect(nextSpy).toHaveBeenCalled();
    });

    it('should not auto-advance when disabled', () => {
      manager.options.autoAdvance = false;
      const nextSpy = vi.spyOn(manager, 'next');

      manager.handleTrackEnd();

      expect(nextSpy).not.toHaveBeenCalled();
    });

    it('should not advance when already changing tracks', () => {
      manager.isChangingTrack = true;
      const nextSpy = vi.spyOn(manager, 'next');

      manager.handleTrackEnd();

      expect(nextSpy).not.toHaveBeenCalled();
    });
  });

  describe('getCurrentTrack', () => {
    beforeEach(() => {
      manager = new PlaylistManager(mockPlayer, { autoPlayFirst: false });
      manager.tracks = mockTracks;
    });

    it('should return current track', () => {
      manager.currentIndex = 1;

      const track = manager.getCurrentTrack();

      expect(track).toEqual(mockTracks[1]);
    });

    it('should return null when no track selected', () => {
      manager.currentIndex = -1;

      const track = manager.getCurrentTrack();

      expect(track).toBeNull();
    });
  });

  describe('getPlaylistInfo', () => {
    beforeEach(() => {
      manager = new PlaylistManager(mockPlayer, { autoPlayFirst: false });
      manager.tracks = mockTracks;
      manager.currentIndex = 1;
    });

    it('should return playlist info', () => {
      const info = manager.getPlaylistInfo();

      expect(info.currentIndex).toBe(1);
      expect(info.totalTracks).toBe(3);
      expect(info.currentTrack).toEqual(mockTracks[1]);
      expect(info.hasNext).toBe(true);
      expect(info.hasPrevious).toBe(true);
    });
  });

  describe('hasNext', () => {
    beforeEach(() => {
      manager = new PlaylistManager(mockPlayer, { autoPlayFirst: false });
      manager.tracks = mockTracks;
    });

    it('should return true when not at last track', () => {
      manager.currentIndex = 0;
      expect(manager.hasNext()).toBe(true);
    });

    it('should return false at last track without loop', () => {
      manager.currentIndex = 2;
      expect(manager.hasNext()).toBe(false);
    });

    it('should return true at last track with loop', () => {
      manager.options.loop = true;
      manager.currentIndex = 2;
      expect(manager.hasNext()).toBe(true);
    });
  });

  describe('hasPrevious', () => {
    beforeEach(() => {
      manager = new PlaylistManager(mockPlayer, { autoPlayFirst: false });
      manager.tracks = mockTracks;
    });

    it('should return true when not at first track', () => {
      manager.currentIndex = 1;
      expect(manager.hasPrevious()).toBe(true);
    });

    it('should return false at first track without loop', () => {
      manager.currentIndex = 0;
      expect(manager.hasPrevious()).toBe(false);
    });

    it('should return true at first track with loop', () => {
      manager.options.loop = true;
      manager.currentIndex = 0;
      expect(manager.hasPrevious()).toBe(true);
    });
  });

  describe('addTrack', () => {
    beforeEach(() => {
      manager = new PlaylistManager(mockPlayer, { autoPlayFirst: false });
      manager.tracks = [...mockTracks];
    });

    it('should add track to playlist', () => {
      const newTrack = { src: 'new.mp3', title: 'New Track' };

      manager.addTrack(newTrack);

      expect(manager.tracks).toHaveLength(4);
      expect(manager.tracks[3]).toEqual(newTrack);
    });
  });

  describe('removeTrack', () => {
    beforeEach(() => {
      manager = new PlaylistManager(mockPlayer, { autoPlayFirst: false });
      manager.tracks = [...mockTracks];
    });

    it('should remove track at index', () => {
      manager.removeTrack(1);

      expect(manager.tracks).toHaveLength(2);
      expect(manager.tracks[1].title).toBe('Track 3');
    });

    it('should adjust currentIndex when removing before current', () => {
      manager.currentIndex = 2;

      manager.removeTrack(0);

      expect(manager.currentIndex).toBe(1);
    });

    it('should ignore invalid index', () => {
      manager.removeTrack(-1);
      expect(manager.tracks).toHaveLength(3);

      manager.removeTrack(10);
      expect(manager.tracks).toHaveLength(3);
    });
  });

  describe('clear', () => {
    beforeEach(() => {
      manager = new PlaylistManager(mockPlayer, { autoPlayFirst: false });
      manager.tracks = [...mockTracks];
      manager.currentIndex = 1;
    });

    it('should clear tracks', () => {
      manager.clear();
      expect(manager.tracks).toEqual([]);
    });

    it('should reset currentIndex', () => {
      manager.clear();
      expect(manager.currentIndex).toBe(-1);
    });
  });

  describe('togglePanel', () => {
    beforeEach(() => {
      manager = new PlaylistManager(mockPlayer, { showPanel: true });
      manager.playlistPanel = document.createElement('div');
      manager.playlistPanel.style.display = 'none';
      container.appendChild(manager.playlistPanel);
    });

    it('should show panel when hidden', () => {
      manager.togglePanel();

      expect(manager.playlistPanel.style.display).toBe('block');
      expect(manager.isPanelVisible).toBe(true);
    });

    it('should hide panel when shown', () => {
      manager.playlistPanel.style.display = 'block';
      manager.isPanelVisible = true;

      manager.togglePanel();

      expect(manager.playlistPanel.style.display).toBe('none');
      expect(manager.isPanelVisible).toBe(false);
    });

    it('collapses the right-column grid when the panel is hidden on desktop', () => {
      manager = new PlaylistManager(mockPlayer, { showPanel: true, panelPosition: 'right' });
      manager.playlistPanel = document.createElement('div');
      manager.playlistPanel.style.display = 'block';
      manager.isPanelVisible = true;
      container.appendChild(manager.playlistPanel);

      window.matchMedia = vi.fn().mockImplementation((query) => ({
        matches: query === '(width >= 75rem)',
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn()
      }));

      manager.togglePanel(false);

      expect(container.classList.contains('vidply-playlist-panel-collapsed')).toBe(true);

      manager.togglePanel(true);

      expect(container.classList.contains('vidply-playlist-panel-collapsed')).toBe(false);
    });

    it('should force show with true parameter', () => {
      manager.togglePanel(true);

      expect(manager.playlistPanel.style.display).toBe('block');
    });

    it('should force hide with false parameter', () => {
      manager.playlistPanel.style.display = 'block';

      manager.togglePanel(false);

      expect(manager.playlistPanel.style.display).toBe('none');
    });

    it('should return false when no panel', () => {
      manager.playlistPanel = null;

      const result = manager.togglePanel();

      expect(result).toBe(false);
    });
  });

  describe('showPanel', () => {
    it('should call togglePanel with true', () => {
      manager = new PlaylistManager(mockPlayer, { showPanel: true });
      manager.playlistPanel = document.createElement('div');
      const toggleSpy = vi.spyOn(manager, 'togglePanel');

      manager.showPanel();

      expect(toggleSpy).toHaveBeenCalledWith(true);
    });
  });

  describe('hidePanel', () => {
    it('should call togglePanel with false', () => {
      manager = new PlaylistManager(mockPlayer, { showPanel: true });
      manager.playlistPanel = document.createElement('div');
      const toggleSpy = vi.spyOn(manager, 'togglePanel');

      manager.hidePanel();

      expect(toggleSpy).toHaveBeenCalledWith(false);
    });
  });

  describe('isExternalRendererUrl', () => {
    beforeEach(() => {
      manager = new PlaylistManager(mockPlayer, { autoPlayFirst: false });
    });

    it('should detect YouTube URLs', () => {
      expect(manager.isExternalRendererUrl('https://youtube.com/watch?v=123')).toBe(true);
      expect(manager.isExternalRendererUrl('https://youtu.be/123')).toBe(true);
      expect(manager.isExternalRendererUrl('https://www.youtube-nocookie.com/embed/123')).toBe(
        true
      );
    });

    it('should detect Vimeo URLs', () => {
      expect(manager.isExternalRendererUrl('https://vimeo.com/123')).toBe(true);
    });

    it('should detect SoundCloud URLs', () => {
      expect(manager.isExternalRendererUrl('https://soundcloud.com/artist/track')).toBe(true);
    });

    it('should detect HLS URLs', () => {
      expect(manager.isExternalRendererUrl('https://example.com/stream.m3u8')).toBe(true);
    });

    it('should return false for regular URLs', () => {
      expect(manager.isExternalRendererUrl('https://example.com/video.mp4')).toBe(false);
    });

    it('should return false for empty URL', () => {
      expect(manager.isExternalRendererUrl('')).toBe(false);
      expect(manager.isExternalRendererUrl(null)).toBe(false);
    });
  });

  describe('getEffectiveDuration', () => {
    beforeEach(() => {
      manager = new PlaylistManager(mockPlayer, { autoPlayFirst: false });
    });

    it('should return regular duration when AD is disabled', () => {
      const track = { duration: 180 };

      const duration = manager.getEffectiveDuration(track);

      expect(duration).toBe(180);
    });

    it('should return AD duration when AD is enabled and available', () => {
      mockPlayer.state.audioDescriptionEnabled = true;
      const track = { duration: 180, audioDescriptionDuration: 200 };

      const duration = manager.getEffectiveDuration(track);

      expect(duration).toBe(200);
    });

    it('should return regular duration when AD enabled but no AD duration', () => {
      mockPlayer.state.audioDescriptionEnabled = true;
      const track = { duration: 180 };

      const duration = manager.getEffectiveDuration(track);

      expect(duration).toBe(180);
    });

    it('should return null for track without duration', () => {
      const track = { src: 'test.mp3' };

      const duration = manager.getEffectiveDuration(track);

      expect(duration).toBeNull();
    });

    it('should return null for null track', () => {
      const duration = manager.getEffectiveDuration(null);
      expect(duration).toBeNull();
    });
  });

  describe('destroy', () => {
    beforeEach(() => {
      manager = new PlaylistManager(mockPlayer, { showPanel: true });
      manager.tracks = mockTracks;
    });

    it('should remove event listeners', () => {
      manager.destroy();

      expect(mockPlayer.off).toHaveBeenCalledWith('ended', expect.any(Function));
      expect(mockPlayer.off).toHaveBeenCalledWith('error', expect.any(Function));
    });

    it('should remove UI elements', () => {
      manager.trackInfoElement = document.createElement('div');
      container.appendChild(manager.trackInfoElement);

      manager.destroy();

      expect(manager.tracks).toEqual([]);
    });

    it('should call clear', () => {
      const clearSpy = vi.spyOn(manager, 'clear');

      manager.destroy();

      expect(clearSpy).toHaveBeenCalled();
    });
  });

  describe('track date', () => {
    beforeEach(() => {
      manager = new PlaylistManager(mockPlayer);
      manager.tracks = mockTracks;
    });

    it('should render the preformatted date in a playlist row', () => {
      const item = manager.createPlaylistItem(
        { src: 'track1.mp3', title: 'Episode 11', date: '18. Mai 2021' },
        0
      );

      const date = item.querySelector('.vidply-playlist-item-date');
      expect(date).not.toBeNull();
      expect(date.textContent).toBe('18. Mai 2021');
    });

    it('should omit the date element when no date is set', () => {
      const item = manager.createPlaylistItem({ src: 'track1.mp3', title: 'Episode 11' }, 0);

      expect(item.querySelector('.vidply-playlist-item-date')).toBeNull();
    });

    it('should announce the date in the row label', () => {
      const item = manager.createPlaylistItem(
        { src: 'track1.mp3', title: 'Episode 11', duration: 180, date: '18. Mai 2021' },
        0
      );

      const label = item.querySelector('.vidply-playlist-item-button').getAttribute('aria-label');
      expect(label).toContain('18. Mai 2021');
      expect(label).toContain('3 minutes, 0 seconds');
    });

    it('should name a row after its visible text, before and after an update', () => {
      const track = {
        src: 'track1.mp3',
        title: 'Episode 11',
        artist: 'Studio',
        date: '18. Mai 2021',
        description: 'About trees',
        duration: 180
      };
      const expected = 'Episode 11. Studio. 18. Mai 2021. About trees. 3 minutes, 0 seconds';
      const item = manager.createPlaylistItem(track, 0);
      const button = item.querySelector('.vidply-playlist-item-button');
      const words = (text) => text.match(/[\p{L}\p{N}]+/gu).join(' ');
      const visible = [...button.querySelectorAll('*')]
        .filter((el) => el.children.length === 0 && el.textContent.trim())
        .map((el) => el.textContent)
        .join(' ');

      expect(button.getAttribute('aria-label')).toBe(expected);
      expect(words(expected)).toContain(words(visible));
      expect(button.querySelector('[data-duration]').dataset.duration).toBe('3:00');

      manager.tracks = [track];
      manager.playlistPanel = document.createElement('div');
      manager.playlistPanel.append(item);
      manager.updatePlaylistUI();
      expect(button.getAttribute('aria-label')).toBe(expected);
    });

    it('should not double the punctuation of a description in the row label', () => {
      const item = manager.createPlaylistItem(
        { src: 'track1.mp3', title: 'Ready?', description: 'About trees.', duration: 180 },
        0
      );

      expect(item.querySelector('button').getAttribute('aria-label')).toBe(
        'Ready? About trees. 3 minutes, 0 seconds'
      );
    });

    it('should render the date in the track info panel', () => {
      manager.trackInfoView = new TrackInfoView(i18n, 'vidply');
      manager.currentIndex = 0;
      manager.tracks = [{ src: 'track1.mp3', title: 'Episode 11', date: '18. Mai 2021' }];

      manager.updateTrackInfo({ src: 'track1.mp3', title: 'Episode 11', date: '18. Mai 2021' });

      const date = manager.trackInfoView.element.querySelector('.vidply-track-date');
      expect(date).not.toBeNull();
      expect(date.textContent).toBe('18. Mai 2021');
    });

    it('should render a long-description toggle in the track info panel', () => {
      manager.trackInfoView = new TrackInfoView(i18n, 'vidply');
      manager.currentIndex = 0;
      manager.tracks = [
        { src: 'track1.mp3', title: 'Episode 11', longDescription: '<p>Notes</p>' }
      ];

      manager.updateTrackInfo({
        src: 'track1.mp3',
        title: 'Episode 11',
        longDescription: '<p>Notes</p>'
      });

      expect(
        manager.trackInfoView.element.querySelector('.vidply-track-longdesc-toggle')
      ).not.toBeNull();
      expect(
        manager.trackInfoView.element
          .querySelector('.vidply-track-longdesc')
          ?.hasAttribute('hidden')
      ).toBe(true);
    });
  });

  describe('iOS native track after embed renderer', () => {
    it('tears down embed renderer and primes native play when switching to MP4', async () => {
      const PerformanceUtils = await import('../../src/utils/PerformanceUtils.js');
      vi.spyOn(PerformanceUtils, 'isIOS').mockReturnValue(true);

      const embedDestroy = vi.fn();
      mockPlayer.renderer = {
        rendererType: 'youtube',
        destroy: embedDestroy
      };
      mockPlayer.shouldChangeRenderer = vi.fn((src) => src.includes('.mp4'));
      mockPlayer.resolveMediaSourceUrl = vi.fn((src) => src);
      mockPlayer.iosNativePlayInUserGesture = vi.fn(() => true);
      mockPlayer.isRendererInitializing = vi.fn(() => false);
      mockPlayer.isExternalRendererUrl = vi.fn((src) => String(src).includes('youtube'));
      mockPlayer.teardownRendererForNativeGestureSwap = vi.fn(() => {
        embedDestroy();
        mockPlayer.renderer = null;
      });

      manager = new PlaylistManager(mockPlayer);
      mockPlayer.playlistManager = manager;
      manager.tracks = [
        { src: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', title: 'YT' },
        { src: 'https://example.com/video.mp4', title: 'MP4', type: 'video/mp4' }
      ];
      manager.currentIndex = 0;

      await manager.play(1, true);

      expect(mockPlayer.teardownRendererForNativeGestureSwap).toHaveBeenCalled();
      expect(mockPlayer.iosNativePlayInUserGesture).toHaveBeenCalledWith(
        'https://example.com/video.mp4',
        'video/mp4'
      );
      expect(mockPlayer.initializeRenderer).toHaveBeenCalled();
      expect(manager.currentIndex).toBe(1);
    });
  });
});
