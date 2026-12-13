/*!
 * VidPly v1.2.32 - Universal, Accessible Video Player
 * (c) 2026 Matthias Peltzer
 * Released under GPL-2.0-or-later License
 */

// src/utils/ScriptLoader.ts
var inFlight = /* @__PURE__ */ new Map();
function findExistingScript(url, integrity) {
  const scripts = document.getElementsByTagName("script");
  for (let i = 0; i < scripts.length; i++) {
    const script = scripts[i];
    if (script && script.src === url && (!integrity || script.integrity === integrity && script.crossOrigin === "anonymous")) {
      return script;
    }
  }
  return null;
}
function waitForReady(url, isReady, timeout, resolve, reject) {
  if (isReady()) {
    resolve();
    return;
  }
  const start = Date.now();
  const interval = window.setInterval(() => {
    if (isReady()) {
      window.clearInterval(interval);
      resolve();
    } else if (Date.now() - start >= timeout) {
      window.clearInterval(interval);
      reject(new Error(`Script loaded but did not become ready: ${url}`));
    }
  }, 50);
}
function loadScriptOnce(url, options = {}) {
  const cacheKey = `${url}
${options.integrity ?? ""}`;
  const cached = inFlight.get(cacheKey);
  if (cached) {
    return cached;
  }
  const { integrity, crossOrigin, referrerPolicy, isReady, readyTimeout = 1e3 } = options;
  const promise = new Promise((resolve, reject) => {
    const onLoad = () => {
      if (isReady) {
        waitForReady(url, isReady, readyTimeout, resolve, reject);
      } else {
        resolve();
      }
    };
    const existing = findExistingScript(url, integrity);
    if (existing) {
      if (isReady && isReady()) {
        resolve();
        return;
      }
      existing.addEventListener("load", onLoad, { once: true });
      existing.addEventListener("error", () => reject(new Error(`Failed to load script: ${url}`)), {
        once: true
      });
      return;
    }
    const script = document.createElement("script");
    script.src = url;
    if (integrity) {
      script.integrity = integrity;
      script.crossOrigin = crossOrigin ?? "anonymous";
      script.referrerPolicy = referrerPolicy ?? "no-referrer";
    } else if (crossOrigin !== void 0 && crossOrigin !== null) {
      script.crossOrigin = crossOrigin;
    }
    script.onload = onLoad;
    script.onerror = () => reject(new Error(`Failed to load script: ${url}`));
    document.head.appendChild(script);
  });
  const tracked = promise.catch((err) => {
    inFlight.delete(cacheKey);
    throw err;
  });
  inFlight.set(cacheKey, tracked);
  return tracked;
}
function loadPinnedScript(config) {
  const url = config.url || config.defaultUrl;
  const integrity = config.integrity ?? (url === config.defaultUrl ? config.defaultIntegrity : void 0);
  let parsedUrl;
  try {
    parsedUrl = new URL(url, document.baseURI);
  } catch {
    return Promise.reject(new Error(`Invalid script URL: ${url}`));
  }
  if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
    return Promise.reject(new Error(`Unsupported script URL protocol: ${parsedUrl.protocol}`));
  }
  if (url !== config.defaultUrl && !integrity?.trim()) {
    return Promise.reject(new Error(`Custom script URL requires Subresource Integrity: ${url}`));
  }
  return loadScriptOnce(url, { integrity });
}

// src/utils/PlaybackCoordination.ts
function pauseOtherPlayers(player) {
  const pausedContainers = /* @__PURE__ */ new Set();
  const PlayerConstructor = player.constructor;
  for (const other of PlayerConstructor.instances ?? []) {
    if (other === player || !other.state.playing) {
      continue;
    }
    pausedContainers.add(other.container);
    other.pause();
  }
  document.querySelectorAll(".vidply-player").forEach((playerElement) => {
    if (playerElement === player.container || pausedContainers.has(playerElement)) {
      return;
    }
    const media = playerElement.querySelector("video, audio");
    if (media && !media.paused) {
      media.pause();
    }
  });
}
function notifyVolumeChange(player, volume) {
  if (player.shouldSyncVolumeFromMedia?.() === false) {
    return;
  }
  player.emit("volumechange", volume);
  player.options.onVolumeChange?.call(player, volume);
}

export {
  loadScriptOnce,
  loadPinnedScript,
  pauseOtherPlayers,
  notifyVolumeChange
};
//# sourceMappingURL=vidply.chunk-TEGZECS6.js.map
