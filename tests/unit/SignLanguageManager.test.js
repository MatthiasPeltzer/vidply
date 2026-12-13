/**
 * Unit Tests: SignLanguageManager
 * Tests sign language video management
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

// Mock dependencies
vi.mock('../../src/utils/DOMUtils.js', () => ({
  DOMUtils: {
    createElement: vi.fn((tag, options = {}) => {
      const el = document.createElement(tag);
      if (options.className) el.className = options.className;
      if (options.textContent) el.textContent = options.textContent;
      if (options.attributes) {
        Object.entries(options.attributes).forEach(([key, value]) => {
          if (value !== undefined) el.setAttribute(key, value);
        });
      }
      return el;
    }),
    attachTooltip: vi.fn()
  }
}));

vi.mock('../../src/icons/Icons.js', () => ({
  createIconElement: vi.fn(() => document.createElement('span'))
}));

vi.mock('../../src/i18n/i18n.js', () => ({
  i18n: {
    t: vi.fn((key) => key)
  }
}));

vi.mock('../../src/utils/DraggableResizable.js', () => ({
  DraggableResizable: class MockDraggableResizable {
    constructor(_element, options = {}) {
      this.options = options;
      this.destroy = vi.fn();
      this.enableKeyboardDragMode = vi.fn();
      this.disableKeyboardDragMode = vi.fn();
      this.enableKeyboardResizeMode = vi.fn();
      this.disableKeyboardResizeMode = vi.fn();
      this.manuallyPositioned = false;
    }
  }
}));

vi.mock('../../src/utils/MenuUtils.js', () => ({
  createMenuItem: vi.fn(() => document.createElement('button')),
  attachMenuKeyboardNavigation: vi.fn(),
  focusFirstMenuItem: vi.fn()
}));

vi.mock('../../src/utils/FormUtils.js', () => ({
  createLabeledSelect: vi.fn(() => ({
    label: document.createElement('label'),
    select: document.createElement('select')
  })),
  preventDragOnElement: vi.fn()
}));

describe('SignLanguageManager', () => {
  let SignLanguageManager;
  let manager;
  let mockPlayer;

  beforeEach(async () => {
    document.body.innerHTML = '';

    // Create mock player
    mockPlayer = {
      options: {
        signLanguageSrc: null,
        signLanguageSources: {},
        signLanguagePosition: 'bottom-right',
        classPrefix: 'vidply'
      },
      element: document.createElement('video'),
      container: document.createElement('div'),
      state: {
        currentTime: 0,
        paused: true,
        fullscreen: false
      },
      storage: {
        getSignLanguagePreferences: vi.fn().mockReturnValue(null),
        saveSignLanguagePreferences: vi.fn()
      },
      emit: vi.fn(),
      on: vi.fn(),
      off: vi.fn(),
      setManagedTimeout: vi.fn((cb) => cb()),
      clearManagedTimeout: vi.fn()
    };

    document.body.appendChild(mockPlayer.container);
    mockPlayer.container.appendChild(mockPlayer.element);

    // Import after mocks
    const module = await import('../../src/core/SignLanguageManager.js');
    SignLanguageManager = module.SignLanguageManager;
  });

  afterEach(() => {
    document.body.innerHTML = '';
    vi.clearAllMocks();
  });

  describe('initialization', () => {
    it('should initialize with player reference', () => {
      manager = new SignLanguageManager(mockPlayer);

      expect(manager.player).toBe(mockPlayer);
      expect(manager.enabled).toBe(false);
      expect(manager.wrapper).toBe(null);
    });

    it('should use sign language sources from options', () => {
      mockPlayer.options.signLanguageSources = {
        en: '/sign/en.mp4',
        de: '/sign/de.mp4'
      };

      manager = new SignLanguageManager(mockPlayer);

      expect(manager.sources).toEqual({
        en: '/sign/en.mp4',
        de: '/sign/de.mp4'
      });
    });

    it('should use single src from options', () => {
      mockPlayer.options.signLanguageSrc = '/sign/video.mp4';

      manager = new SignLanguageManager(mockPlayer);

      expect(manager.src).toBe('/sign/video.mp4');
    });

    it('should use default position', () => {
      manager = new SignLanguageManager(mockPlayer);

      expect(manager.desiredPosition).toBe('bottom-right');
    });

    it('should use custom position from options', () => {
      mockPlayer.options.signLanguagePosition = 'top-left';

      manager = new SignLanguageManager(mockPlayer);

      expect(manager.desiredPosition).toBe('top-left');
    });
  });

  describe('isAvailable', () => {
    it('should return false when no sources configured', () => {
      manager = new SignLanguageManager(mockPlayer);

      expect(manager.isAvailable()).toBe(false);
    });

    it('should return true when single src is configured', () => {
      mockPlayer.options.signLanguageSrc = '/sign/video.mp4';

      manager = new SignLanguageManager(mockPlayer);

      expect(manager.isAvailable()).toBe(true);
    });

    it('should read signLanguageSrc from the player instance (playlist tracks)', () => {
      mockPlayer.signLanguageSrc = '/sign/playlist-track.mp4';

      manager = new SignLanguageManager(mockPlayer);

      expect(manager.src).toBe('/sign/playlist-track.mp4');
      expect(manager.isAvailable()).toBe(true);
    });

    it('should return true when multiple sources are configured', () => {
      mockPlayer.options.signLanguageSources = {
        en: '/sign/en.mp4',
        de: '/sign/de.mp4'
      };

      manager = new SignLanguageManager(mockPlayer);

      expect(manager.isAvailable()).toBe(true);
    });

    it('should return true with both src and sources', () => {
      mockPlayer.options.signLanguageSrc = '/sign/default.mp4';
      mockPlayer.options.signLanguageSources = {
        en: '/sign/en.mp4'
      };

      manager = new SignLanguageManager(mockPlayer);

      expect(manager.isAvailable()).toBe(true);
    });
  });

  describe('state management', () => {
    beforeEach(() => {
      manager = new SignLanguageManager(mockPlayer);
    });

    it('should track enabled state', () => {
      expect(manager.enabled).toBe(false);

      manager.enabled = true;
      expect(manager.enabled).toBe(true);
    });

    it('should track inMainView state', () => {
      expect(manager.inMainView).toBe(false);

      manager.inMainView = true;
      expect(manager.inMainView).toBe(true);
    });

    it('should track current language', () => {
      expect(manager.currentLanguage).toBe(null);

      manager.currentLanguage = 'de';
      expect(manager.currentLanguage).toBe('de');
    });
  });

  describe('DOM elements', () => {
    beforeEach(() => {
      manager = new SignLanguageManager(mockPlayer);
    });

    it('should have null DOM elements initially', () => {
      expect(manager.wrapper).toBe(null);
      expect(manager.header).toBe(null);
      expect(manager.video).toBe(null);
      expect(manager.selector).toBe(null);
      expect(manager.settingsButton).toBe(null);
      expect(manager.settingsMenu).toBe(null);
    });

    it('should have empty resize handles array', () => {
      expect(manager.resizeHandles).toEqual([]);
    });
  });

  describe('handlers', () => {
    beforeEach(() => {
      manager = new SignLanguageManager(mockPlayer);
    });

    it('should have null handlers initially', () => {
      expect(manager.handlers).toBe(null);
      expect(manager.settingsHandlers).toBe(null);
      expect(manager.interactionHandlers).toBe(null);
      expect(manager.draggable).toBe(null);
    });
  });

  describe('size persistence', () => {
    beforeEach(() => {
      mockPlayer.options.signLanguageSrc = '/sign/video.mp4';
      manager = new SignLanguageManager(mockPlayer);
      manager.enable();
    });

    it('saves the width when pointer resize ends', () => {
      manager.wrapper.style.width = '360px';

      manager.draggable.options.onResizeEnd();

      expect(mockPlayer.storage.saveSignLanguagePreferences).toHaveBeenCalledWith({
        size: { width: '360px' }
      });
    });

    it('does not store a fullscreen width as the windowed preference', () => {
      mockPlayer.state.fullscreen = true;
      manager.wrapper.style.width = '640px';

      manager.savePreferences();

      expect(mockPlayer.storage.saveSignLanguagePreferences).not.toHaveBeenCalled();
    });

    it('restores and clamps a saved pixel width', () => {
      const originalInnerWidth = window.innerWidth;
      mockPlayer.storage.getSignLanguagePreferences.mockReturnValue({
        size: { width: '1200px' }
      });
      Object.defineProperty(window, 'innerWidth', { value: 500, configurable: true });

      manager._applyInitialSize();

      expect(manager.wrapper.style.width).toBe('500px');
      Object.defineProperty(window, 'innerWidth', {
        value: originalInnerWidth,
        configurable: true
      });
    });

    it('falls back for an invalid saved width', () => {
      mockPlayer.storage.getSignLanguagePreferences.mockReturnValue({
        size: { width: 'calc(100% - 20px)' }
      });

      manager._applyInitialSize();

      expect(manager.wrapper.style.width).toBe('280px');
    });
  });

  describe('menu options', () => {
    beforeEach(() => {
      manager = new SignLanguageManager(mockPlayer);
    });

    it('should have null menu option references initially', () => {
      expect(manager.dragOptionButton).toBe(null);
      expect(manager.dragOptionText).toBe(null);
      expect(manager.resizeOptionButton).toBe(null);
      expect(manager.resizeOptionText).toBe(null);
    });
  });

  describe('settings menu state', () => {
    beforeEach(() => {
      manager = new SignLanguageManager(mockPlayer);
    });

    it('should track settings menu visibility', () => {
      expect(manager.settingsMenuVisible).toBe(false);
    });

    it('should track if menu was just opened', () => {
      expect(manager.settingsMenuJustOpened).toBe(false);
    });
  });

  describe('enable', () => {
    it('should warn when no source configured', () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      manager = new SignLanguageManager(mockPlayer);

      manager.enable();

      expect(warnSpy).toHaveBeenCalledWith('No sign language video source provided');
      warnSpy.mockRestore();
    });

    it('should set enabled to true when src available', () => {
      mockPlayer.options.signLanguageSrc = '/sign/video.mp4';
      manager = new SignLanguageManager(mockPlayer);

      manager.enable();

      expect(manager.enabled).toBe(true);
    });

    it('should set player state signLanguageEnabled', () => {
      mockPlayer.options.signLanguageSrc = '/sign/video.mp4';
      manager = new SignLanguageManager(mockPlayer);

      manager.enable();

      expect(mockPlayer.state.signLanguageEnabled).toBe(true);
    });

    it('should emit signlanguageenabled event', () => {
      mockPlayer.options.signLanguageSrc = '/sign/video.mp4';
      manager = new SignLanguageManager(mockPlayer);

      manager.enable();

      expect(mockPlayer.emit).toHaveBeenCalledWith('signlanguageenabled');
    });

    it('should create wrapper element', () => {
      mockPlayer.options.signLanguageSrc = '/sign/video.mp4';
      manager = new SignLanguageManager(mockPlayer);

      manager.enable();

      expect(manager.wrapper).not.toBeNull();
    });

    it('should create video element', () => {
      mockPlayer.options.signLanguageSrc = '/sign/video.mp4';
      manager = new SignLanguageManager(mockPlayer);

      manager.enable();

      expect(manager.video).not.toBeNull();
    });

    it('should show existing wrapper if already created', () => {
      mockPlayer.options.signLanguageSrc = '/sign/video.mp4';
      manager = new SignLanguageManager(mockPlayer);

      manager.enable(); // First enable
      manager.wrapper.style.display = 'none';
      manager.enabled = false;

      manager.enable(); // Second enable

      expect(manager.wrapper.style.display).toBe('block');
    });
  });

  describe('disable', () => {
    beforeEach(() => {
      mockPlayer.options.signLanguageSrc = '/sign/video.mp4';
      manager = new SignLanguageManager(mockPlayer);
      manager.enable();
    });

    it('should hide wrapper', () => {
      manager.disable();

      expect(manager.wrapper.style.display).toBe('none');
    });

    it('should set enabled to false', () => {
      manager.disable();

      expect(manager.enabled).toBe(false);
    });

    it('should set player state signLanguageEnabled to false', () => {
      manager.disable();

      expect(mockPlayer.state.signLanguageEnabled).toBe(false);
    });

    it('should emit signlanguagedisabled event', () => {
      manager.disable();

      expect(mockPlayer.emit).toHaveBeenCalledWith('signlanguagedisabled');
    });
  });

  describe('toggle', () => {
    it('should enable when disabled', () => {
      mockPlayer.options.signLanguageSrc = '/sign/video.mp4';
      manager = new SignLanguageManager(mockPlayer);
      manager.enabled = false;

      manager.toggle();

      expect(manager.enabled).toBe(true);
    });

    it('should disable when enabled', () => {
      mockPlayer.options.signLanguageSrc = '/sign/video.mp4';
      manager = new SignLanguageManager(mockPlayer);
      manager.enable();

      manager.toggle();

      expect(manager.enabled).toBe(false);
    });
  });

  describe('switchLanguage', () => {
    beforeEach(() => {
      mockPlayer.options.signLanguageSources = {
        en: '/sign/en.mp4',
        de: '/sign/de.mp4'
      };
      manager = new SignLanguageManager(mockPlayer);
      manager.enable();
    });

    it('should update currentLanguage', () => {
      manager.switchLanguage('de');

      expect(manager.currentLanguage).toBe('de');
    });

    it('should update video src', () => {
      manager.switchLanguage('de');

      const source = manager.video.querySelector('source');
      expect(source?.getAttribute('src')).toContain('/sign/de.mp4');
    });

    it('should mount MP4 and WebM sources per language in PiP', () => {
      mockPlayer.options.signLanguageMediaSourcesByLang = {
        en: [
          { src: '/sign/en.mp4', type: 'video/mp4' },
          { src: '/sign/en.webm', type: 'video/webm' }
        ],
        de: [
          { src: '/sign/de.mp4', type: 'video/mp4' },
          { src: '/sign/de.webm', type: 'video/webm' }
        ]
      };
      manager = new SignLanguageManager(mockPlayer);
      manager.enable();

      const sources = Array.from(manager.video.querySelectorAll('source'));
      expect(sources).toHaveLength(2);
      expect(sources[0].getAttribute('src')).toBe('/sign/en.mp4');
      expect(sources[1].getAttribute('src')).toBe('/sign/en.webm');

      manager.switchLanguage('de');
      const deSources = Array.from(manager.video.querySelectorAll('source'));
      expect(deSources[1].getAttribute('src')).toBe('/sign/de.webm');
    });

    it('should ignore invalid language code', () => {
      const originalLang = manager.currentLanguage;

      manager.switchLanguage('invalid');

      expect(manager.currentLanguage).toBe(originalLang);
    });
  });

  describe('main view mode', () => {
    beforeEach(() => {
      mockPlayer.options.signLanguageSrc = '/sign/video.mp4';
      mockPlayer.state = {
        currentTime: 0,
        playing: false,
        muted: false
      };
      manager = new SignLanguageManager(mockPlayer);
    });

    it('should track inMainView state', () => {
      expect(manager.inMainView).toBe(false);
    });

    it('should track mainViewOriginalSrc', () => {
      expect(manager.mainViewOriginalSrc).toBeNull();
    });

    it('should track _mainViewMutedBefore', () => {
      expect(manager._mainViewMutedBefore).toBe(false);
    });

    it('should insert format fallback sources in main view', async () => {
      mockPlayer.options.signLanguageMediaSources = [
        { src: '/sign/video.mp4', type: 'video/mp4' },
        { src: '/sign/video.webm', type: 'video/webm' }
      ];
      const mainSrc = 'https://example.com/main.mp4';
      const source = document.createElement('source');
      source.setAttribute('src', mainSrc);
      source.setAttribute('type', 'video/mp4');
      mockPlayer.element.appendChild(source);
      mockPlayer.renderer = { setMuted: vi.fn() };
      mockPlayer.seek = vi.fn();
      mockPlayer.play = vi.fn().mockResolvedValue();
      mockPlayer.pause = vi.fn();
      mockPlayer.invalidateTrackCache = vi.fn();
      vi.spyOn(manager, '_waitForMediaReadyMainView').mockResolvedValue();

      await manager.enableInMainView();

      const signSources = Array.from(mockPlayer.element.querySelectorAll('source'));
      expect(signSources).toHaveLength(2);
      expect(signSources[0].getAttribute('src')).toBe('/sign/video.mp4');
      expect(signSources[1].getAttribute('src')).toBe('/sign/video.webm');
    });

    it('should preserve unmuted state when enabling main view', async () => {
      const mainSrc = 'https://example.com/main.mp4';
      const source = document.createElement('source');
      source.setAttribute('src', mainSrc);
      source.setAttribute('type', 'video/mp4');
      mockPlayer.element.appendChild(source);
      Object.defineProperty(mockPlayer.element, 'currentSrc', {
        get: () => mainSrc,
        configurable: true
      });
      mockPlayer.renderer = { setMuted: vi.fn() };
      mockPlayer.seek = vi.fn();
      mockPlayer.play = vi.fn().mockResolvedValue();
      mockPlayer.pause = vi.fn();
      mockPlayer.invalidateTrackCache = vi.fn();
      mockPlayer.currentSource = mainSrc;
      mockPlayer.state.muted = false;
      vi.spyOn(manager, '_waitForMediaReadyMainView').mockResolvedValue();

      await manager.enableInMainView();

      expect(manager._mainViewMutedBefore).toBe(false);
      expect(mockPlayer.renderer.setMuted).toHaveBeenCalledWith(false);
      expect(mockPlayer.state.muted).toBe(false);
      expect(mockPlayer.element.muted).toBe(false);
    });

    it('shows source-swap loading and hides poster when enabling main view during playback', async () => {
      mockPlayer.options.signLanguageMediaSources = [{ src: '/sign/video.mp4', type: 'video/mp4' }];
      const mainSrc = 'https://example.com/main.mp4';
      const source = document.createElement('source');
      source.setAttribute('src', mainSrc);
      source.setAttribute('type', 'video/mp4');
      mockPlayer.element.appendChild(source);
      Object.defineProperty(mockPlayer.element, 'currentSrc', {
        get: () => mainSrc,
        configurable: true
      });
      mockPlayer.state = {
        currentTime: 12.5,
        playing: true,
        muted: false,
        hasStartedPlayback: true
      };
      mockPlayer.renderer = { setMuted: vi.fn() };
      mockPlayer.seek = vi.fn(() => mockPlayer.element.dispatchEvent(new Event('seeked')));
      mockPlayer.play = vi.fn().mockResolvedValue();
      mockPlayer.pause = vi.fn();
      mockPlayer.invalidateTrackCache = vi.fn();
      mockPlayer.showPosterOverlay = vi.fn();
      mockPlayer.hidePosterOverlay = vi.fn();
      mockPlayer.beginSourceSwapLoading = vi.fn();
      mockPlayer.endSourceSwapLoading = vi.fn();
      mockPlayer.setManagedTimeout = vi.fn();
      vi.spyOn(manager, '_waitForMediaReadyMainView').mockResolvedValue();

      await manager.enableInMainView();

      expect(mockPlayer.beginSourceSwapLoading).toHaveBeenCalled();
      expect(mockPlayer.endSourceSwapLoading).toHaveBeenCalled();
      expect(mockPlayer.hidePosterOverlay).toHaveBeenCalled();
    });

    it('keeps the poster overlay under the spinner until playback resumes, then restores the poster attribute', async () => {
      mockPlayer.options.signLanguageMediaSources = [{ src: '/sign/video.mp4', type: 'video/mp4' }];
      const source = document.createElement('source');
      source.setAttribute('src', 'https://example.com/main.mp4');
      mockPlayer.element.appendChild(source);
      mockPlayer.element.setAttribute('poster', '/poster.jpg');
      mockPlayer.state = {
        currentTime: 12.5,
        playing: true,
        muted: false,
        hasStartedPlayback: true
      };
      const calls = [];
      mockPlayer.renderer = { setMuted: vi.fn() };
      mockPlayer.seek = vi.fn(() => {
        calls.push('seek');
        mockPlayer.element.dispatchEvent(new Event('seeked'));
      });
      mockPlayer.play = vi.fn(() => {
        calls.push('play');
        return Promise.resolve();
      });
      mockPlayer.pause = vi.fn();
      mockPlayer.invalidateTrackCache = vi.fn();
      mockPlayer.showPosterOverlay = vi.fn(() => {
        calls.push(`show:${mockPlayer.element.getAttribute('poster')}`);
      });
      mockPlayer.hidePosterOverlay = vi.fn(() => calls.push('hide'));
      mockPlayer.beginSourceSwapLoading = vi.fn(() => calls.push('spinner-on'));
      mockPlayer.endSourceSwapLoading = vi.fn(() => calls.push('spinner-off'));
      vi.spyOn(manager, '_waitForMediaReadyMainView').mockResolvedValue();

      await manager.enableInMainView();

      expect(calls).toEqual([
        'show:/poster.jpg',
        'spinner-on',
        'seek',
        'play',
        'hide',
        'spinner-off'
      ]);
      expect(mockPlayer.seek).toHaveBeenCalledWith(12.5);
      expect(mockPlayer.element.getAttribute('poster')).toBe('/poster.jpg');
    });

    it('ignores a second toggle while the source swap is still loading', async () => {
      mockPlayer.options.signLanguageMediaSources = [{ src: '/sign/video.mp4', type: 'video/mp4' }];
      const source = document.createElement('source');
      source.setAttribute('src', 'https://example.com/main.mp4');
      mockPlayer.element.appendChild(source);
      mockPlayer.videoWrapper = document.createElement('div');
      mockPlayer.renderer = { setMuted: vi.fn() };
      mockPlayer.play = vi.fn().mockResolvedValue();
      mockPlayer.pause = vi.fn();
      mockPlayer.invalidateTrackCache = vi.fn();
      let finishLoading;
      vi.spyOn(manager, '_waitForMediaReadyMainView').mockImplementation(
        () =>
          new Promise((resolve) => {
            finishLoading = resolve;
          })
      );

      const first = manager.enableInMainView();
      manager.toggleInMainView();
      await manager.enableInMainView();
      finishLoading();
      await first;

      expect(manager.inMainView).toBe(true);
      expect(manager.mainViewOriginalSources.map((s) => s.getAttribute('src'))).toEqual([
        'https://example.com/main.mp4'
      ]);
      expect(manager._mainViewSwapBusy).toBe(false);
    });

    it('shows source-swap loading at idle start when enabling main view', async () => {
      mockPlayer.options.signLanguageMediaSources = [{ src: '/sign/video.mp4', type: 'video/mp4' }];
      const mainSrc = 'https://example.com/main.mp4';
      const source = document.createElement('source');
      source.setAttribute('src', mainSrc);
      mockPlayer.element.setAttribute('poster', '/poster.jpg');
      mockPlayer.element.appendChild(source);
      Object.defineProperty(mockPlayer.element, 'currentSrc', {
        get: () => mainSrc,
        configurable: true
      });
      mockPlayer.renderer = { setMuted: vi.fn() };
      mockPlayer.play = vi.fn().mockResolvedValue();
      mockPlayer.pause = vi.fn();
      mockPlayer.invalidateTrackCache = vi.fn();
      mockPlayer.beginSourceSwapLoading = vi.fn();
      mockPlayer.endSourceSwapLoading = vi.fn();
      vi.spyOn(manager, '_waitForMediaReadyMainView').mockResolvedValue();

      await manager.enableInMainView();

      expect(mockPlayer.beginSourceSwapLoading).toHaveBeenCalled();
      expect(mockPlayer.endSourceSwapLoading).toHaveBeenCalled();
    });

    it('shows source-swap loading when disabling main view while playing', async () => {
      const mainSrc = 'https://example.com/main.mp4';
      manager.inMainView = true;
      manager.mainViewOriginalSrc = mainSrc;
      manager._mainViewUsingSourceSwap = false;
      mockPlayer.element.src = '/sign/video.mp4';
      mockPlayer.state = {
        currentTime: 8,
        playing: true,
        muted: false,
        hasStartedPlayback: true
      };
      mockPlayer.videoWrapper = document.createElement('div');
      mockPlayer.renderer = { setMuted: vi.fn() };
      mockPlayer.seek = vi.fn(() => mockPlayer.element.dispatchEvent(new Event('seeked')));
      mockPlayer.play = vi.fn().mockResolvedValue();
      mockPlayer.pause = vi.fn();
      mockPlayer.invalidateTrackCache = vi.fn();
      mockPlayer.hidePosterOverlay = vi.fn();
      mockPlayer.beginSourceSwapLoading = vi.fn();
      mockPlayer.endSourceSwapLoading = vi.fn();
      mockPlayer.setManagedTimeout = vi.fn();
      vi.spyOn(manager, '_waitForMediaReadyMainView').mockResolvedValue();

      await manager.disableInMainView();

      expect(mockPlayer.beginSourceSwapLoading).toHaveBeenCalled();
      expect(mockPlayer.endSourceSwapLoading).toHaveBeenCalled();
      expect(mockPlayer.hidePosterOverlay).toHaveBeenCalled();
    });
  });

  describe('toggleInMainView', () => {
    beforeEach(() => {
      mockPlayer.options.signLanguageSrc = '/sign/video.mp4';
      mockPlayer.state = {
        currentTime: 0,
        playing: false,
        muted: false
      };
      mockPlayer.videoWrapper = document.createElement('div');
      mockPlayer.seek = vi.fn();
      mockPlayer.play = vi.fn().mockResolvedValue();
      mockPlayer.pause = vi.fn();
      mockPlayer.invalidateTrackCache = vi.fn();
      manager = new SignLanguageManager(mockPlayer);
    });

    it('should call enableInMainView when not in main view', () => {
      manager.inMainView = false;
      const enableSpy = vi.spyOn(manager, 'enableInMainView').mockResolvedValue();

      manager.toggleInMainView();

      expect(enableSpy).toHaveBeenCalled();
    });

    it('should call disableInMainView when in main view', () => {
      manager.inMainView = true;
      const disableSpy = vi.spyOn(manager, 'disableInMainView').mockResolvedValue();

      manager.toggleInMainView();

      expect(disableSpy).toHaveBeenCalled();
    });
  });

  describe('_determineInitialLanguage', () => {
    it('should return first available language', () => {
      mockPlayer.options.signLanguageSources = {
        en: '/sign/en.mp4',
        de: '/sign/de.mp4'
      };
      manager = new SignLanguageManager(mockPlayer);

      const lang = manager._determineInitialLanguage();

      // Should return first key
      expect(['en', 'de']).toContain(lang);
    });
  });

  describe('video synchronization', () => {
    beforeEach(() => {
      mockPlayer.options.signLanguageSrc = '/sign/video.mp4';
      mockPlayer.state.paused = true;
      manager = new SignLanguageManager(mockPlayer);
    });

    it('should sync video currentTime on enable', () => {
      mockPlayer.state.currentTime = 30;

      manager.enable();

      expect(manager.video.currentTime).toBe(30);
    });
  });

  describe('constrainPosition', () => {
    beforeEach(() => {
      mockPlayer.options.signLanguageSrc = '/sign/video.mp4';
      manager = new SignLanguageManager(mockPlayer);
      manager.enable();
    });

    it('should have constrainPosition method', () => {
      expect(typeof manager.constrainPosition).toBe('function');
    });
  });

  describe('resize handles', () => {
    beforeEach(() => {
      mockPlayer.options.signLanguageSrc = '/sign/video.mp4';
      manager = new SignLanguageManager(mockPlayer);
      manager.enable();
    });

    it('should create resize handles array', () => {
      expect(manager.resizeHandles).toBeDefined();
      expect(Array.isArray(manager.resizeHandles)).toBe(true);
    });
  });

  describe('cleanup', () => {
    beforeEach(() => {
      mockPlayer.options.signLanguageSrc = '/sign/video.mp4';
      manager = new SignLanguageManager(mockPlayer);
    });

    it('should have null handlers initially', () => {
      expect(manager.handlers).toBeNull();
    });

    it('should have null draggable initially', () => {
      expect(manager.draggable).toBeNull();
    });
  });

  describe('video type inference', () => {
    beforeEach(() => {
      mockPlayer.options.signLanguageSrc = '/sign/video.mp4';
      manager = new SignLanguageManager(mockPlayer);
    });

    it('should have _inferVideoType method', () => {
      expect(typeof manager._inferVideoType).toBe('function');
    });

    it('should return video/mp4 for mp4 files', () => {
      const type = manager._inferVideoType('/video.mp4');
      expect(type).toBe('video/mp4');
    });

    it('should return video/webm for webm files', () => {
      const type = manager._inferVideoType('/video.webm');
      expect(type).toBe('video/webm');
    });

    it('should return empty string for unknown extensions', () => {
      const type = manager._inferVideoType('/video.xyz');
      expect(type).toBeFalsy();
    });
  });
});
