/*!
 * VidPly v1.2.34 - Universal, Accessible Video Player
 * (c) 2027 Matthias Peltzer
 * Released under GPL-2.0-or-later License
 */
import {
  StorageManager,
  deriveTrackLabel
} from "./vidply.chunk-A2UV4A6Z.js";
import {
  DOMUtils
} from "./vidply.chunk-SS5VL2YS.js";
import {
  debounce,
  isMobile,
  rafWithTimeout,
  reducedMotionScrollOptions
} from "./vidply.chunk-H2BS5H4N.js";

// src/utils/RegionLabel.ts
function numberedRegionLabel(player, label) {
  return player.instanceId > 1 ? `${label} ${player.instanceId}` : label;
}

// src/controls/CaptionManager.ts
var EMBED_CLOCK_RENDERERS = /* @__PURE__ */ new Set(["youtube", "vimeo", "soundcloud"]);
var CaptionManager = class {
  player;
  _altCueChangeHandler = null;
  cueChangeHandler = null;
  currentCue;
  currentTrack;
  debouncedPositionCaptions;
  element;
  storage;
  tracks;
  /** Saved on/off + track choice from localStorage (distinct from style prefs). */
  _savedCaptionDisplay = null;
  _appliedSavedCaptionDisplay = false;
  constructor(player) {
    this.player = player;
    this.tracks = [];
    this.currentTrack = null;
    this.currentCue = null;
    this.storage = new StorageManager("vidply");
    this.loadSavedPreferences();
    this.init();
  }
  _hasSavedCaptionDisplayPreference() {
    return typeof this._savedCaptionDisplay?.enabled === "boolean";
  }
  loadSavedPreferences() {
    const saved = this.storage.getCaptionPreferences();
    if (saved) {
      if (typeof saved.fontSize === "string") this.player.options.captionsFontSize = saved.fontSize;
      if (typeof saved.fontFamily === "string")
        this.player.options.captionsFontFamily = saved.fontFamily;
      if (typeof saved.color === "string") this.player.options.captionsColor = saved.color;
      if (typeof saved.backgroundColor === "string")
        this.player.options.captionsBackgroundColor = saved.backgroundColor;
      if (typeof saved.opacity === "number") this.player.options.captionsOpacity = saved.opacity;
      this._savedCaptionDisplay = {};
      if (typeof saved.enabled === "boolean") {
        this._savedCaptionDisplay.enabled = saved.enabled;
      }
      if (typeof saved.trackLanguage === "string") {
        this._savedCaptionDisplay.trackLanguage = saved.trackLanguage;
      }
      if (typeof saved.trackIndex === "number" && Number.isFinite(saved.trackIndex)) {
        this._savedCaptionDisplay.trackIndex = saved.trackIndex;
      }
      if (Object.keys(this._savedCaptionDisplay).length === 0) {
        this._savedCaptionDisplay = null;
      }
    }
  }
  saveCaptionPreferences() {
    const trackIndex = this.currentTrack != null ? this.tracks.findIndex((t) => t === this.currentTrack) : void 0;
    const trackLanguage = this.currentTrack?.language;
    this.storage.saveCaptionPreferences({
      fontSize: this.player.options.captionsFontSize,
      fontFamily: this.player.options.captionsFontFamily,
      color: this.player.options.captionsColor,
      backgroundColor: this.player.options.captionsBackgroundColor,
      opacity: this.player.options.captionsOpacity,
      enabled: this.player.state.captionsEnabled,
      ...typeof trackLanguage === "string" && trackLanguage ? { trackLanguage } : {},
      ...typeof trackIndex === "number" && trackIndex >= 0 ? { trackIndex } : {}
    });
  }
  applySavedCaptionDisplayState() {
    if (this._appliedSavedCaptionDisplay || !this._hasSavedCaptionDisplayPreference()) {
      return;
    }
    const saved = this._savedCaptionDisplay;
    if (!saved || typeof saved.enabled !== "boolean") {
      return;
    }
    if (!saved.enabled) {
      this._appliedSavedCaptionDisplay = true;
      this.disable();
      return;
    }
    if (this.tracks.length === 0) {
      return;
    }
    this._appliedSavedCaptionDisplay = true;
    let index = typeof saved.trackIndex === "number" ? saved.trackIndex : -1;
    if (typeof saved.trackLanguage === "string" && saved.trackLanguage) {
      const byLanguage = this.tracks.findIndex((t) => t.language === saved.trackLanguage);
      if (byLanguage >= 0) {
        index = byLanguage;
      }
    }
    if (index < 0 || index >= this.tracks.length) {
      index = 0;
    }
    this.enable(index);
  }
  init() {
    this.createElement();
    this.loadTracks();
    this.attachEvents();
    if (this._hasSavedCaptionDisplayPreference()) {
      this.applySavedCaptionDisplayState();
    } else if (this.player.options.captionsDefault && this.tracks.length > 0 && !this.currentTrack) {
      this.enable();
    }
  }
  createElement() {
    this.element = DOMUtils.createElement("div", {
      className: `${this.player.options.classPrefix}-captions`,
      attributes: {
        role: "region",
        "aria-label": numberedRegionLabel(this.player, this.player.i18n.t("player.captions")),
        "aria-live": "polite"
      }
    });
    this.updateStyles();
    const target = this.player.videoWrapper || this.player.container;
    target.appendChild(this.element);
  }
  loadTracks() {
    const textTracks = this.player.element.textTracks;
    let defaultTrackIndex = -1;
    const seen = /* @__PURE__ */ new Map();
    for (let i = 0; i < textTracks.length; i++) {
      const track = textTracks[i];
      if (!track) continue;
      if ((track.kind === "subtitles" || track.kind === "captions") && !track._vidplyStale) {
        track.mode = "hidden";
        const dedupeKey = `${track.language}|${track.label}`;
        const existing = seen.get(dedupeKey);
        if (existing) {
          existing.alternatives.push(track);
          continue;
        }
        const trackElement = this.player.findTrackElement(track);
        const isDefault = trackElement ? trackElement.hasAttribute("default") : false;
        const entry = {
          track,
          language: track.language,
          label: deriveTrackLabel(track.label, track.language, this.player.i18n),
          kind: track.kind,
          index: i,
          isDefault,
          alternatives: []
        };
        this.tracks.push(entry);
        seen.set(dedupeKey, entry);
        if (isDefault) {
          defaultTrackIndex = this.tracks.length - 1;
        }
      }
    }
    if (defaultTrackIndex >= 0 && !this._hasSavedCaptionDisplayPreference()) {
      requestAnimationFrame(() => {
        this.enable(defaultTrackIndex);
      });
    }
    void this.loadEmbedCaptionTracks();
  }
  hasSidecarCaptionTracks() {
    for (let i = 0; i < this.player.element.textTracks.length; i++) {
      const tt = this.player.element.textTracks[i];
      if (tt && (tt.kind === "captions" || tt.kind === "subtitles")) {
        return true;
      }
    }
    const trackEls = this.player.element.querySelectorAll(
      'track[kind="captions"], track[kind="subtitles"]'
    );
    return trackEls.length > 0;
  }
  async loadEmbedCaptionTracks() {
    const renderer = this.player.renderer;
    if (!renderer?.getEmbedCaptionTracks) {
      return;
    }
    if (renderer.rendererType === "youtube" && this.hasSidecarCaptionTracks()) {
      return;
    }
    const embedTracks = await Promise.resolve(renderer.getEmbedCaptionTracks());
    if (!embedTracks.length) {
      return;
    }
    let added = 0;
    for (const embedTrack of embedTracks) {
      if (this.tracks.some((t) => t.embedCaptionId === embedTrack.id)) {
        continue;
      }
      this.tracks.push({
        track: null,
        embedCaptionId: embedTrack.id,
        language: embedTrack.language,
        label: embedTrack.label,
        kind: "captions",
        index: this.tracks.length,
        isDefault: false,
        alternatives: []
      });
      added += 1;
    }
    if (added > 0) {
      this.player.controlBar?.syncCaptionControlsFromTracks();
    }
    if (!this._appliedSavedCaptionDisplay) {
      this.applySavedCaptionDisplayState();
    }
    return added;
  }
  /**
   * Sync hls.js subtitle rendition to match the given language.
   * Matches by lang, language, or falls back to name/label.
   */
  _syncHlsSubtitleTrack(targetLang, targetLabel) {
    const renderer = this.player.renderer;
    if (!renderer?.hls || !renderer.hls.subtitleTracks?.length) return;
    const tracks = renderer.hls.subtitleTracks;
    const normalizedTarget = targetLang.trim();
    let hlsIndex = normalizedTarget !== "" ? tracks.findIndex((t) => {
      const tLang = (t.lang || t.language || "").trim();
      return tLang === normalizedTarget || tLang !== "" && (tLang.startsWith(normalizedTarget) || normalizedTarget.startsWith(tLang));
    }) : -1;
    if (hlsIndex < 0 && targetLabel) {
      hlsIndex = tracks.findIndex((t) => t.name === targetLabel);
    }
    if (hlsIndex < 0 && tracks.length > 0) {
      const defaultIndex = tracks.findIndex((t) => t.default);
      hlsIndex = defaultIndex >= 0 ? defaultIndex : 0;
    }
    if (hlsIndex >= 0 && renderer.hls.subtitleTrack !== hlsIndex) {
      renderer.hls.subtitleTrack = hlsIndex;
      this.player.log(
        `HLS subtitle track set to index ${hlsIndex} (${targetLang || targetLabel || "default"})`,
        "info"
      );
    }
  }
  attachEvents() {
    this.player.on("timeupdate", () => {
      this.updateCaptions();
    });
    this.player.on("textcuesupdate", () => {
      this.updateCaptions();
    });
    this.player.on("captionschange", () => {
      this.updateStyles();
    });
    this.debouncedPositionCaptions = debounce(() => {
      this.positionCaptionsOnMobile();
    }, 150);
    window.addEventListener("resize", this.debouncedPositionCaptions, {
      signal: this.player.lifecycleSignal
    });
    this.player.on("enterfullscreen", () => {
      rafWithTimeout(() => this.positionCaptionsOnMobile(), 100);
    });
    this.player.on("exitfullscreen", () => {
      rafWithTimeout(() => this.positionCaptionsOnMobile(), 100);
    });
  }
  enable(trackIndex = 0) {
    if (this.tracks.length === 0) {
      return;
    }
    this._cleanupTrackListeners();
    const selectedTrack = this.tracks[trackIndex];
    if (selectedTrack?.embedCaptionId && this.player.renderer?.setEmbedCaptionTrack) {
      this.currentTrack = selectedTrack;
      this.player.state.captionsEnabled = true;
      if (selectedTrack.language) {
        this.element.setAttribute("lang", selectedTrack.language);
      }
      void Promise.resolve(
        this.player.renderer.setEmbedCaptionTrack(selectedTrack.embedCaptionId)
      ).then(() => {
        this.saveCaptionPreferences();
        this.player.emit("captionsenabled", selectedTrack);
      });
      return;
    }
    if (selectedTrack && selectedTrack.track) {
      selectedTrack.track.mode = "hidden";
      this.currentTrack = selectedTrack;
      this.player.state.captionsEnabled = true;
      if (selectedTrack.language) {
        this.element.setAttribute("lang", selectedTrack.language);
      }
      const cueChangeHandler = () => {
        this.updateCaptions();
      };
      this.cueChangeHandler = cueChangeHandler;
      selectedTrack.track.addEventListener("cuechange", cueChangeHandler);
      if (selectedTrack.alternatives && selectedTrack.alternatives.length > 0) {
        const altCueChangeHandler = () => {
          if (this.currentTrack !== selectedTrack) return;
          const activeTrack = selectedTrack.track;
          if (!activeTrack) return;
          for (const alt of selectedTrack.alternatives) {
            if (alt.activeCues && alt.activeCues.length > 0) {
              this.player.log(
                `Switching to alternative caption track for "${selectedTrack.label}"`,
                "info"
              );
              activeTrack.removeEventListener("cuechange", cueChangeHandler);
              selectedTrack.alternatives.forEach(
                (a) => a.removeEventListener("cuechange", altCueChangeHandler)
              );
              selectedTrack.track = alt;
              selectedTrack.track.addEventListener("cuechange", cueChangeHandler);
              this._altCueChangeHandler = null;
              this.updateCaptions();
              return;
            }
          }
        };
        this._altCueChangeHandler = altCueChangeHandler;
        selectedTrack.alternatives.forEach((alt) => {
          alt.mode = "hidden";
          alt.addEventListener("cuechange", altCueChangeHandler);
        });
      }
      const trackElement = this.player.findTrackElement(selectedTrack.track);
      const ensureTrackReady = () => {
        if (trackElement && trackElement.readyState < 2) {
          const onTrackLoad = () => {
            trackElement.removeEventListener("load", onTrackLoad);
            trackElement.removeEventListener("error", onTrackLoad);
            requestAnimationFrame(() => {
              if (this.currentTrack && this.currentTrack.track === selectedTrack.track) {
                this.updateCaptions();
              }
            });
          };
          trackElement.addEventListener("load", onTrackLoad, { once: true });
          trackElement.addEventListener("error", onTrackLoad, { once: true });
        } else {
          requestAnimationFrame(() => {
            if (this.currentTrack && this.currentTrack.track === selectedTrack.track) {
              this.updateCaptions();
            }
          });
        }
      };
      requestAnimationFrame(() => {
        if (this.currentTrack && this.currentTrack.track === selectedTrack.track) {
          ensureTrackReady();
        }
      });
      this._syncHlsSubtitleTrack(selectedTrack.language, selectedTrack.label);
      this.saveCaptionPreferences();
      this.player.emit("captionsenabled", selectedTrack);
    }
  }
  _cleanupTrackListeners() {
    if (this.currentTrack?.embedCaptionId && this.player.renderer?.setEmbedCaptionTrack) {
      void Promise.resolve(this.player.renderer.setEmbedCaptionTrack(null));
    }
    if (this.currentTrack && this.currentTrack.track) {
      const cueChangeHandler = this.cueChangeHandler;
      if (cueChangeHandler) {
        this.currentTrack.track.removeEventListener("cuechange", cueChangeHandler);
      }
      const altCueChangeHandler = this._altCueChangeHandler;
      if (altCueChangeHandler && this.currentTrack.alternatives) {
        this.currentTrack.alternatives.forEach((alt) => {
          alt.removeEventListener("cuechange", altCueChangeHandler);
        });
      }
      this.currentTrack.track.mode = "hidden";
    }
    this._altCueChangeHandler = null;
  }
  disable() {
    this._cleanupTrackListeners();
    this.currentTrack = null;
    this.element.style.display = "none";
    this.element.replaceChildren();
    this.element.removeAttribute("lang");
    this.currentCue = null;
    this.player.state.captionsEnabled = false;
    this.saveCaptionPreferences();
    this.player.emit("captionsdisabled");
  }
  updateCaptions() {
    if (!this.currentTrack || !this.currentTrack.track) {
      return;
    }
    if (this.player.renderer?.handlesOwnCaptions?.()) {
      return;
    }
    if (this.currentTrack.track.mode === "disabled") {
      this.currentTrack.track.mode = "hidden";
    }
    if (this.currentTrack.track.mode === "showing") {
      this.currentTrack.track.mode = "hidden";
    }
    const activeCues = this.resolveActiveCues(this.currentTrack.track);
    if (!activeCues) {
      if (this.currentTrack.track.cues && this.currentTrack.track.cues.length > 0) {
        if (this.currentCue) {
          this.element.replaceChildren();
          this.element.style.display = "none";
          this.currentCue = null;
        }
      }
      return;
    }
    const isAudioPlayer = this.player.element.tagName.toLowerCase() === "audio";
    if (activeCues.length > 0) {
      const cue = activeCues[0];
      if (this.currentCue !== cue) {
        this.currentCue = cue;
        const rawText = cue.text || "";
        if (!rawText.trim()) {
          return;
        }
        const fragment = DOMUtils.renderVTTToDOM(rawText);
        if (isAudioPlayer) {
          const existingCues = this.element.querySelectorAll(
            `.${this.player.options.classPrefix}-caption-cue`
          );
          existingCues.forEach(
            (el) => el.classList.remove(`${this.player.options.classPrefix}-caption-active`)
          );
          const cueId = `cue-${cue.startTime}-${cue.endTime}`;
          let cueElement = this.element.querySelector(`[data-cue-id="${cueId}"]`);
          if (!cueElement) {
            cueElement = document.createElement("div");
            cueElement.className = `${this.player.options.classPrefix}-caption-cue`;
            cueElement.setAttribute("data-cue-id", cueId);
            cueElement.replaceChildren(fragment);
            this.element.appendChild(cueElement);
          } else {
            cueElement.replaceChildren(fragment);
          }
          cueElement.classList.add(`${this.player.options.classPrefix}-caption-active`);
          requestAnimationFrame(() => {
            if (cueElement) {
              cueElement.scrollIntoView(reducedMotionScrollOptions("center"));
            }
          });
        } else {
          this.element.replaceChildren(fragment);
        }
        this.element.style.display = "block";
        this.positionCaptionsOnMobile();
        this.player.emit("captionchange", cue);
      }
    } else if (this.currentCue) {
      if (!isAudioPlayer) {
        this.element.replaceChildren();
        this.element.style.display = "none";
      }
      this.currentCue = null;
    }
  }
  /**
   * YouTube/Vimeo/SoundCloud play inside an iframe: the `<video>`/`<audio>`
   * element holding sidecar `<track>`s never advances, so the browser's
   * `activeCues` stay pinned to 0 s. Match cues against the player clock.
   */
  resolveActiveCues(track) {
    if (!EMBED_CLOCK_RENDERERS.has(this.player.renderer?.rendererType ?? "")) {
      return track.activeCues;
    }
    if (!track.cues) {
      return null;
    }
    const time = this.player.state.currentTime;
    const active = [];
    for (let i = 0; i < track.cues.length; i++) {
      const cue = track.cues[i];
      if (cue && cue.startTime <= time && time < cue.endTime) {
        active.push(cue);
      }
    }
    return active;
  }
  positionCaptionsOnMobile() {
    if (!this.element || this.element.style.display === "none") {
      return;
    }
    const isFullscreen = this.player.state?.fullscreen || false;
    const mobile = isMobile();
    if (!mobile && !isFullscreen) {
      this.element.style.bottom = "";
      return;
    }
    const controls = this.player.controlBar?.element;
    if (!controls) {
      return;
    }
    requestAnimationFrame(() => {
      if (!this.element || this.element.style.display === "none") {
        return;
      }
      const controlsRect = controls.getBoundingClientRect();
      if (!this.player.videoWrapper) return;
      const wrapperRect = this.player.videoWrapper.getBoundingClientRect();
      const bottomOffset = wrapperRect.bottom - controlsRect.top + 16;
      this.element.style.bottom = `${bottomOffset}px`;
      if (this.player.options.debug) {
        console.log("[VidPly] Caption position:", {
          mobile,
          isFullscreen,
          controlsHeight: controlsRect.height,
          bottomOffset: `${bottomOffset}px`
        });
      }
    });
  }
  // VTT formatting is parsed via DOMUtils.renderVTTToDOM() which returns
  // a DocumentFragment built with createElement / createTextNode. The
  // previous regex-based parseVTTFormatting helper was removed because
  // it produced strings that were assigned to `innerHTML`, which is
  // unsafe for cue text from third-party WebVTT sources.
  updateStyles() {
    if (!this.element) return;
    const options = this.player.options;
    this.element.style.fontSize = options.captionsFontSize;
    this.element.style.fontFamily = options.captionsFontFamily;
    this.element.style.color = options.captionsColor;
    this.element.style.backgroundColor = this.hexToRgba(
      options.captionsBackgroundColor,
      options.captionsOpacity
    );
  }
  hexToRgba(hex, alpha) {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    if (result && result[1] && result[2] && result[3]) {
      return `rgba(${parseInt(result[1], 16)}, ${parseInt(result[2], 16)}, ${parseInt(result[3], 16)}, ${alpha})`;
    }
    return hex;
  }
  setCaptionStyle(property, value) {
    switch (property) {
      case "fontSize":
        this.player.options.captionsFontSize = String(value);
        break;
      case "fontFamily":
        this.player.options.captionsFontFamily = String(value);
        break;
      case "color":
        this.player.options.captionsColor = String(value);
        break;
      case "backgroundColor":
        this.player.options.captionsBackgroundColor = String(value);
        break;
      case "opacity":
        this.player.options.captionsOpacity = Number(value);
        break;
    }
    this.updateStyles();
    this.saveCaptionPreferences();
    this.player.emit("captionschange");
  }
  getAvailableTracks() {
    return this.tracks.map((t, index) => ({
      index,
      language: t.language,
      label: t.label || t.language,
      kind: t.kind
    }));
  }
  /**
   * Refresh tracks list - useful when HLS adds subtitle tracks dynamically
   */
  async refreshTracks() {
    const currentLanguage = this.currentTrack?.language;
    const wasEnabled = this.player.state.captionsEnabled;
    if (this.currentTrack) {
      this.disable();
    }
    this.tracks = [];
    this.loadTracks();
    await this.loadEmbedCaptionTracks();
    this.player.controlBar?.syncCaptionControlsFromTracks();
    this.player.log(`Caption tracks refreshed, found ${this.tracks.length} tracks`, "info");
    if (wasEnabled && currentLanguage && this.tracks.length > 0) {
      const matchingIndex = this.tracks.findIndex((t) => t.language === currentLanguage);
      if (matchingIndex >= 0) {
        this.enable(matchingIndex);
      }
    } else if (!wasEnabled && this.player.options.captionsDefault && this.tracks.length > 0) {
      this.enable(0);
    }
    return this.tracks.length;
  }
  switchTrack(trackIndex) {
    if (trackIndex >= 0 && trackIndex < this.tracks.length) {
      this.disable();
      this.enable(trackIndex);
    }
  }
  destroy() {
    this.disable();
    if (this.element && this.element.parentNode) {
      this.element.parentNode.removeChild(this.element);
    }
  }
};

export {
  numberedRegionLabel,
  CaptionManager
};
//# sourceMappingURL=vidply.chunk-VM2RHQUX.js.map
