/*!
 * VidPly v1.2.34 - Universal, Accessible Video Player
 * (c) 2027 Matthias Peltzer
 * Released under GPL-2.0-or-later License
 */
import {
  DraggablePanel,
  createLabeledSelect,
  createMenuItem,
  preventDragOnElement
} from "./vidply.chunk-NG33KZHO.js";
import {
  DraggableResizable
} from "./vidply.chunk-X7BMWDTD.js";
import {
  TimeUtils
} from "./vidply.chunk-XYRUMNSC.js";
import {
  createIconElement
} from "./vidply.chunk-IRUAA6WG.js";
import {
  focusElement,
  setContainerChildrenInert
} from "./vidply.chunk-YXPHT23K.js";
import {
  StorageManager,
  deriveTrackLabel
} from "./vidply.chunk-A2UV4A6Z.js";
import {
  DOMUtils
} from "./vidply.chunk-SS5VL2YS.js";
import "./vidply.chunk-H2BS5H4N.js";

// src/controls/TranscriptManager.ts
var TranscriptManager = class _TranscriptManager {
  /** Live HLS re-publishes the same subtitle line within ~6s segment overlap. */
  static LIVE_TRANSCRIPT_DEDUPE_WINDOW_SEC = 30;
  player;
  _cueUpdateTimeout;
  _liveSyncTimer = null;
  autoscrollCheckbox = null;
  autoscrollEnabled;
  availableTranscriptLanguages;
  currentActiveEntry;
  currentTranscriptLanguage;
  customKeyHandler = null;
  /** Elements marked inert while the floating transcript dialog is open. */
  inertedElements = [];
  previouslyFocused = null;
  /**
   * True once the style-dialog's outside-click listener has been
   * attached. The settings-menu's outside-click listener is now
   * owned by {@link DraggablePanel} and tracked there; this flag
   * covers the dialog half of the shared `handlers.documentClick`.
   */
  documentClickHandlerAdded = false;
  draggableResizable;
  handlers = {};
  headerLeft = null;
  isVisible;
  languageLabel;
  languageSelector;
  languageSelectorHandler;
  languageSelectorWrapper = null;
  liveRegion;
  settingsButton;
  showTimestamps;
  showTimestampsButton = null;
  showTimestampsText = null;
  storage;
  styleDialog;
  styleDialogJustOpened;
  styleDialogVisible;
  timeouts;
  transcriptContent = null;
  transcriptEntries;
  transcriptHeader = null;
  transcriptResizeHandles;
  transcriptStyle;
  transcriptWindow;
  _dashActiveLang;
  _vttCache;
  /**
   * Owns the settings-menu DOM scaffold, its outside-click
   * dismissal, keyboard navigation, viewport-aware positioning,
   * and the drag-mode / resize-mode toggle items. Instantiated
   * lazily once the header is built in {@link createTranscriptHeader}.
   */
  _panel = null;
  // Back-compat getters for panel-owned state. External callers and
  // internal reads (e.g. `this.settingsMenuVisible` inside other
  // transcript methods) keep reading the same properties; the
  // setters are no-ops because the panel is now the authoritative
  // owner of those values.
  get settingsMenu() {
    return this._panel?.settingsMenu ?? null;
  }
  set settingsMenu(_v) {
  }
  get settingsMenuVisible() {
    return this._panel?.settingsMenuVisible ?? false;
  }
  set settingsMenuVisible(_v) {
  }
  get settingsMenuJustOpened() {
    return this._panel?.justOpened ?? false;
  }
  set settingsMenuJustOpened(_v) {
  }
  get dragOptionButton() {
    return this._panel?.dragOptionButton ?? null;
  }
  get dragOptionText() {
    return this._panel?.dragOptionText ?? null;
  }
  get resizeOptionButton() {
    return this._panel?.resizeOptionButton ?? null;
  }
  get resizeOptionText() {
    return this._panel?.resizeOptionText ?? null;
  }
  constructor(player) {
    this.player = player;
    this.transcriptWindow = null;
    this.transcriptEntries = [];
    this.currentActiveEntry = null;
    this.isVisible = false;
    this.storage = new StorageManager("vidply");
    this.draggableResizable = null;
    this.settingsButton = null;
    this.transcriptResizeHandles = [];
    this.liveRegion = null;
    this.styleDialog = null;
    this.styleDialogVisible = false;
    this.styleDialogJustOpened = false;
    this.languageSelector = null;
    this.languageLabel = null;
    this.currentTranscriptLanguage = null;
    this.availableTranscriptLanguages = [];
    this.languageSelectorHandler = null;
    const savedPreferences = this.storage.getTranscriptPreferences();
    this.autoscrollEnabled = typeof savedPreferences?.autoscroll === "boolean" ? savedPreferences.autoscroll : true;
    this.showTimestamps = typeof savedPreferences?.showTimestamps === "boolean" ? savedPreferences.showTimestamps : false;
    const savedFontSize = typeof savedPreferences?.fontSize === "string" ? savedPreferences.fontSize : void 0;
    const savedFontFamily = typeof savedPreferences?.fontFamily === "string" ? savedPreferences.fontFamily : void 0;
    const savedColor = typeof savedPreferences?.color === "string" ? savedPreferences.color : void 0;
    const savedBackgroundColor = typeof savedPreferences?.backgroundColor === "string" ? savedPreferences.backgroundColor : void 0;
    const savedOpacity = typeof savedPreferences?.opacity === "number" ? savedPreferences.opacity : void 0;
    const optFontSize = typeof this.player.options.transcriptFontSize === "string" ? this.player.options.transcriptFontSize : void 0;
    const optFontFamily = typeof this.player.options.transcriptFontFamily === "string" ? this.player.options.transcriptFontFamily : void 0;
    const optColor = typeof this.player.options.transcriptColor === "string" ? this.player.options.transcriptColor : void 0;
    const optBackgroundColor = typeof this.player.options.transcriptBackgroundColor === "string" ? this.player.options.transcriptBackgroundColor : void 0;
    const optOpacity = typeof this.player.options.transcriptOpacity === "number" ? this.player.options.transcriptOpacity : void 0;
    this.transcriptStyle = {
      fontSize: savedFontSize || optFontSize || "100%",
      fontFamily: savedFontFamily || optFontFamily || "sans-serif",
      color: savedColor || optColor || "#ffffff",
      backgroundColor: savedBackgroundColor || optBackgroundColor || "#1e1e1e",
      opacity: savedOpacity ?? optOpacity ?? 0.98
    };
    this.handlers = {
      timeupdate: () => this.updateActiveEntry(),
      seeked: () => this.updateActiveEntry(),
      audiodescriptionenabled: () => {
        if (this.isVisible) {
          this.loadTranscriptData();
        }
      },
      audiodescriptiondisabled: () => {
        if (this.isVisible) {
          this.loadTranscriptData();
        }
      },
      textcuesupdate: null,
      resize: null,
      settingsClick: null,
      settingsKeydown: null,
      documentClick: null,
      styleDialogKeydown: null,
      floatingchange: null,
      livechange: null
    };
    this._cueUpdateTimeout = null;
    this._dashActiveLang = null;
    this._vttCache = /* @__PURE__ */ new Map();
    this.timeouts = /* @__PURE__ */ new Set();
    this.init();
  }
  init() {
    this.player.on("timeupdate", this.handlers.timeupdate);
    this.player.on("seeked", this.handlers.seeked);
    this.player.on("audiodescriptionenabled", this.handlers.audiodescriptionenabled);
    this.player.on("audiodescriptiondisabled", this.handlers.audiodescriptiondisabled);
    this.handlers.textcuesupdate = () => {
      if (!this.isVisible) return;
      if (this.currentTranscriptLanguage && this._vttCache.has(this.currentTranscriptLanguage) && !this._isLiveTranscriptSource()) {
        const cached = this._vttCache.get(this.currentTranscriptLanguage);
        const track = this._resolveCaptionTrackForTranscript(
          this.player.textTracks
        );
        const trackCueCount = track?.cues?.length ?? 0;
        if (cached && (trackCueCount === 0 || cached.length >= trackCueCount)) {
          return;
        }
        this._vttCache.delete(this.currentTranscriptLanguage);
      }
      if (this._cueUpdateTimeout) {
        this.clearManagedTimeout(this._cueUpdateTimeout);
      }
      this._cueUpdateTimeout = this.setManagedTimeout(() => {
        this._cueUpdateTimeout = null;
        if (this._isLiveTranscriptSource()) {
          this._syncLiveTranscriptCues();
          return;
        }
        this.loadTranscriptData();
      }, 400);
    };
    this.player.on("textcuesupdate", this.handlers.textcuesupdate);
    this.handlers.livechange = (isLive) => {
      if (!this.isVisible) {
        return;
      }
      if (isLive) {
        this._startLiveTranscriptSync();
        return;
      }
      this._stopLiveTranscriptSync();
      if (this.currentTranscriptLanguage) {
        this._vttCache.delete(this.currentTranscriptLanguage);
      }
      this.loadTranscriptData();
    };
    this.player.on("livechange", this.handlers.livechange);
    this.player.on("fullscreenchange", () => {
      if (this.isVisible) {
        const isMobile = window.innerWidth < 768;
        if (isMobile) {
          this.setupDragAndDrop();
        }
        if (!this.draggableResizable || !this.draggableResizable.manuallyPositioned) {
          this.setManagedTimeout(() => this.positionTranscript(), 100);
        }
      }
    });
    this.handlers.floatingchange = (state) => {
      if (state && this.isVisible) {
        this.hideTranscript();
      }
    };
    this.player.on("floatingchange", this.handlers.floatingchange);
  }
  /**
   * For streaming renderers (DASH), tell the renderer to activate the text
   * track for `lang` so dash.js starts downloading subtitle segments and
   * populating cues.  Skips the call if the language is already active.
   */
  _requestStreamingTrack(lang) {
    if (!lang) return;
    const renderer = this.player.renderer;
    if (renderer?.isStreaming && typeof renderer.activateTextTrackForLanguage === "function") {
      if (this._dashActiveLang !== lang) {
        this._dashActiveLang = lang;
        renderer.activateTextTrackForLanguage(lang);
      }
    }
  }
  /**
   * Toggle transcript window visibility
   */
  toggleTranscript() {
    if (this.isVisible) {
      this.hideTranscript();
    } else {
      this.showTranscript();
    }
  }
  /**
   * Show transcript window
   */
  showTranscript() {
    if (this.player.state?.floating) {
      return;
    }
    this.previouslyFocused = document.activeElement;
    this.player.invalidateTrackCache();
    if (this.transcriptWindow) {
      this.transcriptWindow.style.display = "flex";
      this.isVisible = true;
      this.loadTranscriptData();
      this._requestStreamingTrack(this.currentTranscriptLanguage);
      this.updateLanguageSelector();
      if (this.player.controlBar && typeof this.player.controlBar.updateTranscriptButton === "function") {
        this.player.controlBar.updateTranscriptButton();
      }
      if (!this.draggableResizable || !this.draggableResizable.manuallyPositioned) {
        this.setManagedTimeout(() => this.positionTranscript(), 0);
      } else {
        this.updateTranscriptModalState();
      }
      focusElement(this.settingsButton, { delay: 150 });
      this._startLiveTranscriptSync();
      return;
    }
    this.createTranscriptWindow();
    this.loadTranscriptData();
    this._requestStreamingTrack(this.currentTranscriptLanguage);
    const transcriptWindow = this.transcriptWindow;
    if (transcriptWindow) {
      transcriptWindow.style.display = "flex";
      if (!this.draggableResizable || !this.draggableResizable.manuallyPositioned) {
        this.setManagedTimeout(() => this.positionTranscript(), 0);
      } else {
        this.updateTranscriptModalState();
      }
      focusElement(this.settingsButton, { delay: 150 });
    }
    this.isVisible = true;
    this._startLiveTranscriptSync();
  }
  /**
   * Hide transcript window
   */
  hideTranscript({ focusButton = false } = {}) {
    this._stopLiveTranscriptSync();
    if (this.transcriptWindow) {
      this.transcriptWindow.style.display = "none";
      this.isVisible = false;
      this.updateTranscriptModalState();
    }
    if (this.draggableResizable && this.draggableResizable.pointerResizeMode) {
      this.draggableResizable.disablePointerResizeMode();
      this.updateResizeOptionState();
    }
    this.hideResizeModeIndicator();
    this.announceLive("");
    if (this.player.controlBar && typeof this.player.controlBar.updateTranscriptButton === "function") {
      this.player.controlBar.updateTranscriptButton();
    }
    if (focusButton) {
      const transcriptButton = this.player.controlBar?.controls?.transcript;
      if (transcriptButton && typeof transcriptButton.focus === "function") {
        transcriptButton.focus({ preventScroll: true });
      }
    }
  }
  /**
   * Create the transcript window UI
   */
  createTranscriptWindow() {
    this.transcriptWindow = DOMUtils.createElement("div", {
      className: `${this.player.options.classPrefix}-transcript-window`,
      attributes: {
        role: "dialog",
        "aria-label": this.player.i18n.t("transcript.ariaLabel"),
        "aria-modal": "false",
        tabindex: "-1"
      }
    });
    this.transcriptHeader = DOMUtils.createElement("div", {
      className: `${this.player.options.classPrefix}-transcript-header`,
      attributes: {
        tabindex: "0"
      }
    });
    this.headerLeft = DOMUtils.createElement("div", {
      className: `${this.player.options.classPrefix}-transcript-header-left`
    });
    const settingsAriaLabel = this.player.i18n.t("transcript.settingsMenu");
    this.settingsButton = DOMUtils.createElement("button", {
      className: `${this.player.options.classPrefix}-transcript-settings`,
      attributes: {
        type: "button",
        "aria-label": settingsAriaLabel,
        "aria-expanded": "false"
      }
    });
    this.settingsButton.appendChild(createIconElement("settings"));
    DOMUtils.attachTooltip(this.settingsButton, settingsAriaLabel, this.player.options.classPrefix);
    this._panel = new DraggablePanel({
      player: this.player,
      namespace: "transcript",
      settingsButton: this.settingsButton,
      getDraggable: () => this.draggableResizable,
      i18nKeys: {
        enableDrag: "transcript.enableDragMode",
        disableDrag: "transcript.disableDragMode",
        enableDragAria: "transcript.enableDragModeAria",
        disableDragAria: "transcript.disableDragModeAria",
        enableResize: "transcript.enableResizeMode",
        disableResize: "transcript.disableResizeMode",
        enableResizeAria: "transcript.enableResizeModeAria",
        disableResizeAria: "transcript.disableResizeModeAria",
        closeMenu: "transcript.closeMenu"
      },
      menuAlign: "left",
      getMenuParent: () => this.headerLeft ?? this.transcriptHeader ?? this.transcriptWindow,
      // The transcript window itself is the anchor for the mode badge
      // so it sits above the panel regardless of where the settings
      // menu was opened from. The default class name is derived from
      // the namespace → `{classPrefix}-transcript-mode-badge`.
      getBadgeHost: () => this.transcriptWindow,
      onDragItemClick: (panel) => {
        this.toggleKeyboardDragMode();
        panel.hide();
      },
      onResizeItemClick: (panel) => {
        const enabled = this.toggleResizeMode({ focus: false });
        if (enabled) {
          panel.hide({ focusButton: false });
          setTimeout(() => {
            this.transcriptWindow?.focus({ preventScroll: true });
          }, 20);
        } else {
          panel.hide({ focusButton: true });
        }
      },
      buildExtraItems: ({ menu, itemClass, classPrefix, stripInlineTooltip }) => {
        const styleOption = createMenuItem({
          i18n: this.player.i18n,
          classPrefix,
          itemClass,
          icon: "settings",
          label: "transcript.styleTranscript",
          onClick: (e) => {
            e.preventDefault();
            e.stopPropagation();
            this._panel?.hide();
            setTimeout(() => {
              this.showStyleDialog();
            }, 50);
          }
        });
        stripInlineTooltip(styleOption);
        menu.appendChild(styleOption);
        const timestampsOption = createMenuItem({
          i18n: this.player.i18n,
          classPrefix,
          itemClass,
          icon: "clock",
          label: "transcript.showTimestamps",
          hasTextClass: true,
          onClick: () => {
            this.toggleShowTimestamps();
          }
        });
        timestampsOption.setAttribute("role", "switch");
        timestampsOption.setAttribute("aria-checked", this.showTimestamps ? "true" : "false");
        stripInlineTooltip(timestampsOption);
        this.showTimestampsButton = timestampsOption;
        this.showTimestampsText = timestampsOption.querySelector(`.${classPrefix}-settings-text`);
        this.updateShowTimestampsState();
        menu.appendChild(timestampsOption);
      }
    });
    this.handlers.settingsClick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      this._panel?.markJustOpenedForClick();
      this._panel?.toggle();
    };
    this.settingsButton.addEventListener("click", this.handlers.settingsClick);
    this.handlers.settingsKeydown = (e) => {
      if (e.key === "d" || e.key === "D") {
        e.preventDefault();
        e.stopPropagation();
        this.toggleKeyboardDragMode();
      } else if (e.key === "r" || e.key === "R") {
        e.preventDefault();
        e.stopPropagation();
        this.toggleResizeMode();
      } else if (e.key === "Escape" && this.settingsMenuVisible) {
        e.preventDefault();
        e.stopPropagation();
        this.hideSettingsMenu();
      }
    };
    this.settingsButton.addEventListener("keydown", this.handlers.settingsKeydown);
    const title = DOMUtils.createElement("h3", {
      textContent: `${this.player.i18n.t("transcript.title")}. ${this.player.i18n.t("transcript.dragResizePrompt")}`
    });
    const autoscrollId = `${this.player.options.classPrefix}-transcript-autoscroll-${Date.now()}`;
    const autoscrollLabel = DOMUtils.createElement("label", {
      className: `${this.player.options.classPrefix}-transcript-autoscroll-label`,
      attributes: {
        for: autoscrollId
      }
    });
    this.autoscrollCheckbox = DOMUtils.createElement("input", {
      attributes: {
        id: autoscrollId,
        type: "checkbox"
      }
    });
    if (this.autoscrollEnabled) {
      this.autoscrollCheckbox.checked = true;
    }
    const autoscrollText = DOMUtils.createElement("span", {
      textContent: this.player.i18n.t("transcript.autoscroll"),
      className: `${this.player.options.classPrefix}-transcript-autoscroll-text`
    });
    autoscrollLabel.appendChild(this.autoscrollCheckbox);
    autoscrollLabel.appendChild(autoscrollText);
    this.autoscrollCheckbox.addEventListener("change", (e) => {
      this.autoscrollEnabled = e.target.checked;
      this.saveAutoscrollPreference();
    });
    preventDragOnElement(autoscrollLabel);
    this.transcriptHeader.appendChild(title);
    this.headerLeft.appendChild(this.settingsButton);
    this.headerLeft.appendChild(autoscrollLabel);
    const selectId = `${this.player.options.classPrefix}-transcript-language-select-${Date.now()}`;
    const { label: languageLabel, select: languageSelector } = createLabeledSelect({
      i18n: this.player.i18n,
      classPrefix: this.player.options.classPrefix,
      labelClass: `${this.player.options.classPrefix}-transcript-language-label`,
      selectClass: `${this.player.options.classPrefix}-transcript-language-select`,
      labelText: "settings.language",
      selectId,
      hidden: false
      // Don't hide individual elements, we'll hide the wrapper instead
    });
    this.languageLabel = languageLabel;
    this.languageSelector = languageSelector;
    const languageSelectorWrapper = DOMUtils.createElement("div", {
      className: `${this.player.options.classPrefix}-transcript-language-wrapper`,
      attributes: {
        style: "display: none;"
      }
    });
    languageSelectorWrapper.appendChild(languageLabel);
    languageSelectorWrapper.appendChild(languageSelector);
    this.languageSelectorWrapper = languageSelectorWrapper;
    preventDragOnElement(languageSelectorWrapper);
    if (this.headerLeft) {
      this.headerLeft.appendChild(languageSelectorWrapper);
    }
    const closeAriaLabel = this.player.i18n.t("transcript.close");
    const closeButton = DOMUtils.createElement("button", {
      className: `${this.player.options.classPrefix}-transcript-close`,
      attributes: {
        type: "button",
        "aria-label": closeAriaLabel
      }
    });
    closeButton.appendChild(createIconElement("close"));
    DOMUtils.attachTooltip(closeButton, closeAriaLabel, this.player.options.classPrefix);
    closeButton.addEventListener("click", () => this.hideTranscript({ focusButton: true }));
    this.transcriptHeader.appendChild(this.headerLeft);
    this.transcriptHeader.appendChild(closeButton);
    this.transcriptContent = DOMUtils.createElement("div", {
      className: `${this.player.options.classPrefix}-transcript-content`
    });
    this.transcriptWindow.appendChild(this.transcriptHeader);
    this.transcriptWindow.appendChild(this.transcriptContent);
    this.createResizeHandles();
    this.liveRegion = DOMUtils.createElement("div", {
      className: "vidply-sr-only",
      attributes: {
        "aria-live": "polite",
        "aria-atomic": "true"
      }
    });
    this.transcriptWindow.appendChild(this.liveRegion);
    this.player.container.appendChild(this.transcriptWindow);
    this.setupDragAndDrop();
    if (!this.draggableResizable || !this.draggableResizable.manuallyPositioned) {
      this.positionTranscript();
    }
    this.handlers.documentClick = (e) => {
      if (this.styleDialogJustOpened) {
        return;
      }
      const target = e.target;
      if (this.styleDialogVisible && this.styleDialog && target && !this.styleDialog.contains(target)) {
        this.hideStyleDialog();
      }
    };
    this.documentClickHandlerAdded = false;
    let resizeTimeout = null;
    this.handlers.resize = () => {
      if (resizeTimeout) {
        this.clearManagedTimeout(resizeTimeout);
      }
      resizeTimeout = this.setManagedTimeout(() => {
        if (!this.draggableResizable || !this.draggableResizable.manuallyPositioned) {
          this.positionTranscript();
        }
      }, 100);
    };
    window.addEventListener("resize", this.handlers.resize, {
      signal: this.player.lifecycleSignal
    });
  }
  createResizeHandles() {
    const transcriptWindow = this.transcriptWindow;
    if (!transcriptWindow) return;
    const directions = [
      "n",
      "s",
      "e",
      "w",
      "ne",
      "nw",
      "se",
      "sw"
    ];
    this.transcriptResizeHandles = directions.map((direction) => {
      const handle = DOMUtils.createElement("div", {
        className: `${this.player.options.classPrefix}-transcript-resize-handle ${this.player.options.classPrefix}-transcript-resize-${direction}`,
        attributes: {
          "data-direction": direction,
          "data-vidply-managed-resize": "true",
          "aria-label": this.player.i18n.t("player.resizeHandle", { direction }),
          "aria-hidden": "true"
        }
      });
      handle.style.display = "none";
      transcriptWindow.appendChild(handle);
      return handle;
    });
  }
  /**
   * Position transcript window next to video
   */
  positionTranscript() {
    const playerWithVideoWrapper = this.player;
    if (!this.transcriptWindow || !playerWithVideoWrapper.videoWrapper || !this.isVisible) return;
    if (this.draggableResizable && this.draggableResizable.manuallyPositioned) {
      return;
    }
    const isMobile = window.innerWidth < 768;
    const videoRect = playerWithVideoWrapper.videoWrapper.getBoundingClientRect();
    const isFullscreen = this.player.state.fullscreen;
    if (isMobile && !isFullscreen) {
      this.transcriptWindow.style.position = "relative";
      this.transcriptWindow.style.left = "0";
      this.transcriptWindow.style.right = "0";
      this.transcriptWindow.style.bottom = "auto";
      this.transcriptWindow.style.top = "auto";
      this.transcriptWindow.style.width = "100%";
      this.transcriptWindow.style.maxWidth = "100%";
      this.transcriptWindow.style.maxHeight = "300px";
      this.transcriptWindow.style.height = "auto";
      this.transcriptWindow.style.borderRadius = "0";
      this.transcriptWindow.style.transform = "none";
      this.transcriptWindow.style.border = "none";
      this.transcriptWindow.style.borderTop = "1px solid var(--vidply-border-light)";
      this.transcriptWindow.style.removeProperty("border-right");
      this.transcriptWindow.style.removeProperty("border-bottom");
      this.transcriptWindow.style.removeProperty("border-left");
      this.transcriptWindow.style.removeProperty("border-image");
      this.transcriptWindow.style.removeProperty("border-image-source");
      this.transcriptWindow.style.removeProperty("border-image-slice");
      this.transcriptWindow.style.removeProperty("border-image-width");
      this.transcriptWindow.style.removeProperty("border-image-outset");
      this.transcriptWindow.style.removeProperty("border-image-repeat");
      this.transcriptWindow.style.boxShadow = "none";
      if (this.transcriptHeader) {
        this.transcriptHeader.style.cursor = "default";
      }
      const videoWrapper = playerWithVideoWrapper.videoWrapper;
      if (videoWrapper && videoWrapper.parentNode && videoWrapper.nextSibling !== this.transcriptWindow) {
        videoWrapper.parentNode.insertBefore(this.transcriptWindow, videoWrapper.nextSibling);
      }
    } else if (isFullscreen) {
      this.transcriptWindow.style.position = "fixed";
      this.transcriptWindow.style.left = "auto";
      this.transcriptWindow.style.right = "20px";
      this.transcriptWindow.style.bottom = "80px";
      this.transcriptWindow.style.top = "auto";
      this.transcriptWindow.style.maxHeight = "calc(100vh - 180px)";
      this.transcriptWindow.style.height = "auto";
      const fullscreenMinWidth = 260;
      const fullscreenAvailable = Math.max(fullscreenMinWidth, window.innerWidth - 40);
      const fullscreenDesired = parseFloat(this.transcriptWindow.style.width) || 400;
      const fullscreenWidth = Math.max(
        fullscreenMinWidth,
        Math.min(fullscreenDesired, fullscreenAvailable)
      );
      this.transcriptWindow.style.width = `${fullscreenWidth}px`;
      this.transcriptWindow.style.maxWidth = "none";
      this.transcriptWindow.style.borderRadius = "8px";
      this.transcriptWindow.style.border = "1px solid var(--vidply-border)";
      this.transcriptWindow.style.removeProperty("border-top");
      this.transcriptWindow.style.removeProperty("border-right");
      this.transcriptWindow.style.removeProperty("border-bottom");
      this.transcriptWindow.style.removeProperty("border-left");
      this.transcriptWindow.style.removeProperty("border-image");
      this.transcriptWindow.style.removeProperty("border-image-source");
      this.transcriptWindow.style.removeProperty("border-image-slice");
      this.transcriptWindow.style.removeProperty("border-image-width");
      this.transcriptWindow.style.removeProperty("border-image-outset");
      this.transcriptWindow.style.removeProperty("border-image-repeat");
      if (this.transcriptHeader) {
        this.transcriptHeader.style.cursor = "move";
      }
      if (this.transcriptWindow.parentNode !== this.player.container) {
        this.player.container.appendChild(this.transcriptWindow);
      }
    } else {
      const transcriptWidth = parseFloat(this.transcriptWindow.style.width) || 400;
      const padding = 20;
      const minWidth = 260;
      const containerRect = this.player.container.getBoundingClientRect();
      const ensureContainerPositioned = () => {
        const computed = window.getComputedStyle(this.player.container);
        if (computed.position === "static") {
          this.player.container.style.position = "relative";
        }
      };
      ensureContainerPositioned();
      const availableWidth = window.innerWidth - videoRect.right - padding;
      const wouldBeCutOff = availableWidth < transcriptWidth;
      const hasMinimumSpace = availableWidth >= minWidth;
      const useOverlay = wouldBeCutOff || !hasMinimumSpace;
      if (!useOverlay) {
        const left = videoRect.right - containerRect.left + padding;
        const appliedWidth = Math.max(minWidth, Math.min(transcriptWidth, availableWidth));
        const appliedHeight = videoRect.height;
        this.transcriptWindow.style.position = "absolute";
        this.transcriptWindow.style.left = `${left}px`;
        this.transcriptWindow.style.right = "auto";
        this.transcriptWindow.style.bottom = "auto";
        this.transcriptWindow.style.top = "0";
        this.transcriptWindow.style.height = `${appliedHeight}px`;
        this.transcriptWindow.style.maxHeight = "none";
        this.transcriptWindow.style.width = `${appliedWidth}px`;
        this.transcriptWindow.style.maxWidth = "none";
        this.transcriptWindow.style.boxShadow = "";
      } else {
        const overlayMaxWidth = 320;
        const overlayMaxHeight = 280;
        const overlayWidth = Math.min(overlayMaxWidth, videoRect.width - 40);
        const overlayHeight = Math.min(overlayMaxHeight, videoRect.height - 120);
        const videoWrapperRect = playerWithVideoWrapper.videoWrapper.getBoundingClientRect();
        const controlsHeight = 70;
        const overlayActualHeight = Math.max(180, overlayHeight);
        const topPosition = videoWrapperRect.bottom - containerRect.top - controlsHeight - overlayActualHeight;
        const rightPosition = containerRect.right - videoWrapperRect.right + 12;
        this.transcriptWindow.style.position = "absolute";
        this.transcriptWindow.style.left = "auto";
        this.transcriptWindow.style.right = `${rightPosition}px`;
        this.transcriptWindow.style.top = `${topPosition}px`;
        this.transcriptWindow.style.bottom = "auto";
        this.transcriptWindow.style.width = `${Math.max(minWidth, overlayWidth)}px`;
        this.transcriptWindow.style.maxWidth = `${overlayMaxWidth}px`;
        this.transcriptWindow.style.height = `${overlayActualHeight}px`;
        this.transcriptWindow.style.maxHeight = `${overlayMaxHeight}px`;
        this.transcriptWindow.style.boxShadow = "0 4px 16px rgba(0, 0, 0, 0.6)";
      }
      this.transcriptWindow.style.borderRadius = "8px";
      this.transcriptWindow.style.border = "1px solid var(--vidply-border)";
      this.transcriptWindow.style.removeProperty("border-top");
      this.transcriptWindow.style.removeProperty("border-right");
      this.transcriptWindow.style.removeProperty("border-bottom");
      this.transcriptWindow.style.removeProperty("border-left");
      this.transcriptWindow.style.removeProperty("border-image");
      this.transcriptWindow.style.removeProperty("border-image-source");
      this.transcriptWindow.style.removeProperty("border-image-slice");
      this.transcriptWindow.style.removeProperty("border-image-width");
      this.transcriptWindow.style.removeProperty("border-image-outset");
      this.transcriptWindow.style.removeProperty("border-image-repeat");
      if (this.transcriptHeader) {
        this.transcriptHeader.style.cursor = "move";
      }
      if (this.transcriptWindow.parentNode !== this.player.container) {
        this.player.container.appendChild(this.transcriptWindow);
      }
    }
    this.updateTranscriptModalState();
  }
  /**
   * Keep transcript as a companion panel: player controls stay operable.
   */
  updateTranscriptModalState() {
    if (!this.transcriptWindow) {
      return;
    }
    this.transcriptWindow.setAttribute("aria-modal", "false");
    const container = this.player.container;
    if (!container) {
      return;
    }
    this.inertedElements = setContainerChildrenInert(container, null, false, this.inertedElements);
  }
  /**
   * Get available transcript languages from tracks
   */
  getAvailableTranscriptLanguages() {
    const textTracks = this.player.textTracks;
    const languages = /* @__PURE__ */ new Map();
    textTracks.forEach((track) => {
      if ((track.kind === "captions" || track.kind === "subtitles") && !track._vidplyStale) {
        const lang = (track.language ?? "").trim();
        const label = deriveTrackLabel(track.label, track.language, this.player.i18n);
        const key = lang || label;
        if (key && !languages.has(key)) {
          languages.set(key, {
            language: lang,
            label,
            track
          });
        }
      }
    });
    return Array.from(languages.values());
  }
  /**
   * Update language selector dropdown
   */
  updateLanguageSelector() {
    const languageSelector = this.languageSelector;
    if (!languageSelector) return;
    this.availableTranscriptLanguages = this.getAvailableTranscriptLanguages();
    languageSelector.replaceChildren();
    if (this.availableTranscriptLanguages.length < 2) {
      if (this.languageSelectorWrapper) {
        this.languageSelectorWrapper.style.display = "none";
      }
      return;
    }
    if (this.languageSelectorWrapper) {
      this.languageSelectorWrapper.style.display = "flex";
    }
    this.availableTranscriptLanguages.forEach((langInfo) => {
      const attrs = {
        value: langInfo.language || langInfo.label
      };
      if (langInfo.language) {
        attrs["lang"] = langInfo.language;
      }
      const option = DOMUtils.createElement("option", {
        textContent: langInfo.label,
        attributes: attrs
      });
      languageSelector.appendChild(option);
    });
    if (this.currentTranscriptLanguage) {
      languageSelector.value = this.currentTranscriptLanguage;
    } else if (this.availableTranscriptLanguages.length > 0) {
      const activeTrack = this.player.textTracks.find(
        (track) => (track.kind === "captions" || track.kind === "subtitles") && track.mode === "showing"
      );
      const firstLang = this.availableTranscriptLanguages[0];
      const fallbackLang = firstLang ? firstLang.language : null;
      this.currentTranscriptLanguage = activeTrack ? activeTrack.language : fallbackLang;
      if (this.currentTranscriptLanguage) {
        languageSelector.value = this.currentTranscriptLanguage;
      }
    }
    if (this.languageSelectorHandler) {
      languageSelector.removeEventListener("change", this.languageSelectorHandler);
    }
    const handler = (e) => {
      this.currentTranscriptLanguage = e.target.value;
      this._requestStreamingTrack(this.currentTranscriptLanguage);
      this.loadTranscriptData();
      if (this.transcriptContent && this.currentTranscriptLanguage) {
        this.transcriptContent.setAttribute("lang", this.currentTranscriptLanguage);
      }
    };
    this.languageSelectorHandler = handler;
    languageSelector.addEventListener("change", handler);
  }
  _parseSubtitlePlaylistSegmentUris(m3u8Text) {
    return m3u8Text.replace(/\r\n/g, "\n").split("\n").map((line) => line.trim()).filter((line) => line && !line.startsWith("#"));
  }
  async _fetchTextResource(url, timeoutMs = 1e4) {
    const signal = this._buildFetchSignal(timeoutMs);
    try {
      const res = await fetch(url, { signal });
      if (!res.ok) {
        return null;
      }
      return await res.text();
    } catch {
      return null;
    }
  }
  _parseVTT(vttText) {
    const cues = [];
    const blocks = vttText.replace(/\r\n/g, "\n").split(/\n\n+/);
    for (const block of blocks) {
      const lines = block.trim().split("\n");
      let tsLine = -1;
      for (let i = 0; i < lines.length; i++) {
        if (lines[i]?.includes("-->")) {
          tsLine = i;
          break;
        }
      }
      if (tsLine < 0) continue;
      const match = lines[tsLine]?.match(
        /(\d{1,2}:)?(\d{2}):(\d{2})\.(\d{3})\s*-->\s*(\d{1,2}:)?(\d{2}):(\d{2})\.(\d{3})/
      );
      if (!match) continue;
      const startTime = (match[1] ? parseInt(match[1]) * 3600 : 0) + parseInt(match[2] ?? "0") * 60 + parseInt(match[3] ?? "0") + parseInt(match[4] ?? "0") / 1e3;
      const endTime = (match[5] ? parseInt(match[5]) * 3600 : 0) + parseInt(match[6] ?? "0") * 60 + parseInt(match[7] ?? "0") + parseInt(match[8] ?? "0") / 1e3;
      const text = lines.slice(tsLine + 1).join("\n").trim();
      if (!text) continue;
      cues.push({
        cue: { startTime, endTime, text, id: "" },
        type: "caption"
      });
    }
    return cues;
  }
  async _loadVttTranscript(lang) {
    const cached = this._vttCache.get(lang);
    if (cached) return cached;
    const renderer = this.player.renderer;
    if (!renderer?.isStreaming || typeof renderer.getTextTrackURLs !== "function") return null;
    const urls = renderer.getTextTrackURLs();
    const entry = urls.find(
      (u) => u.lang === lang || u.lang.startsWith(lang) || lang.startsWith(u.lang)
    );
    if (!entry) return null;
    try {
      const text = await this._fetchTextResource(entry.url);
      if (!text) {
        return null;
      }
      if (text.trimStart().startsWith("#EXTM3U")) {
        const baseUrl = entry.url.substring(0, entry.url.lastIndexOf("/") + 1);
        const segmentUris = this._parseSubtitlePlaylistSegmentUris(text);
        if (segmentUris.length === 0) {
          return null;
        }
        const segmentTexts = await Promise.all(
          segmentUris.map(async (uri) => {
            const vttUrl = uri.startsWith("http") ? uri : new URL(uri, baseUrl).href;
            return this._fetchTextResource(vttUrl);
          })
        );
        const allCues = [];
        for (const segmentText of segmentTexts) {
          if (segmentText) {
            allCues.push(...this._parseVTT(segmentText));
          }
        }
        if (allCues.length === 0) {
          return null;
        }
        allCues.sort((a, b) => a.cue.startTime - b.cue.startTime);
        this._vttCache.set(lang, allCues);
        return allCues;
      }
      const cues = this._parseVTT(text);
      if (cues.length > 0) {
        this._vttCache.set(lang, cues);
      }
      return cues.length > 0 ? cues : null;
    } catch {
      return null;
    }
  }
  /**
   * Build an AbortSignal that fires when either the player is destroyed
   * or `timeoutMs` elapses, whichever happens first.
   */
  _buildFetchSignal(timeoutMs) {
    const signals = [];
    const lifecycle = this.player.lifecycleSignal;
    if (lifecycle) signals.push(lifecycle);
    if (typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function") {
      signals.push(AbortSignal.timeout(timeoutMs));
    }
    if (signals.length === 0) return void 0;
    if (signals.length === 1) return signals[0];
    const anyFn = AbortSignal.any;
    return anyFn ? anyFn(signals) : signals[0];
  }
  /**
   * Load transcript data from caption/subtitle tracks
   */
  loadTranscriptData() {
    this.transcriptEntries = [];
    this.currentActiveEntry = null;
    if (this.transcriptContent) {
      this.transcriptContent.replaceChildren();
    }
    const textTracks = this.player.textTracks;
    const captionTrack = this._resolveCaptionTrackForTranscript(textTracks);
    if (captionTrack && !this.currentTranscriptLanguage) {
      this.currentTranscriptLanguage = captionTrack.language;
    }
    const descriptionTracks = this.player.options.audioDescription === false ? [] : textTracks.filter((track) => track.kind === "descriptions");
    let descriptionTrack = null;
    if (this.currentTranscriptLanguage) {
      descriptionTrack = descriptionTracks.find((track) => track.language === this.currentTranscriptLanguage) || null;
    }
    if (!descriptionTrack) {
      descriptionTrack = descriptionTracks[0] || null;
    }
    const metadataTrack = textTracks.find((track) => track.kind === "metadata");
    if (!captionTrack && !descriptionTrack && !metadataTrack) {
      this.showNoTranscriptMessage();
      return;
    }
    const tracksToLoad = [captionTrack, descriptionTrack, metadataTrack].filter(
      (track) => Boolean(track)
    );
    tracksToLoad.forEach((track) => {
      if (track.mode === "disabled") {
        track.mode = "hidden";
      }
    });
    const renderer = this.player.renderer;
    const isStreaming = renderer?.isStreaming && typeof renderer.getTextTrackURLs === "function";
    const isLiveStream = this._isLiveTranscriptSource();
    const lang = this.currentTranscriptLanguage || (captionTrack?.language ?? "");
    if (isStreaming && lang && !isLiveStream) {
      const loadingMessage = DOMUtils.createElement("div", {
        className: `${this.player.options.classPrefix}-transcript-loading`,
        textContent: this.player.i18n.t("transcript.loading")
      });
      this.transcriptContent?.appendChild(loadingMessage);
      void this._loadVttTranscript(lang).then((vttCues) => {
        if (!this.isVisible) return;
        const trackCueCount = captionTrack?.cues?.length ?? 0;
        const useBulkVtt = Boolean(
          vttCues && vttCues.length > 0 && (trackCueCount === 0 || vttCues.length >= trackCueCount)
        );
        this._renderTranscriptCues(useBulkVtt ? vttCues : null, captionTrack, descriptionTrack);
      });
      return;
    }
    if (isLiveStream) {
      if (!captionTrack?.cues?.length) {
        const loadingMessage = DOMUtils.createElement("div", {
          className: `${this.player.options.classPrefix}-transcript-loading`,
          textContent: this.player.i18n.t("transcript.loading")
        });
        this.transcriptContent?.appendChild(loadingMessage);
        return;
      }
      this._syncLiveTranscriptCues();
      return;
    }
    const primaryTrack = captionTrack;
    const primaryNeedsCues = primaryTrack && (!primaryTrack.cues || primaryTrack.cues.length === 0);
    if (primaryNeedsCues) {
      const loadingMessage = DOMUtils.createElement("div", {
        className: `${this.player.options.classPrefix}-transcript-loading`,
        textContent: this.player.i18n.t("transcript.loading")
      });
      this.transcriptContent?.appendChild(loadingMessage);
      const hasSidecarElement = this.player.findTrackElement?.(primaryTrack);
      if (hasSidecarElement) {
        primaryTrack.addEventListener(
          "load",
          () => {
            this.loadTranscriptData();
          },
          { once: true }
        );
        this.setManagedTimeout(() => {
          this.loadTranscriptData();
        }, 1e3);
      } else {
        let attempts = 0;
        const poll = () => {
          attempts++;
          if (!this.isVisible) return;
          if (primaryTrack.cues && primaryTrack.cues.length > 0) {
            this.loadTranscriptData();
            return;
          }
          if (attempts < 40) {
            this.setManagedTimeout(poll, 500);
          }
        };
        this.setManagedTimeout(poll, 300);
      }
      return;
    }
    this._renderTranscriptCues(null, captionTrack, descriptionTrack);
  }
  _renderTranscriptCues(vttCues, captionTrack, descriptionTrack) {
    this.transcriptEntries = [];
    this.currentActiveEntry = null;
    const transcriptContent = this.transcriptContent;
    if (transcriptContent) {
      transcriptContent.replaceChildren();
    }
    const allCues = [];
    if (vttCues && vttCues.length > 0) {
      allCues.push(...vttCues);
    } else if (captionTrack && captionTrack.cues) {
      Array.from(captionTrack.cues).forEach((cue) => {
        allCues.push({ cue, type: "caption" });
      });
    }
    if (descriptionTrack && descriptionTrack.cues) {
      Array.from(descriptionTrack.cues).forEach((cue) => {
        allCues.push({ cue, type: "description" });
      });
    }
    allCues.sort((a, b) => a.cue.startTime - b.cue.startTime);
    const uniqueCues = this._dedupeTranscriptCueItems(allCues);
    uniqueCues.forEach((item, index) => {
      const entry = this.createTranscriptEntry(item.cue, index, item.type);
      this.transcriptEntries.push({
        element: entry,
        cue: item.cue,
        type: item.type,
        startTime: item.cue.startTime,
        endTime: item.cue.endTime
      });
      transcriptContent?.appendChild(entry);
    });
    this.applyTranscriptStyles();
    this.updateTimestampVisibility();
    if (this.transcriptContent && this.currentTranscriptLanguage) {
      this.transcriptContent.setAttribute("lang", this.currentTranscriptLanguage);
    }
    this.updateLanguageSelector();
    this.updateActiveEntry();
  }
  /**
   * Handle an individual metadata cue.
   *
   * Directive parsing (`PAUSE`, `FOCUS:`, `#hashtags`) lives in the
   * scoped {@link MetadataAlertsManager}, which resolves selectors
   * inside the player container by default (never document-wide unless
   * the embedder opts into `metadataDirectives: 'global'`). Delegating
   * here keeps a single source of truth and prevents an untrusted VTT
   * cue from moving focus to arbitrary elements on the host page.
   */
  handleMetadataCue(cue) {
    this.player.handleMetadataCue(cue);
  }
  /**
   * Create a single transcript entry element
   */
  createTranscriptEntry(cue, index, type = "caption") {
    const entryText = this.stripVTTFormatting(cue.text || "");
    const seekLabelTemplate = this.player.i18n.t("transcript.seekTo") || "Seek to {time}";
    const ariaLabel = seekLabelTemplate.replace("{time}", TimeUtils.formatTime(cue.startTime)).replace("{text}", entryText);
    const entry = DOMUtils.createElement("button", {
      className: `${this.player.options.classPrefix}-transcript-entry ${this.player.options.classPrefix}-transcript-${type}`,
      attributes: {
        type: "button",
        "data-start": String(cue.startTime),
        "data-end": String(cue.endTime),
        "data-type": type,
        "aria-label": `${ariaLabel} — ${entryText}`
      }
    });
    const timestamp = DOMUtils.createElement("span", {
      className: `${this.player.options.classPrefix}-transcript-time`,
      textContent: TimeUtils.formatTime(cue.startTime),
      attributes: {
        "aria-hidden": "true"
        // Hide from screen readers - decorative timestamp
      }
    });
    const text = DOMUtils.createElement("span", {
      className: `${this.player.options.classPrefix}-transcript-text`,
      textContent: entryText
    });
    entry.appendChild(timestamp);
    entry.appendChild(text);
    const seekToTime = () => {
      this.player.seek(cue.startTime);
      if (this.player.state.paused) {
        this.player.play();
      }
    };
    entry.addEventListener("click", seekToTime);
    return entry;
  }
  /**
   * Strip VTT formatting tags from text
   */
  stripVTTFormatting(text) {
    return text.replace(/<[^>]+>/g, "").replace(/\n/g, " ").trim();
  }
  _isLiveTranscriptSource() {
    return this.player.state.isLive === true || typeof this.player.isLiveStream === "function" && this.player.isLiveStream();
  }
  _cueDedupeKey(item) {
    const cue = item.cue;
    const text = this._normalizedCueText(cue);
    return `${item.type}|${cue.startTime.toFixed(3)}|${cue.endTime.toFixed(3)}|${text}`;
  }
  _normalizedCueText(cue) {
    return this.stripVTTFormatting(cue.text || "");
  }
  _isNearDuplicateLiveCue(item) {
    if (!this._isLiveTranscriptSource()) {
      return false;
    }
    const text = this._normalizedCueText(item.cue);
    if (text === "") {
      return false;
    }
    return this._hasDuplicateLiveText(
      item.type,
      text,
      item.cue.startTime,
      this.transcriptEntries.map((entry) => ({
        type: entry.type,
        cue: entry.cue,
        startTime: entry.startTime
      }))
    );
  }
  _hasDuplicateLiveText(type, text, startTime, entries) {
    const windowSec = _TranscriptManager.LIVE_TRANSCRIPT_DEDUPE_WINDOW_SEC;
    return entries.some((entry) => {
      if (entry.type !== type) {
        return false;
      }
      if (this._normalizedCueText(entry.cue) !== text) {
        return false;
      }
      return Math.abs(entry.startTime - startTime) < windowSec;
    });
  }
  _dedupeTranscriptCueItems(items) {
    const seen = /* @__PURE__ */ new Set();
    const unique = [];
    for (const item of items) {
      const key = this._cueDedupeKey(item);
      if (seen.has(key) || this._isNearDuplicateLiveCueForList(item, unique)) {
        continue;
      }
      seen.add(key);
      unique.push(item);
    }
    return unique;
  }
  _isNearDuplicateLiveCueForList(item, existing) {
    if (!this._isLiveTranscriptSource()) {
      return false;
    }
    const text = this._normalizedCueText(item.cue);
    if (text === "") {
      return false;
    }
    return this._hasDuplicateLiveText(
      item.type,
      text,
      item.cue.startTime,
      existing.map((other) => ({
        type: other.type,
        cue: other.cue,
        startTime: other.cue.startTime
      }))
    );
  }
  _getTrackMaxCueStartTime(track) {
    if (!track.cues?.length) {
      return -1;
    }
    let max = -1;
    for (const cue of Array.from(track.cues)) {
      if (cue.startTime > max) {
        max = cue.startTime;
      }
    }
    return max;
  }
  _pickTranscriptTrackFromGroup(group) {
    if (this._isLiveTranscriptSource()) {
      return group.reduce(
        (best, track) => this._getTrackMaxCueStartTime(track) > this._getTrackMaxCueStartTime(best) ? track : best
      );
    }
    return group.reduce((best, track) => {
      const bestLen = best.cues?.length ?? 0;
      const trackLen = track.cues?.length ?? 0;
      return trackLen > bestLen ? track : best;
    });
  }
  /**
   * Pick one caption/subtitle TextTrack for the transcript. Native HLS and
   * hls.js can expose multiple tracks for the same language/label.
   */
  _resolveCaptionTrackForTranscript(textTracks) {
    const candidates = textTracks.filter(
      (track) => (track.kind === "captions" || track.kind === "subtitles") && !track._vidplyStale
    );
    if (candidates.length === 0) {
      return null;
    }
    const pickFromGroup = (group) => this._pickTranscriptTrackFromGroup(group);
    const groups = /* @__PURE__ */ new Map();
    for (const track of candidates) {
      const key = this._isLiveTranscriptSource() ? track.language || track.label || "und" : `${track.language}|${track.label}`;
      const group = groups.get(key) ?? [];
      group.push(track);
      groups.set(key, group);
    }
    if (this.currentTranscriptLanguage) {
      const languageMatches = candidates.filter(
        (track) => track.language === this.currentTranscriptLanguage
      );
      if (languageMatches.length > 0) {
        if (this._isLiveTranscriptSource()) {
          return pickFromGroup(languageMatches);
        }
        const first = languageMatches[0];
        if (first) {
          const key = `${first.language}|${first.label}`;
          return pickFromGroup(groups.get(key) ?? languageMatches);
        }
      }
    }
    let bestTrack = null;
    let bestCueCount = -1;
    for (const group of groups.values()) {
      const track = pickFromGroup(group);
      const cueCount = track.cues?.length ?? 0;
      if (cueCount > bestCueCount) {
        bestTrack = track;
        bestCueCount = cueCount;
      }
    }
    return bestTrack ?? pickFromGroup(candidates);
  }
  /**
   * Append newly arrived live cues without rebuilding the whole transcript.
   * hls.js may repeat cues in TextTrackList during rolling live updates.
   */
  _syncLiveTranscriptCues() {
    if (!this.transcriptContent) {
      return;
    }
    const captionTrack = this._resolveCaptionTrackForTranscript(
      this.player.textTracks
    );
    if (!captionTrack?.cues?.length) {
      return;
    }
    if (!this.currentTranscriptLanguage && captionTrack.language) {
      this.currentTranscriptLanguage = captionTrack.language;
    }
    const existingKeys = new Set(
      this.transcriptEntries.map(
        (entry) => this._cueDedupeKey({ cue: entry.cue, type: entry.type })
      )
    );
    Array.from(captionTrack.cues).forEach((cue) => {
      const item = { cue, type: "caption" };
      const key = this._cueDedupeKey(item);
      if (existingKeys.has(key) || this._isNearDuplicateLiveCue(item)) {
        return;
      }
      existingKeys.add(key);
      const entry = this.createTranscriptEntry(cue, this.transcriptEntries.length, "caption");
      this.transcriptEntries.push({
        element: entry,
        cue,
        type: "caption",
        startTime: cue.startTime,
        endTime: cue.endTime
      });
      this.transcriptContent?.appendChild(entry);
    });
    this._normalizeLiveTranscriptOrder();
    this.updateActiveEntry();
  }
  _startLiveTranscriptSync() {
    this._stopLiveTranscriptSync();
    if (!this.isVisible || !this._isLiveTranscriptSource()) {
      return;
    }
    const tick = () => {
      if (!this.isVisible || !this._isLiveTranscriptSource()) {
        this._liveSyncTimer = null;
        return;
      }
      this._syncLiveTranscriptCues();
      this._liveSyncTimer = this.setManagedTimeout(tick, 2e3);
    };
    this._liveSyncTimer = this.setManagedTimeout(tick, 2e3);
  }
  _stopLiveTranscriptSync() {
    if (this._liveSyncTimer) {
      this.clearManagedTimeout(this._liveSyncTimer);
      this._liveSyncTimer = null;
    }
  }
  /**
   * Sort live transcript entries chronologically and remove segment-overlap duplicates.
   */
  _normalizeLiveTranscriptOrder() {
    if (!this._isLiveTranscriptSource() || !this.transcriptContent || this.transcriptEntries.length === 0) {
      return;
    }
    const windowSec = _TranscriptManager.LIVE_TRANSCRIPT_DEDUPE_WINDOW_SEC;
    const sorted = [...this.transcriptEntries].sort((a, b) => a.startTime - b.startTime);
    const kept = [];
    const seen = [];
    for (const entry of sorted) {
      const text = this._normalizedCueText(entry.cue);
      const isDuplicate = text !== "" && seen.some(
        (prior) => prior.type === entry.type && prior.text === text && Math.abs(prior.startTime - entry.startTime) < windowSec
      );
      if (isDuplicate) {
        entry.element.remove();
        continue;
      }
      if (text !== "") {
        seen.push({ type: entry.type, text, startTime: entry.startTime });
      }
      kept.push(entry);
    }
    this.transcriptEntries = kept;
    kept.forEach((entry) => {
      this.transcriptContent?.appendChild(entry.element);
    });
  }
  /**
   * Show message when no transcript is available
   */
  showNoTranscriptMessage() {
    const message = DOMUtils.createElement("div", {
      className: `${this.player.options.classPrefix}-transcript-empty`,
      textContent: this.player.i18n.t("transcript.noTranscript")
    });
    this.transcriptContent?.appendChild(message);
  }
  /**
   * Update active transcript entry based on current time
   */
  updateActiveEntry() {
    if (!this.isVisible || this.transcriptEntries.length === 0) return;
    const currentTime = this.player.state.currentTime;
    let activeEntry;
    if (this._isLiveTranscriptSource()) {
      activeEntry = this.transcriptEntries.reduce((best, entry) => {
        if (currentTime < entry.startTime) {
          return best;
        }
        if (!best || entry.startTime > best.startTime) {
          return entry;
        }
        return best;
      }, null);
      if (activeEntry && currentTime - activeEntry.startTime > 120) {
        activeEntry = null;
      }
    } else {
      activeEntry = this.transcriptEntries.find(
        (entry) => currentTime >= entry.startTime && currentTime < entry.endTime
      ) ?? null;
    }
    if (activeEntry && activeEntry !== this.currentActiveEntry) {
      if (this.currentActiveEntry) {
        this.currentActiveEntry.element.classList.remove(
          `${this.player.options.classPrefix}-transcript-entry-active`
        );
      }
      activeEntry.element.classList.add(
        `${this.player.options.classPrefix}-transcript-entry-active`
      );
      this.scrollToEntry(activeEntry.element);
      this.currentActiveEntry = activeEntry;
    } else if (!activeEntry && this.currentActiveEntry) {
      this.currentActiveEntry.element.classList.remove(
        `${this.player.options.classPrefix}-transcript-entry-active`
      );
      this.currentActiveEntry = null;
    }
  }
  /**
   * Scroll transcript window to show active entry
   */
  scrollToEntry(entryElement) {
    if (!this.transcriptContent || !this.autoscrollEnabled) return;
    const contentRect = this.transcriptContent.getBoundingClientRect();
    const entryRect = entryElement.getBoundingClientRect();
    if (entryRect.top < contentRect.top || entryRect.bottom > contentRect.bottom) {
      const scrollTop = entryElement.offsetTop - this.transcriptContent.clientHeight / 2 + entryElement.clientHeight / 2;
      this.transcriptContent.scrollTo({
        top: scrollTop,
        behavior: "smooth"
      });
    }
  }
  /**
   * Save autoscroll preference to localStorage
   */
  saveAutoscrollPreference() {
    const savedPreferences = this.storage.getTranscriptPreferences() || {};
    savedPreferences.autoscroll = this.autoscrollEnabled;
    this.storage.saveTranscriptPreferences(savedPreferences);
  }
  /**
   * Setup drag and drop functionality
   */
  setupDragAndDrop() {
    if (!this.transcriptHeader || !this.transcriptWindow) return;
    const isMobile = window.innerWidth < 768;
    const isFullscreen = this.player.state.fullscreen;
    if (isMobile && !isFullscreen) {
      if (this.draggableResizable) {
        this.draggableResizable.destroy();
        this.draggableResizable = null;
      }
      return;
    }
    if (this.draggableResizable) {
      return;
    }
    this.draggableResizable = new DraggableResizable(this.transcriptWindow, {
      dragHandle: this.transcriptHeader,
      resizeHandles: this.transcriptResizeHandles,
      constrainToViewport: true,
      classPrefix: `${this.player.options.classPrefix}-transcript`,
      keyboardDragKey: "d",
      keyboardResizeKey: "r",
      keyboardStep: 10,
      keyboardStepLarge: 50,
      minWidth: 300,
      minHeight: 200,
      maxWidth: () => Math.max(320, window.innerWidth - 40),
      maxHeight: () => Math.max(200, window.innerHeight - 120),
      pointerResizeIndicatorText: this.player.i18n.t("transcript.resizeModeHint"),
      onPointerResizeToggle: (enabled) => {
        this.transcriptResizeHandles.forEach((handle) => {
          handle.style.display = enabled ? "block" : "none";
        });
        this.onPointerResizeModeChange(enabled);
      },
      onDragStart: (e) => {
        const ignoreSelectors = [
          `.${this.player.options.classPrefix}-transcript-close`,
          `.${this.player.options.classPrefix}-transcript-settings`,
          `.${this.player.options.classPrefix}-transcript-language-select`,
          `.${this.player.options.classPrefix}-transcript-language-label`,
          `.${this.player.options.classPrefix}-transcript-settings-menu`,
          `.${this.player.options.classPrefix}-transcript-style-dialog`
        ];
        for (const selector of ignoreSelectors) {
          if (e.target.closest(selector)) {
            return false;
          }
        }
        return true;
      }
    });
    this.customKeyHandler = (e) => {
      const key = e.key.toLowerCase();
      const alreadyPrevented = e.defaultPrevented;
      if (this.settingsMenuVisible || this.styleDialogVisible) {
        return;
      }
      if (key === "home") {
        e.preventDefault();
        e.stopPropagation();
        if (this.draggableResizable) {
          if (this.draggableResizable.pointerResizeMode) {
            this.draggableResizable.disablePointerResizeMode();
          }
          this.draggableResizable.manuallyPositioned = false;
          this.positionTranscript();
          this.updateResizeOptionState();
          this.announceLive(this.player.i18n.t("transcript.positionReset"));
        }
        return;
      }
      if (key === "r") {
        if (alreadyPrevented) {
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        const enabled = this.toggleResizeMode();
        if (enabled) {
          this.transcriptWindow?.focus({ preventScroll: true });
        }
        return;
      }
      if (key === "escape") {
        if (this.draggableResizable && this.draggableResizable.pointerResizeMode) {
          e.preventDefault();
          e.stopPropagation();
          this.draggableResizable.disablePointerResizeMode();
          return;
        }
        if (this.draggableResizable && this.draggableResizable.keyboardDragMode) {
          e.preventDefault();
          e.stopPropagation();
          this.draggableResizable.disableKeyboardDragMode();
          this.announceLive(this.player.i18n.t("transcript.dragModeDisabled"));
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        this.hideTranscript({ focusButton: true });
        return;
      }
    };
    const customKeyHandler = this.customKeyHandler;
    if (this.transcriptWindow && customKeyHandler) {
      this.transcriptWindow.addEventListener("keydown", customKeyHandler, {
        signal: this.player.lifecycleSignal
      });
    }
  }
  /**
   * Toggle keyboard drag mode. Mirrors the sign-language flow: a
   * persistent badge is shown on the transcript window while the mode
   * is active, and a live-region announcement is made on each state
   * change.
   */
  toggleKeyboardDragMode() {
    if (this.draggableResizable) {
      const wasEnabled = this.draggableResizable.keyboardDragMode;
      this.draggableResizable.toggleKeyboardDragMode();
      const isEnabled = this.draggableResizable.keyboardDragMode;
      if (!wasEnabled && isEnabled) {
        this.enableMoveMode();
        this._panel?.showBadge(this.player.i18n.t("transcript.dragModeBadge"));
        this.announceLive(this.player.i18n.t("transcript.dragModeEnabled"));
      } else if (wasEnabled && !isEnabled) {
        this._panel?.hideBadge();
        this.announceLive(this.player.i18n.t("transcript.dragModeDisabled"));
      }
      this.updateDragOptionState();
      if (this.settingsMenuVisible) {
        this.hideSettingsMenu();
      }
      this.transcriptWindow?.focus({ preventScroll: true });
    }
  }
  /**
   * Toggle settings menu visibility
   */
  toggleSettingsMenu() {
    if (this.settingsMenuVisible) {
      this.hideSettingsMenu();
    } else {
      this.showSettingsMenu();
    }
  }
  /**
   * Show the settings menu. Delegates to the shared {@link DraggablePanel};
   * kept as a named method so external callers (tests, other managers)
   * that referenced the legacy API keep working.
   */
  showSettingsMenu() {
    this._panel?.show();
  }
  /** @see {@link showSettingsMenu} */
  positionSettingsMenu() {
    this._panel?.reposition();
  }
  /** @see {@link showSettingsMenu} */
  hideSettingsMenu({ focusButton = true } = {}) {
    this._panel?.hide({ focusButton });
  }
  /**
   * Enable move mode (gives visual feedback)
   */
  /**
   * Brief pulse animation on the transcript window to confirm entry
   * into keyboard drag mode. The textual hint that used to also flash
   * here has been replaced by a persistent {@link DraggablePanel}
   * badge (see `toggleKeyboardDragMode`), so this method only owns
   * the 1s visual cue now.
   */
  enableMoveMode() {
    this.transcriptWindow?.classList.add(`${this.player.options.classPrefix}-transcript-move-mode`);
    setTimeout(() => {
      this.transcriptWindow?.classList.remove(
        `${this.player.options.classPrefix}-transcript-move-mode`
      );
    }, 2e3);
  }
  /**
   * Toggle resize mode
   */
  toggleResizeMode({ focus = true } = {}) {
    if (!this.draggableResizable) {
      return false;
    }
    if (this.draggableResizable.pointerResizeMode) {
      this.draggableResizable.disablePointerResizeMode({ focus });
      return false;
    }
    this.draggableResizable.enablePointerResizeMode({ focus });
    return true;
  }
  // Thin delegates to the panel's refreshState. Kept as named methods
  // so the existing internal call sites (e.g. `toggleKeyboardDragMode`
  // and `toggleResizeMode`) read naturally without having to chain
  // through the optional panel reference every time.
  updateDragOptionState() {
    this._panel?.refreshDragState();
  }
  updateResizeOptionState() {
    this._panel?.refreshResizeState();
  }
  toggleShowTimestamps() {
    this.showTimestamps = !this.showTimestamps;
    this.updateShowTimestampsState();
    this.updateTimestampVisibility();
    this.saveTimestampsPreference();
  }
  updateShowTimestampsState() {
    if (!this.showTimestampsButton) {
      return;
    }
    const text = this.showTimestamps ? this.player.i18n.t("transcript.hideTimestamps") : this.player.i18n.t("transcript.showTimestamps");
    const ariaLabel = this.showTimestamps ? this.player.i18n.t("transcript.hideTimestampsAria") : this.player.i18n.t("transcript.showTimestampsAria");
    this.showTimestampsButton.setAttribute("aria-checked", this.showTimestamps ? "true" : "false");
    this.showTimestampsButton.setAttribute("aria-label", ariaLabel);
    if (this.showTimestampsText) {
      this.showTimestampsText.textContent = text;
    }
  }
  updateTimestampVisibility() {
    if (!this.transcriptContent) return;
    const timestamps = this.transcriptContent.querySelectorAll(
      `.${this.player.options.classPrefix}-transcript-time`
    );
    timestamps.forEach((timestamp) => {
      timestamp.style.display = this.showTimestamps ? "" : "none";
    });
  }
  saveTimestampsPreference() {
    const savedPreferences = this.storage.getTranscriptPreferences() || {};
    savedPreferences.showTimestamps = this.showTimestamps;
    this.storage.saveTranscriptPreferences(savedPreferences);
  }
  // Legacy shims kept for any external callers that still invoke the
  // old transient-tooltip API. The persistent badge owned by the
  // {@link DraggablePanel} now replaces the 3-second indicator, so
  // these simply forward to the panel. Safe to remove once the next
  // consumer sweep confirms no external references.
  showResizeModeIndicator() {
    this._panel?.showBadge(this.player.i18n.t("transcript.resizeModeBadge"));
  }
  hideResizeModeIndicator() {
    this._panel?.hideBadge();
  }
  onPointerResizeModeChange(enabled) {
    this.updateResizeOptionState();
    if (enabled) {
      this._panel?.showBadge(this.player.i18n.t("transcript.resizeModeBadge"));
      this.announceLive(this.player.i18n.t("transcript.resizeModeEnabled"));
    } else {
      this._panel?.hideBadge();
      this.announceLive(this.player.i18n.t("transcript.resizeModeDisabled"));
    }
  }
  /**
   * Show style dialog
   */
  showStyleDialog() {
    if (!this.documentClickHandlerAdded) {
      setTimeout(() => {
        const documentClick = this.handlers.documentClick;
        if (documentClick) {
          document.addEventListener("click", documentClick, {
            signal: this.player.lifecycleSignal
          });
        }
        this.documentClickHandlerAdded = true;
      }, 300);
    }
    if (this.styleDialog) {
      this.styleDialog.style.display = "block";
      this.styleDialogVisible = true;
      if (this.handlers.styleDialogKeydown) {
        document.addEventListener("keydown", this.handlers.styleDialogKeydown, {
          signal: this.player.lifecycleSignal
        });
      }
      this.styleDialogJustOpened = true;
      setTimeout(() => {
        this.styleDialogJustOpened = false;
      }, 350);
      setTimeout(() => {
        const dialog = this.styleDialog;
        if (!dialog) return;
        const firstSelect = dialog.querySelector("select, input");
        if (firstSelect) {
          firstSelect.focus({ preventScroll: true });
        }
      }, 0);
      return;
    }
    const styleDialog = DOMUtils.createElement("div", {
      className: `${this.player.options.classPrefix}-transcript-style-dialog`
    });
    this.styleDialog = styleDialog;
    const title = DOMUtils.createElement("h4", {
      textContent: this.player.i18n.t("transcript.styleTitle"),
      className: `${this.player.options.classPrefix}-transcript-style-title`
    });
    styleDialog.appendChild(title);
    const fontSizeControl = this.createStyleSelectControl(
      this.player.i18n.t("captions.fontSize"),
      "fontSize",
      [
        { label: this.player.i18n.t("fontSizes.small"), value: "90%" },
        { label: this.player.i18n.t("fontSizes.normal"), value: "100%" },
        { label: this.player.i18n.t("fontSizes.large"), value: "110%" },
        { label: this.player.i18n.t("fontSizes.xlarge"), value: "120%" }
      ]
    );
    styleDialog.appendChild(fontSizeControl);
    const fontFamilyControl = this.createStyleSelectControl(
      this.player.i18n.t("captions.fontFamily"),
      "fontFamily",
      [
        { label: this.player.i18n.t("fontFamilies.sansSerif"), value: "sans-serif" },
        { label: this.player.i18n.t("fontFamilies.serif"), value: "serif" },
        { label: this.player.i18n.t("fontFamilies.monospace"), value: "monospace" }
      ]
    );
    styleDialog.appendChild(fontFamilyControl);
    const colorControl = this.createStyleColorControl(
      this.player.i18n.t("captions.color"),
      "color"
    );
    styleDialog.appendChild(colorControl);
    const bgColorControl = this.createStyleColorControl(
      this.player.i18n.t("captions.backgroundColor"),
      "backgroundColor"
    );
    styleDialog.appendChild(bgColorControl);
    const opacityControl = this.createStyleOpacityControl(
      this.player.i18n.t("captions.opacity"),
      "opacity"
    );
    styleDialog.appendChild(opacityControl);
    const closeBtn = DOMUtils.createElement("button", {
      className: `${this.player.options.classPrefix}-transcript-style-close`,
      textContent: this.player.i18n.t("settings.close"),
      attributes: {
        type: "button"
      }
    });
    closeBtn.addEventListener("click", () => this.hideStyleDialog());
    styleDialog.appendChild(closeBtn);
    const styleKeyHandler = (e) => {
      if (!this.styleDialogVisible) return;
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        this.hideStyleDialog();
        return;
      }
      if (e.key === "Tab") {
        const focusableElements = styleDialog.querySelectorAll("select, input, button");
        const firstElement = focusableElements[0];
        const lastElement = focusableElements[focusableElements.length - 1];
        if (!firstElement || !lastElement) return;
        if (e.shiftKey && document.activeElement === firstElement) {
          e.preventDefault();
          lastElement.focus({ preventScroll: true });
        } else if (!e.shiftKey && document.activeElement === lastElement) {
          e.preventDefault();
          firstElement.focus({ preventScroll: true });
        }
      }
    };
    this.handlers.styleDialogKeydown = styleKeyHandler;
    document.addEventListener("keydown", styleKeyHandler, {
      signal: this.player.lifecycleSignal
    });
    if (this.headerLeft) {
      this.headerLeft.appendChild(styleDialog);
    } else if (this.transcriptHeader) {
      this.transcriptHeader.appendChild(styleDialog);
    }
    this.applyTranscriptStyles();
    this.styleDialogVisible = true;
    styleDialog.style.display = "block";
    this.styleDialogJustOpened = true;
    setTimeout(() => {
      this.styleDialogJustOpened = false;
    }, 350);
    setTimeout(() => {
      const firstSelect = styleDialog.querySelector("select, input");
      if (firstSelect) {
        firstSelect.focus({ preventScroll: true });
      }
    }, 0);
  }
  /**
   * Hide style dialog
   */
  hideStyleDialog() {
    if (this.styleDialog) {
      this.styleDialog.style.display = "none";
      this.styleDialogVisible = false;
      if (this.handlers.styleDialogKeydown) {
        document.removeEventListener("keydown", this.handlers.styleDialogKeydown);
      }
      if (this.settingsButton) {
        this.settingsButton.focus({ preventScroll: true });
      }
    }
  }
  /**
   * Create style select control
   */
  createStyleSelectControl(label, property, options) {
    const group = DOMUtils.createElement("div", {
      className: `${this.player.options.classPrefix}-transcript-style-group`
    });
    const controlId = `${this.player.options.classPrefix}-transcript-${property}-${Date.now()}`;
    const labelEl = DOMUtils.createElement("label", {
      textContent: label,
      attributes: {
        for: controlId
      }
    });
    group.appendChild(labelEl);
    const select = DOMUtils.createElement("select", {
      className: `${this.player.options.classPrefix}-transcript-style-select`,
      attributes: {
        id: controlId
      }
    });
    options.forEach((opt) => {
      const option = DOMUtils.createElement("option", {
        textContent: opt.label,
        attributes: {
          value: opt.value
        }
      });
      if (this.transcriptStyle[property] === opt.value) {
        option.selected = true;
      }
      select.appendChild(option);
    });
    select.addEventListener("change", (e) => {
      this.transcriptStyle[property] = e.target.value;
      this.applyTranscriptStyles();
      this.savePreferences();
    });
    group.appendChild(select);
    return group;
  }
  /**
   * Create style color control
   */
  createStyleColorControl(label, property) {
    const group = DOMUtils.createElement("div", {
      className: `${this.player.options.classPrefix}-transcript-style-group`
    });
    const controlId = `${this.player.options.classPrefix}-transcript-${property}-${Date.now()}`;
    const labelEl = DOMUtils.createElement("label", {
      textContent: label,
      attributes: {
        for: controlId
      }
    });
    group.appendChild(labelEl);
    const input = DOMUtils.createElement("input", {
      attributes: {
        id: controlId,
        type: "color",
        value: this.transcriptStyle[property]
      },
      className: `${this.player.options.classPrefix}-transcript-style-color`
    });
    input.addEventListener("input", (e) => {
      this.transcriptStyle[property] = e.target.value;
      this.applyTranscriptStyles();
      this.savePreferences();
    });
    group.appendChild(input);
    return group;
  }
  /**
   * Create style opacity control
   */
  createStyleOpacityControl(label, property) {
    const group = DOMUtils.createElement("div", {
      className: `${this.player.options.classPrefix}-transcript-style-group`
    });
    const controlId = `${this.player.options.classPrefix}-transcript-${property}-${Date.now()}`;
    const labelEl = DOMUtils.createElement("label", {
      textContent: label,
      attributes: {
        for: controlId
      }
    });
    group.appendChild(labelEl);
    const opacityProperty = property;
    const valueDisplay = DOMUtils.createElement("span", {
      textContent: Math.round(this.transcriptStyle[opacityProperty] * 100) + "%",
      className: `${this.player.options.classPrefix}-transcript-style-value`
    });
    const input = DOMUtils.createElement("input", {
      attributes: {
        id: controlId,
        type: "range",
        min: "0",
        max: "1",
        step: "0.1",
        value: String(this.transcriptStyle[opacityProperty])
      },
      className: `${this.player.options.classPrefix}-transcript-style-range`
    });
    input.addEventListener("input", (e) => {
      const value = parseFloat(e.target.value);
      this.transcriptStyle[opacityProperty] = value;
      valueDisplay.textContent = Math.round(value * 100) + "%";
      this.applyTranscriptStyles();
      this.savePreferences();
    });
    const inputContainer = DOMUtils.createElement("div", {
      className: `${this.player.options.classPrefix}-transcript-style-range-container`
    });
    inputContainer.appendChild(input);
    inputContainer.appendChild(valueDisplay);
    group.appendChild(labelEl);
    group.appendChild(inputContainer);
    return group;
  }
  /**
   * Save transcript preferences to localStorage
   */
  savePreferences() {
    this.storage.saveTranscriptPreferences(this.transcriptStyle);
  }
  /**
   * Apply transcript styles
   */
  applyTranscriptStyles() {
    if (!this.transcriptWindow) return;
    this.transcriptWindow.style.backgroundColor = this.transcriptStyle.backgroundColor;
    this.transcriptWindow.style.opacity = String(this.transcriptStyle.opacity);
    if (this.transcriptContent) {
      this.transcriptContent.style.fontSize = this.transcriptStyle.fontSize;
      this.transcriptContent.style.fontFamily = this.transcriptStyle.fontFamily;
      this.transcriptContent.style.color = this.transcriptStyle.color;
    }
    const textEntries = this.transcriptWindow.querySelectorAll(
      `.${this.player.options.classPrefix}-transcript-text`
    );
    textEntries.forEach((entry) => {
      entry.style.fontSize = this.transcriptStyle.fontSize;
      entry.style.fontFamily = this.transcriptStyle.fontFamily;
      entry.style.color = this.transcriptStyle.color;
    });
    const timeEntries = this.transcriptWindow.querySelectorAll(
      `.${this.player.options.classPrefix}-transcript-time`
    );
    timeEntries.forEach((entry) => {
      entry.style.fontFamily = this.transcriptStyle.fontFamily;
    });
  }
  /**
   * Set a managed timeout that will be cleaned up on destroy
   * @param {Function} callback - Callback function
   * @param {number} delay - Delay in milliseconds
   * @returns {number} Timeout ID
   */
  setManagedTimeout(callback, delay) {
    const timeoutId = setTimeout(() => {
      this.timeouts.delete(timeoutId);
      callback();
    }, delay);
    this.timeouts.add(timeoutId);
    return timeoutId;
  }
  /**
   * Clear a managed timeout
   * @param {number} timeoutId - Timeout ID to clear
   */
  clearManagedTimeout(timeoutId) {
    if (timeoutId) {
      clearTimeout(timeoutId);
      this.timeouts.delete(timeoutId);
    }
  }
  /**
   * Cleanup
   */
  destroy() {
    this._stopLiveTranscriptSync();
    this.hideResizeModeIndicator();
    const container = this.player.container;
    if (container) {
      this.inertedElements = setContainerChildrenInert(
        container,
        null,
        false,
        this.inertedElements
      );
    }
    if (this._panel) {
      this._panel.destroy();
      this._panel = null;
    }
    if (this.draggableResizable) {
      if (this.draggableResizable.pointerResizeMode) {
        this.draggableResizable.disablePointerResizeMode();
        this.updateResizeOptionState();
      }
      this.draggableResizable.destroy();
      this.draggableResizable = null;
    }
    if (this.transcriptWindow && this.customKeyHandler) {
      this.transcriptWindow.removeEventListener("keydown", this.customKeyHandler);
      this.customKeyHandler = null;
    }
    if (this.handlers.timeupdate) {
      this.player.off("timeupdate", this.handlers.timeupdate);
    }
    if (this.handlers.seeked) {
      this.player.off("seeked", this.handlers.seeked);
    }
    if (this.handlers.audiodescriptionenabled) {
      this.player.off("audiodescriptionenabled", this.handlers.audiodescriptionenabled);
    }
    if (this.handlers.audiodescriptiondisabled) {
      this.player.off("audiodescriptiondisabled", this.handlers.audiodescriptiondisabled);
    }
    if (this.handlers.textcuesupdate) {
      this.player.off("textcuesupdate", this.handlers.textcuesupdate);
    }
    if (this.handlers.livechange) {
      this.player.off("livechange", this.handlers.livechange);
    }
    if (this.handlers.floatingchange) {
      this.player.off("floatingchange", this.handlers.floatingchange);
    }
    if (this.settingsButton) {
      if (this.handlers.settingsClick) {
        this.settingsButton.removeEventListener("click", this.handlers.settingsClick);
      }
      if (this.handlers.settingsKeydown) {
        this.settingsButton.removeEventListener("keydown", this.handlers.settingsKeydown);
      }
    }
    if (this.handlers.styleDialogKeydown) {
      document.removeEventListener("keydown", this.handlers.styleDialogKeydown);
    }
    if (this.handlers.documentClick) {
      document.removeEventListener("click", this.handlers.documentClick);
    }
    if (this.handlers.resize) {
      window.removeEventListener("resize", this.handlers.resize);
    }
    this.timeouts.forEach((timeoutId) => clearTimeout(timeoutId));
    this.timeouts.clear();
    this.handlers = {};
    if (this.transcriptWindow && this.transcriptWindow.parentNode) {
      this.transcriptWindow.parentNode.removeChild(this.transcriptWindow);
    }
    this.transcriptWindow = null;
    this.transcriptHeader = null;
    this.transcriptContent = null;
    this.transcriptEntries = [];
    this.styleDialog = null;
    this.transcriptResizeHandles = [];
    this.liveRegion = null;
    this._vttCache.clear();
  }
  announceLive(message) {
    if (!this.liveRegion) return;
    this.liveRegion.textContent = message || "";
  }
};
export {
  TranscriptManager
};
//# sourceMappingURL=vidply.TranscriptManager-QZXCEKZI.js.map
