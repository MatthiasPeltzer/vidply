/*!
 * VidPly v1.2.34 - Universal, Accessible Video Player
 * (c) 2027 Matthias Peltzer
 * Released under GPL-2.0-or-later License
 */
import {
  isIOS
} from "./vidply.chunk-H2BS5H4N.js";

// src/renderers/HTML5Renderer.ts
var HTML5Renderer = class {
  rendererType = "html5";
  player;
  media;
  _didDeferredLoad;
  // All media listeners are registered with this controller's signal so a
  // single abort() in destroy() detaches every one of them. Avoids the leak
  // of removeEventListener being called with fresh, non-matching callbacks.
  _listenerController;
  constructor(player) {
    this.player = player;
    this.media = player.element;
    this._didDeferredLoad = false;
    this._listenerController = new AbortController();
  }
  async init() {
    this.media.controls = false;
    this.media.removeAttribute("controls");
    this.attachEvents();
    if (this.player.options.deferLoad) {
      this.media.preload = this.player.options.preload || "none";
      if (this.player.options.preload === "metadata" && !isIOS()) {
        this.media.load();
      }
    } else {
      this.media.preload = this.player.options.preload;
      this.media.load();
    }
    if (this.player.container) {
      this.player.container.classList.remove("vidply-external-controls");
    }
  }
  attachEvents() {
    const { signal } = this._listenerController;
    this.media.addEventListener(
      "loadedmetadata",
      () => {
        this.player.state.duration = this.media.duration;
        this.player.emit("loadedmetadata");
        if (this.media.tagName === "VIDEO") {
          this.player.autoGeneratePoster().catch((error) => {
            this.player.log("Failed to auto-generate poster:", error, "warn");
          });
        }
      },
      { signal }
    );
    this.media.addEventListener(
      "durationchange",
      () => {
        const duration = this.media.duration;
        if (duration && isFinite(duration) && duration > 0) {
          this.player.state.duration = duration;
          this.player.emit("durationchange", duration);
        }
      },
      { signal }
    );
    this.media.addEventListener(
      "play",
      () => {
        this.player.state.playing = true;
        this.player.state.paused = false;
        this.player.state.ended = false;
        this.player.emit("play");
        if (this.player.options.onPlay) {
          this.player.options.onPlay.call(this.player);
        }
        if (this.player.options.pauseOthersOnPlay) {
          this.pauseOtherPlayers();
        }
      },
      { signal }
    );
    this.media.addEventListener(
      "pause",
      () => {
        this.player.state.playing = false;
        this.player.state.paused = true;
        this.player.emit("pause");
        if (this.player.options.onPause) {
          this.player.options.onPause.call(this.player);
        }
      },
      { signal }
    );
    this.media.addEventListener(
      "ended",
      () => {
        this.player.state.playing = false;
        this.player.state.paused = true;
        this.player.state.ended = true;
        this.player.emit("ended");
        if (this.player.options.onEnded) {
          this.player.options.onEnded.call(this.player);
        }
        if (this.player.options.loop) {
          this.player.seek(0);
          this.player.play();
        }
      },
      { signal }
    );
    this.media.addEventListener(
      "timeupdate",
      () => {
        this.player.state.currentTime = this.media.currentTime;
        this.player.emit("timeupdate", this.media.currentTime);
        if (this.player.options.onTimeUpdate) {
          this.player.options.onTimeUpdate.call(this.player, this.media.currentTime);
        }
      },
      { signal }
    );
    this.media.addEventListener(
      "volumechange",
      () => {
        if (!this.player.shouldSyncVolumeFromMedia()) {
          return;
        }
        this.player.state.volume = this.media.volume;
        this.player.state.muted = this.media.muted;
        this.player.emit("volumechange", this.media.volume);
        if (this.player.options.onVolumeChange) {
          this.player.options.onVolumeChange.call(this.player, this.media.volume);
        }
      },
      { signal }
    );
    this.media.addEventListener(
      "seeking",
      () => {
        this.player.state.seeking = true;
        this.player.emit("seeking");
      },
      { signal }
    );
    this.media.addEventListener(
      "seeked",
      () => {
        this.player.state.seeking = false;
        this.player.emit("seeked");
      },
      { signal }
    );
    this.media.addEventListener(
      "waiting",
      () => {
        this.player.state.buffering = true;
        this.player.emit("waiting");
      },
      { signal }
    );
    this.media.addEventListener(
      "canplay",
      () => {
        this.player.state.buffering = false;
        this.player.emit("canplay");
      },
      { signal }
    );
    this.media.addEventListener(
      "progress",
      () => {
        if (this.media.buffered.length > 0) {
          const buffered = this.media.buffered.end(this.media.buffered.length - 1);
          this.player.emit("progress", buffered);
        }
      },
      { signal }
    );
    this.media.addEventListener(
      "error",
      () => {
        this.player.handleError(this.media.error);
      },
      { signal }
    );
    this.media.addEventListener(
      "error",
      (e) => {
        if (!(e.target instanceof HTMLSourceElement) || isIOS()) return;
        setTimeout(() => {
          if (!signal.aborted && this.media.networkState === HTMLMediaElement.NETWORK_NO_SOURCE && this.player._hasFallbackFor(this.player.currentSource)) {
            this.player.handleError(new Error("No supported <source>"), this);
          }
        }, 0);
      },
      { signal, capture: true }
    );
    this.media.addEventListener(
      "emptied",
      () => {
        this.player.syncPlaybackUiFromMediaElement?.();
      },
      { signal }
    );
    this.media.addEventListener(
      "ratechange",
      () => {
        this.player.state.playbackSpeed = this.media.playbackRate;
        this.player.emit("ratechange", this.media.playbackRate);
      },
      { signal }
    );
  }
  pauseOtherPlayers() {
    const pausedContainers = /* @__PURE__ */ new Set();
    const PlayerConstructor = this.player.constructor;
    for (const other of PlayerConstructor.instances ?? []) {
      if (other === this.player || !other.state.playing) {
        continue;
      }
      pausedContainers.add(other.container);
      other.pause();
    }
    document.querySelectorAll(".vidply-player").forEach((playerElement) => {
      if (playerElement === this.player.container || pausedContainers.has(playerElement)) {
        return;
      }
      const media = playerElement.querySelector("video, audio");
      if (media && !media.paused) {
        media.pause();
      }
    });
  }
  play() {
    if (this.player.options.deferLoad) {
      this._didDeferredLoad = true;
    }
    if (isIOS() && !this.media.currentSrc) {
      const fallback = this.player.currentSource;
      const hasSourceChild = Boolean(this.media.querySelector("source[src]"));
      if (fallback && !hasSourceChild) {
        this.media.src = fallback;
      }
    }
    this.player._playRequested = true;
    const promise = this.media.play();
    if (promise !== void 0) {
      promise.catch((error) => {
        if (error.name === "NotAllowedError") {
          this.player._playRequested = false;
        }
        this.player.state.buffering = false;
        this.player.state.playing = false;
        this.player.state.paused = true;
        this.player.emit("canplay");
        const err = error;
        this.player.log(`Play failed: ${err.name ?? "Error"} ${err.message ?? ""}`.trim(), "warn");
        this.player.syncPlaybackUiFromMediaElement?.();
        if (this.player.options.autoplay && !this.player.state.muted) {
          this.player.log("Retrying play with muted audio", "info");
          this.media.muted = true;
          this.media.play().catch((err2) => {
            this.player.handleError(err2);
          });
        }
      });
      return promise;
    }
    return Promise.resolve();
  }
  /**
   * Ensure the media element has been loaded at least once (metadata/initial state)
   * without starting playback. Useful for playlists to behave like single videos.
   */
  ensureLoaded() {
    if (!this.player.options.deferLoad || this._didDeferredLoad) {
      return;
    }
    if (isIOS()) {
      this._didDeferredLoad = true;
      return;
    }
    try {
      const hasSrc = Boolean(
        this.media.currentSrc || this.media.getAttribute("src") || this.media.src
      );
      if (hasSrc && this.media.readyState === 0) {
        this.media.load();
      }
    } catch {
    }
    this._didDeferredLoad = true;
  }
  pause() {
    this.media.pause();
  }
  seek(time) {
    this.media.currentTime = time;
  }
  setVolume(volume) {
    this.media.volume = volume;
  }
  setMuted(muted) {
    this.media.muted = muted;
  }
  setPlaybackSpeed(speed) {
    this.media.playbackRate = speed;
  }
  /**
   * Get available quality levels from source elements
   * @returns {Array} Array of quality objects with index, height, width, and src
   */
  getQualities() {
    const sources = Array.from(this.media.querySelectorAll("source"));
    if (sources.length <= 1) {
      return [];
    }
    return sources.map((source, index) => {
      const label = source.getAttribute("data-quality") || source.getAttribute("data-label") || source.getAttribute("label") || "";
      const height = source.getAttribute("data-height") || String(this.extractHeightFromLabel(label));
      const width = source.getAttribute("data-width") || "";
      return {
        index,
        height: height ? parseInt(height) : 0,
        width: width ? parseInt(width) : 0,
        src: source.src,
        type: source.type,
        name: label || (height ? `${height}p` : `Quality ${index + 1}`)
      };
    }).filter((q) => q.height > 0);
  }
  /**
   * Extract height from quality label (e.g., "1080p" -> 1080)
   * @param {string} label
   * @returns {number}
   */
  extractHeightFromLabel(label) {
    const match = label.match(/(\d+)p/i);
    return match && match[1] ? parseInt(match[1], 10) : 0;
  }
  /**
   * Switch to a specific quality level
   * @param {number} qualityIndex - Index of the quality level (-1 for auto, not applicable for HTML5)
   */
  switchQuality(qualityIndex) {
    const qualities = this.getQualities();
    if (qualityIndex < 0 || qualityIndex >= qualities.length) {
      this.player.log("Invalid quality index", "warn");
      return;
    }
    const quality = qualities[qualityIndex];
    if (!quality || !quality.src) {
      return;
    }
    const currentTime = this.media.currentTime;
    const wasPlaying = !this.media.paused;
    const currentSrc = this.media.currentSrc;
    if (currentSrc === quality.src) {
      this.player.log("Already at this quality level", "info");
      return;
    }
    this.player.log(`Switching to quality: ${quality.name}`, "info");
    this.media.src = quality.src;
    const onLoadedMetadata = () => {
      this.media.removeEventListener("loadedmetadata", onLoadedMetadata);
      this.media.currentTime = currentTime;
      if (wasPlaying) {
        this.media.play().catch(() => {
          this.player.log("Failed to resume playback after quality switch", "warn");
        });
      }
      this.player.emit("qualitychange", { quality: quality.name, index: qualityIndex });
    };
    this.media.addEventListener("loadedmetadata", onLoadedMetadata);
    this.media.load();
  }
  /**
   * Get current quality index
   * @returns {number}
   */
  getCurrentQuality() {
    const qualities = this.getQualities();
    const currentSrc = this.media.currentSrc;
    for (let i = 0; i < qualities.length; i++) {
      if (qualities[i]?.src === currentSrc) {
        return i;
      }
    }
    return 0;
  }
  destroy() {
    this._listenerController.abort();
  }
};

export {
  HTML5Renderer
};
//# sourceMappingURL=vidply.chunk-WIUZFEIM.js.map
