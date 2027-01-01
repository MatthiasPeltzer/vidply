# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed

- `load()` now resolves with `true` when the source was loaded and with `false` when it failed, was replaced by a newer `load()` or the player was destroyed. Failures are still reported once through the `error` event and `onError`.
- `language` and `ariaLabels` now apply per player, so several players on one page can use different languages.
- `language` is now empty by default and then follows the language of the page. An explicit `language: 'en'` is no longer replaced by it.
- An HLS or DASH manifest that cannot be loaded or parsed is now reported through the `error` event and `onError`.
- `fillContainer`, `highContrast`, `ariaLabels`, `muteButton`, `audioDescription: false` and `signLanguage: false` now have the documented effect.
- Corrected the SoundCloud demo description to explain that SoundCloud's provider controls are used by default.
- Corrected documentation examples that had no effect: download button and player data attributes, CSS variables, spinner styling, playlist methods, keyboard shortcut options and console access.
- Updated the developer guide to the current renderer selection, icon helper and CSS class names.
- Copyright notices now read © 2027, including the header of the built files.

### Deprecated

- `focusHighlight`, `transcriptPosition` and `transcriptContainer` never had an effect and are now marked as deprecated.

### Fixed

- Destroying a player while it is still initializing no longer finishes the setup, calls `onReady` or starts playback.
- A failed or replaced source no longer suppresses later error messages or leaves a half-initialized renderer behind.
- Playlists no longer start playback, report a track change or skip ahead when a track fails to load.
- When a source fails, all remaining sources are tried in order, in playlists too. Requested playback continues on the source that works.
- The `T` shortcut opens the transcript on the first press.

### Accessibility

- Added an accessible name to the SoundCloud embed iframe.
- The Vimeo iframe title follows the current video, and the iframe stays out of the tab order while VidPly's controls are used.
- The accessible names of playlist items contain their visible text in the same order, including date and description (WCAG 2.5.3).
- The duration on playlist thumbnails is readable in the light theme.
- Automatic floating no longer moves keyboard focus, and focus inside the player survives docking and undocking.
- Player, controls, captions and playlist regions have translated names that are unique when a page has several players.

### Tests

- Added lifecycle, multi-language, source fallback, floating focus and `fillContainer` regression tests, and extended the axe checks to all demo pages except the single YouTube and Vimeo players, including the rule that names contain the visible text.

## [1.2.34] - 2026-12-29

### Changed

- Corrected source documentation for TypeScript imports, code-split deployment, build output and current accessibility claims.
- Linting now requires every Promise to be awaited, caught or explicitly marked with `void` (`@typescript-eslint/no-floating-promises`).
- Linting now also checks Promise misuse, exhaustive `switch` statements, deprecated APIs and `any` values leaking into typed code.
- `Renderer.play()` is now typed as `void | Promise<void>`, matching what the HTML5, HLS and DASH renderers return.

### Fixed

- A rejected Picture-in-Picture request no longer leaves the player reporting PiP as active.
- Rejected sign-language video playback, fullscreen and Picture-in-Picture exits, and Vimeo mute and cleanup calls are now logged instead of surfacing as unhandled Promise rejections.
- SoundCloud initialization failures now always reject with an `Error`.

## [1.2.33] - 2026-12-13

### Fixed

- Blocked executable script overrides in `data-vidply-options`, required SRI for custom HLS/DASH
  script URLs, hardened rich-text and download URL validation, and removed Trusted Types-incompatible
  `innerHTML`/`DOMParser` usage.
- HLS, DASH, YouTube, Vimeo and SoundCloud now honor `pauseOthersOnPlay` and report supported
  volume changes consistently with native media.
- HLS and DASH now emit `progress` and `ratechange`, keeping captions, transcript, keyboard and
  Media Session behavior in sync.
- Sign-language overlay width survives resize and fullscreen transitions, and native fullscreen
  keeps page background content inert.
- Playlists recognize privacy-enhanced `youtube-nocookie.com` URLs.
- Completed the Spanish, French and Japanese playback notices for accessibility toggles.

### Changed

- Centralized HLS/DASH media event handling and cue inspection, and ControlBar menu reveal/toggle
  behavior, without changing public APIs or markup.
- Tooling now requires Node.js 26 (`package.json#engines`, `.nvmrc`, GitHub Actions and GitLab CI images, contributor docs).
- GitHub Pages now deploys from a repository workflow (`.github/workflows/pages.yml`) using current Node 24-based Pages actions instead of the built-in branch deployment, which used the deprecated Node 20 `actions/upload-artifact@v4`.
- Updated the lint, DOM-test and browser-test dependencies to ESLint 10.17, jsdom 31.3 and Playwright 1.66.

## [1.2.32] - 2026-12-06

### Fixed

- Sign language **main view**: switching on and off mid-playback shows the poster with the
  centered buffering spinner while the new source loads (no black frame, no audio behind a
  poster), resumes after the seek has landed, and restores the native poster afterwards.
- Sign language **main view**: clicks on the toggle or language switches while a source swap
  is still loading are ignored, so the original video sources can no longer be lost.

### Changed

- `npm run ship:mpc-vidply` also rebuilds mpc-vidply's own scripts, so `PlaylistInit.min.js`
  imports the shipped player with its new content hash.

## [1.2.31] - 2026-12-01

- Build prerelease: `1.2.30` is the first public release with sign language main-view support, MP4 + WebM variants, and per-track downloads in playlists.

## [1.2.30] - 2026-12-01

### Added

- Demo page `demo/single-player-video-sign-main.html`: WWA sample with
  `signLanguageDisplayMode: "main"` and `wwa_sign_640x480_small.mp4` (mpc-vidply
  Einzel Video Überlagerung parity), linked from the demo hub.
- README, USAGE, Users-Guide, and accessibility test plans: sign main view, MP4/WebM variants.
- **`signLanguageMediaSources`**: MP4 + WebM (or more) progressive variants for
  sign video in PiP and main-view mode; HTML shorthand
  `data-sign-language-src-webm` with `data-sign-language-src`. Multi-language
  sign uses `data-sign-language-src-en-webm` (etc.) →
  `signLanguageMediaSourcesByLang`. mpc-vidply passes every FAL `sign_language`
  file as format variants.

### Fixed

- Sign language **main view** (source swap): preserve the user’s mute preference and keep
  `player.state.muted` in sync with the `<video>` element so sign-track audio is audible
  when unmuted (controls no longer show “unmuted” while playback stays silent).
- Download button follows the **sign language main-view** source (not the original main file).
- Caption **on/off and track choice** persist in `localStorage` with caption style prefs.

### Changed

- Restoring saved caption display prefs overrides `captionsDefault` and HTML `default` tracks.

## [1.2.29] - 2026-11-18

- Corrected DASH unit test formatting to restore the CI format check.

## [1.2.28] - 2026-11-18

### Fixed

- Quality button `aria-label` includes the visible level text (Auto, 720p, …) so it
  matches the on-screen indicator (WCAG label-content-name-mismatch).
- DASH: re-announce available video representations after `STREAM_INITIALIZED` so the
  quality control appears once dash.js exposes every adaptation (slow loads / CI).

## [1.2.27] - 2026-11-12

### Fixed

- Keep control and transcript/sign-language window icons readable on hover with browser
  custom colors / forced colors, including light-theme icons and the active audio-description badge.

## [1.2.26] - 2026-11-06

### Changed

- Bumped pinned dash.js CDN default and Subresource Integrity hash to **5.3.0** (modern UMD).
- Documentation: dash.js **5.3.0** pin and CDN URL.

## [1.2.25] - 2026-10-29

### Added

- Prettier (`prettier.config.js`, `format` / `format:check` scripts, CI and `npm run verify`).

### Changed

- One-time Prettier pass on `src/`, `tests/`, `build/`, and root config files (aligned with `.editorconfig`: 100 columns, single quotes, semicolons, LF). `demo/` is listed in `.prettierignore`.
- Updated vendored streaming library to hls.js 1.7.4.
- Bumped the pinned hls.js CDN default and Subresource Integrity hash to 1.7.4.
- Documentation: refreshed build output sizes, Node.js 24 requirement, SRI / CDN options, TYPO3 `ship:mpc-vidply` workflow.

## [1.2.24] - 2026-10-23

### Added

- Chromeless YouTube: when the IFrame API exposes a working captions `tracklist`, provider caption tracks appear in the VidPly CC menu (uploaded captions preferred over auto-generated, labeled fallback).

### Changed

- Chromeless YouTube: stop unloading the captions module when the embed caption bridge is active; sidecar `<track>` WebVTT still overrides provider tracks.
- Chromeless YouTube: remove scale/`clip-path` crop masking; the embed iframe fills the aspect-ratio host at 100%.
- Caption style control: shown only when VidPly renders sidecar/native captions, not for YouTube/Vimeo in-frame provider captions alone.

## [1.2.23] - 2026-10-22

### Added

- Fullscreen exit: restore keyboard focus and scroll the player back into view when leaving fullscreen.

### Fixed

- Fullscreen exit: keep the page scroll position instead of jumping when the player leaves fullscreen.
- Chromeless embeds: pause correctly when exiting fullscreen; respect Chromium `Permissions-Policy` autoplay limits (fall back to provider controls when programmatic play is blocked); use privacy-enhanced YouTube host (`youtube-nocookie.com`) where applicable.

## [1.2.22] - 2026-10-20

### Added

- `embedChrome` (default `vidply`) and `embedChromeSoundcloud` (default `provider`): YouTube and Vimeo use chromeless iframes with the VidPly control bar; set `embedChrome: 'provider'` for legacy native embed UI.
- Embed caption hooks: Vimeo text tracks in the CC menu; playlist sidecar WebVTT on embed items.
- `embedProviderLinkButton` (default `true`): "Open on YouTube/Vimeo/SoundCloud" button (new tab) in the VidPly bar for embed sources.
- Docs: how to keep the native YouTube/Vimeo UI (`embedChrome: 'provider'` / `data-embed-chrome="provider"`), embed captions via sidecar WebVTT, speed shortcuts on chromeless embeds, embed demo links.

### Changed

- Mixed playlists keep Prev/Next and the VidPly bar on YouTube/Vimeo tracks (no longer hidden via `vidply-external-controls` when `embedChrome` is `vidply`).

### Fixed

- Chromeless YouTube crop: landscape embeds clip in-frame title/logo bars via centered `scale()` inside the overflow host (fixes black/misaligned frames from legacy padding/transform crop); portrait/Shorts skip crop.
- Chromeless embeds: center play overlay returns on pause; click the video area (wrapper) to play/pause when the iframe is non-interactive.
- YouTube captions are never shown, with VidPly or provider controls (`cc_load_policy: 0`, captions module unloaded); use playlist sidecar WebVTT for captions on YouTube items. Chromeless YouTube: tighter crop + `clip-path` to mask title bars inside the iframe.

- Sidecar WebVTT captions now display on YouTube/Vimeo/SoundCloud: cues are matched against the embed's playback time instead of the idle `<video>` element (which stayed at 0 s, so no caption ever showed).
- Previous/next buttons are hidden when a playlist holds a single track, and synced when the playlist loads (not only on track change).
- Keyboard help and speed shortcuts follow the speed control actually shown in the bar: no "Slower/Faster/Playback speed" rows (and no speed changes via keyboard) for chromeless YouTube/Vimeo, even after a bar rebuild leaves a stale speed button reference.

### Accessibility

- Consistent keyboard focus on the VidPly container for chromeless embeds (`disablekb` / non-interactive iframe surface).

## [1.2.21] - 2026-10-15

### Fixed

- YouTube/Vimeo/SoundCloud: the VidPly control bar, play overlay and spinner stay hidden while the renderer chunk, provider SDK and iframe load (previously visible until the provider's ready event). Recreated playlist players for embed tracks start hidden via the internal `externalEmbed` option; controls come back if the embed fails to load.

### Tests

- Renderer unit tests: controls hidden during YouTube/Vimeo/SoundCloud init and restored on SDK failure; Player tests for early hiding in `initializeRenderer` and the `externalEmbed` option.

## [1.2.20] - 2026-09-25

### Fixed

- Playlists: idle preview for YouTube/Vimeo/SoundCloud first items shows poster + play overlay only (not the default HTML5 control bar before the embed loads).

### Tests

- Playlist unit test: idle external embed uses poster overlay and `vidply-playlist-idle-embed` without loading media.

## [1.2.19] - 2026-09-25

### Fixed

- Playlists on desktop: user-initiated MP4/HLS taps call `player.load()` when the target URL is not already on the media element (native in-gesture play stays on iOS and when the source is already bound), restoring podcast, video, and mixed-media track switches.
- Playlists: idle first track on load — artwork/poster and list UI without prefetching media or auto-playing unless `autoPlayFirst` is enabled (`presentIdleTrack`).
- Playlists: reliable first-click play after async track loads (pending user play); YouTube/Vimeo/SoundCloud switches no longer stutter from stacked autoplay calls; mixed audio/video track changes start via `renderer.play()` after player recreation instead of queuing `Player.play()` while `isChangingTrack`.

### Tests

- Playlist unit tests: `loadPlaylist` expects idle preview when `autoPlayFirst` is false (no automatic `loadTrack(0)`).
- Playlist e2e: start playback before asserting VOD duration, rewind/forward, and sign-language controls (idle preview on load).

## [1.2.18] - 2026-09-25

### Added

- Debug overlay for mobile testing (`?vidplyDebug=1` or `debugOverlay` / `debug` options): media events, play guard hits, and `play()` rejection reasons on screen.

### Fixed

- Keyboard shortcuts after clicking the video surface: focus the player region on pointer use outside controls; only defer Space/Enter on buttons (other keys work while a control is focused).
- Debug overlay: accessible region labeling and keyboard-accessible log panel for axe on debug demo pages.
- Control bar overflow layout checks: cancel deferred timers on destroy so Vitest workers do not run after jsdom teardown.
- Vitest: `vmForks` pool, shared worker isolation, and capped `maxWorkers` (override via `VITEST_MAX_WORKERS`).
- Playlists: one native play path for all platforms — `prepareTrack()` at load, synchronous `renderer.play()` on user tap, UI updates after play; embed tracks still use `Player.load()`.
- Reset play/pause state and overlay when `HTML5Renderer.play()` is rejected; `toggle()` follows the media element for HTML5/HLS/DASH; pending play is consumed after load on iOS too.
- iOS + `deferLoad` / `preload: metadata` (MPC-VidPly default): skip `media.load()` in `HTML5Renderer.ensureLoaded()` so playlist item selection does not block the next play tap; skip playlist `ensureLoaded()` on iOS; do not capture Space on control buttons.
- iPhone playlists (native MP4/HLS): prepare track 0 at page load (`src` + `initializeRenderer`, no `load()`) so the first tap only calls `renderer.play()` in the gesture; prime `element.play()` when play is tapped during renderer init; avoid post-init `play()` when WebKit already started from the tap.
- iPhone playlists (native MP4/HLS): user taps no longer call `Player.load()` — set `src`, init renderer, and `play()` in the gesture chain (same model as single-video); skip prefetch `loadTrack(0)` when `deferLoad` so the first tap is not racing async load.
- iPhone playlists: skip `Player.load()` on user taps when the URL is already on the `<video>` (prefetch/deferLoad); sync play/pause UI from the media element after load and on `emptied` so the pause button does not stay active when WebKit aborted playback.
- Playlists: resume playback after a user-initiated track change when the media element is still paused (including native iOS MP4/HLS); skip post-load `ensureLoaded()` on iOS primed loads so it cannot abort gesture playback.
- iPhone playlists: scope the primed user-gesture path to `isIPhone()` (iPad uses the standard load + `renderer.play()` flow); avoid resetting `video.src` in native HLS init when primed playback is preserved; warm the HLS renderer chunk on playlist load; queue pending play via `element.play()` for native media.
- iPhone playlists: match single-video start — `Player.play` and prefetched tracks call `renderer.play()` in the tap when the source is already on the element (no `readyState` gate); sync `renderer.play()` after priming when switching tracks without a renderer swap.
- Playlists: drop iPhone-only priming/`void load()` branches; use the same `renderer.play()` path as single-video players when the track is already loaded, plus `playsinline` on iOS only.
- iPhone playlists: sync `element.play()` / `renderer.play()` before `await load()` on user taps; preserve playback through `load()`; skip post-load `ensureLoaded()` while the element is already playing.
- iPhone playlists: `loadTrack()` prefetch no longer sets `isChangingTrack` (so the play overlay works while track 0 loads); user taps during track changes sync-play in-gesture; user-initiated loads use background `load()` on iPhone.
- iOS Safari (iPhone/iPad): skip `HTML5Renderer` `load()` during deferred init and playlist `ensureLoaded()` so it cannot race the first user `play()`; queue play until renderer init finishes; reset buffering UI and `hasStartedPlayback` on source changes; clear the buffering spinner when `play()` is rejected.
- iOS playlists: keep native HLS URLs on the `<video>` element (do not clear src like MSE), update src on in-playlist track changes without tearing down the native renderer, and call `play()` in the user-gesture turn via `iosUserGesturePlay` instead of after `await load()`.
- iOS playlists: pass `iosUserGesturePlay` on user-initiated track loads so `Player.load()` does not pause the media element before WebKit accepts `play()`; defer automatic `loadTrack(0)` until the first tap (UI-only `selectTrack(0)` on load); ignore superseded in-flight track loads when the user picks another item quickly.
- iOS first play: `initializeRenderer()` no longer pauses the media element while a user-gesture load is in flight; suppress transient media errors during that window; disable playlist error auto-advance on iOS (TYPO3 init + core manager) so a failed swap cannot walk the list to the last track.
- iOS play button: native MP4/HLS primed `element.play()` in the tap handler with `load()` finishing in the background (no `await` in the gesture turn); prefetch track 0 on load; when media is already loaded, the overlay/control play button calls `renderer.play()` directly in the gesture.
- iOS playlists + `deferLoad`: restore `HTML5Renderer.ensureLoaded()` so prefetch calls `media.load()` (iOS had skipped it, leaving `readyState` at 0 so play could never start); single play entry via `PlaylistManager.play(..., userInitiated)`; do not re-set `video.src` when unchanged.
- Playlists (especially iOS): `loadTrack()` now awaits `player.load()` so track 0 is actually ready on first paint; primed iOS playback survives `load()` (no pause at end of load); play taps during track changes reach the renderer or queue until load finishes.
- Pages no longer scroll on their own while loading: the playlist UI refresh scrolled the active track into view through the document, and `Player.load()` restored a stale window offset. The playlist now scrolls only its own panel, and the scroll-restore calls are gone.
- Play button on iOS Safari: `HTML5Renderer.play()` no longer calls `load()` before `play()`. The extra `load()` put the element back into WebKit's "gesture required" state, so the `play()` in the same tap handler was rejected whenever metadata had not been preloaded (Low Power Mode, cellular).
- Removed the "save and restore window scroll position" workaround from every renderer's `play()`. On iOS the saved offset is read against a layout viewport that shifts with the URL bar, so writing it back moved the page instead of holding it still.
- iOS pseudo-fullscreen keeps the visitor's scroll position: the background is pinned with an offset fixed body instead of being scrolled to the top, and exiting restores the original offset exactly. Which devices use the pseudo-fullscreen overlay is unchanged — all of iOS/iPadOS still does.
- YouTube/Vimeo/SoundCloud on iPhone: external renderers no longer request autoplay on iOS, and the VidPly play overlay is hidden while provider controls are active so taps reach the embed instead of calling `playVideo()` without a usable gesture.
- YouTube renderer: pass `origin` / `widget_referrer` to the IFrame API and drop a strict iframe `referrerpolicy` so embeds work on iOS over HTTP/LAN origins.

## [1.2.17] - 2026-09-24

### Fixed

- YouTube renderer: set IFrame API `playsinline` so inline playback works reliably on iOS Safari.

## [1.2.16] - 2026-09-12

### Changed

- Updated vendored streaming library to hls.js 1.7.3.
- Bumped the pinned hls.js CDN default and Subresource Integrity hash to 1.7.3.

### Tests

- Added Chromium Playwright coverage for `demo/hls-test.html` (pinned hls.js CDN load + hls.js renderer path).
- Added unit tests asserting `HLSRenderer.loadHlsJs()` forwards the 1.7.3 pin/SRI defaults and option overrides.
- Included `hls-test.html` in the axe-core e2e smoke pages; added `npm run test:e2e:install` for local Chromium setup.

## [1.2.15] - 2026-09-02

### Changed

- Updated vendored streaming library to hls.js 1.7.2.
- Bumped the pinned hls.js CDN default and Subresource Integrity hash to 1.7.2.

## [1.2.14] - 2026-08-27

### Added

- Shared layout breakpoint (`75rem`) for right-side playlist panel desktop vs stacked layout.
- Control bar overflow menu on narrow viewports and when left-cluster buttons do not fit; playlist toggle moves to overflow on mobile while previous, play/pause, next, and volume stay visible.

### Fixed

- Buffering spinner centers on the visible media surface (same positioning as the play overlay).
- Video playlists with a right-side panel use overlay controls with auto-hide again; captions are no longer stuck behind always-visible in-flow controls.
- Mixed-media playlists show audio track artwork after switching from a playing video track (poster no longer overwritten on player recreation).
- Playlist panel-right layout survives mixed-media player recreation (video ↔ audio) by restoring `vidply-has-playlist` and applying grid rules from `vidply-playlist-panel-right` alone.
- Audio playlists with a right-side panel no longer stretch the media wrapper to the playlist height; captions, controls, and track info stay under the artwork.
- Play overlay centers on the visible `<video>` surface in right-panel and mobile layouts instead of the full wrapper.
- Play overlay centers on YouTube, Vimeo, and SoundCloud iframes/containers after external renderers hide the host `<video>`.
- Control bar focus outlines no longer clip at narrow widths (`0.125rem` padding on left/right clusters).
- External embed tracks hide duplicate playlist artwork while the privacy consent overlay is visible (including when the host element is still `<video>`).

## [1.2.13] - 2026-08-18

### Fixed

- SoundCloud sets in mixed-media playlists no longer auto-advance to the next playlist entry after the first track; `ended` is emitted only when the last track in the set finishes.

## [1.2.12] - 2026-08-18

### Changed

- Bumped pinned dash.js CDN default and SRI to **5.2.1** (modern UMD).

### Fixed

- Demo dev server: relative nav links no longer drop the `/demo/` prefix when the index is opened as `/demo` (trailing-slash redirect + `serve.json` rewrites for root-level demo URLs).
- Control bar: `[hidden]` on buttons is honored again (CSS no longer forces `display: inline-flex` on hidden controls).
- Live-only UI: Go Live and LIVE badge are omitted from the DOM when `liveStream: false`, or injected/removed under `liveStream: 'auto'` instead of staying visible behind `hidden`.
- VOD controls: HTML5 finite duration and DASH static manifests confirm VOD so restart and skip-forward show on audio/video and DASH VOD streams.
- DASH VOD: parse manifest `type` on `MANIFEST_LOADED` and re-evaluate on `STREAM_INITIALIZED` when `isDynamic()` was not ready yet.
- Playlists: rewind and skip-forward are created for playlist players; sign language uses per-track `signLanguageSrc` from the playlist.

### Tests

- E2E and unit coverage for VOD seek controls, playlist sign language, and DASH/HTML5 live detection.

## [1.2.11] - 2026-08-16

### Fixed

- HLS VOD transcript: fetch every WebVTT segment from segmented subtitle playlists instead of only the first ~6 s segment; invalidate incomplete VTT cache when more TextTrack cues arrive.
- Control bar rebuild: re-apply live/VOD button visibility after `updateControlBar()` so restart and go-live state stays correct when HLS caption buttons are added.
- VOD controls: show the skip-forward button again (live-at-edge keeps it hidden until the viewer falls behind).
- Live/HLS pre-play controls: hide VOD-only skip-forward and restart until the source is confirmed VOD; probe the level playlist on manifest parse so live streams like ARD get correct controls before playback starts.
- Live pre-play controls: restart starts hidden by default; control bar refreshes when the level-playlist probe reports live/VOD.
- Live stream auto-detection: VOD HLS sources (e.g. Apple BipBop) no longer show the LIVE badge — hls.js exposes a finite `liveSyncPosition` for VOD too, so detection now relies on `latestLevelDetails.live` instead.
- Live stream auto-detection: unknown media duration (before HLS level playlists load) no longer triggers the LIVE badge; only `Infinity` duration or an explicit live playlist does.
- Live stream auto-detection: VOD HLS no longer flips to live mode when MSE reports `Infinity` duration during startup; HLS cue polling follows live/VOD mode dynamically so captions keep working after playback begins.

## [1.2.10] - 2026-08-16

### Accessibility

- Transcript window (floating layout): `aria-modal`, Tab focus trap, and background `inert` on player siblings.
- Transcript window: no longer marks the video wrapper (and controls) inert while open; player controls stay operable alongside the transcript panel.
- Caption style dialog: `aria-modal="true"` and Tab focus trap.
- Keyboard help dialog: background `inert` on player siblings while open.
- Progress and volume sliders: `aria-orientation`.
- Playlist listbox options: `aria-selected` instead of `aria-checked`.
- Transcript resize handles: `aria-label` when pointer resize mode is active.

### Added

- Live stream mode (`liveStream: 'auto' | boolean`): auto-detects HLS/DASH/HTML5 live sources, shows a **LIVE** badge instead of duration, hides restart and playback speed, keeps skip-back, and shows skip-forward plus **Go live** only when more than `liveBehindThreshold` seconds behind the live edge (default 5 s). At the live edge the raw timeline is hidden; when behind live the time display shows an offset such as **−12:34**.
- Keyboard shortcuts help: adds a **Live stream controls** section when a live source is detected; hides speed shortcuts and clarifies seek-forward behaviour for live.
- Player API: `isLiveStream()`, `isBehindLive()`, `getLiveSeekRange()`, `seekToLive()`; events `livechange` and `liveedgechange`.
- `showTrackInfo` player option to suppress the standalone `.vidply-track-info` header.

### Changed

- Removed duration from the standalone `.vidply-track-info` header; playlists still show duration in the track-info header when switching tracks.

### Fixed

- HLS live subtitles: auto-select the default subtitle rendition in hls.js when captions or transcript are enabled so rolling WebVTT cues load during live playback.
- HLS live transcript: skip one-shot VTT bulk fetch (only valid for VOD) and build the transcript incrementally from TextTrack cues instead.
- Live transcript: deduplicate rolling HLS cues and append incrementally instead of rebuilding the full list on every subtitle update (fixes doubled lines).
- Live transcript dedupe: bucket subtitle timestamps and ignore near-duplicate lines re-published by hls.js with shifted PTS.
- Live transcript dedupe: widen overlap window to 30 s, scan all entries, and sort chronologically after each sync (fixes segment-overlap duplicates several seconds apart and out-of-order DOM).
- Live transcript: keep syncing after the initial minutes — rolling HLS subtitle windows no longer stop cue-update polling or fragment events when cue count plateaus; autoscroll follows the latest started cue on live streams.
- Captions default on HLS: apply `captionsDefault` when subtitle tracks appear after manifest parse, not only at initial player setup.
- Volume/mute init: apply CMS options atomically after the renderer is ready and ignore late `volumechange` sync while doing so (Chrome timing).
- Persisted player preferences: store a `configKey` from CMS `muted|volume` so stale localStorage no longer overrides backend defaults after editor changes.

### Accessibility

- `TrackInfoView`: expose title, artist, date, description, and the long-description toggle to assistive technologies instead of hiding them with `aria-hidden`; use a labelled `role="region"` and wire the disclosure button with `aria-controls`. Playlist track changes still announce via a dedicated polite live region. Text metadata uses semantic `<p>` elements instead of generic `<div>` wrappers.

## [1.2.9] - 2026-08-15

### Changed

- Updated vendored streaming library to hls.js 1.7.0.
- Bumped the pinned hls.js CDN default and Subresource Integrity hash to 1.7.0.

## [1.2.8] - 2026-08-14

### Changed

- `resumePlayback` now defaults to `false`. Resume-from-last-position must be
  enabled explicitly via player options.

### Added

- `TrackInfoView`: the track-info header above the player can show a collapsible
  long description (`longDescription` on tracks / player options) with a
  sanitised RTE body and accessible show/hide toggle.
- New `playButtonOverlay` option (`'auto' | true | false`, default `'auto'`)
  that allows the centered play button on audio players. On audio the
  overlay is rendered as a real, i18n-labelled `<button>` on top of the
  track artwork — an `<audio>` element offers no click surface — and its
  accessible name follows the play/pause state. `'auto'` keeps the
  previous video-only behaviour, `false` disables the overlay entirely.
- `PlaylistTrack.date`: an optional, **preformatted and already localised**
  publish date. It is rendered in the playlist panel rows
  (`.vidply-playlist-item-date`) and in the now-playing track info
  (`.vidply-track-date`), and is included in the row's `aria-label` so it
  is announced together with title and duration. The library renders the
  string verbatim; locale handling stays with the host application.
- Per-track downloads in playlists: `PlaylistTrack.downloadUrl` (plus optional
  `downloadFormat` and `downloadFileSize`) makes the control bar's download
  button follow the selection — it offers the current track's file, relabels
  itself with that file's format and size, and is hidden on tracks that carry
  no `downloadUrl`. A known `downloadFileSize` also skips the HEAD request the
  button would otherwise send. Playlists that set no track-level URL keep
  using the player-wide `downloadUrl` / `data-vidply-download-url` target.

### Fixed

- Mixed-media playlists loaded YouTube, Vimeo, and SoundCloud tracks two or
  three times when selected from the panel. `PlaylistManager.play()` fired
  `player.play()` on a 100 ms timer before `load()` finished; with the
  renderer still null, `Player.play()` re-entered the playlist and started
  duplicate loads. Track changes now await `load()` before playback, and
  `Player.play()` ignores the playlist fallback while a track change is in
  progress.
- `screenReaderAnnouncements: false` no longer had any effect on play/pause,
  volume, mute, caption, fullscreen and speed announcements. Those moved from
  the keyboard handler onto player events so pointer and touch use announces
  too, and the option check stayed behind. It now gates them again.
  `showNotice()` and the sign-language drag/resize hints keep announcing, as
  suppressing them would leave the action they belong to without feedback.
- Every player announced its own volume to screen readers on page load. A
  volume restored from storage is pushed to the renderer after `ready`, so it
  arrived as a `volumechange` the listener could not tell apart from a real
  one; on a page with two players that meant hearing "Volume 53 percent"
  twice before touching anything. The level is now announced only when it
  actually differs from the last announced one, the way the mute state
  already worked.
- The download button in playlists offered the element-level file for every
  track, so a playlist could only ever hand out one download (usually none at
  all, since streaming manifests have no progressive URL).
- The keyboard help and settings dialogs were unreadable on audio players.
  They are positioned inside the player box, which for audio is just the
  control bar, so `max-height: 80%` squeezed them to about 80 pixels. On
  audio players the overlay is now anchored to the viewport (and layout
  containment is dropped there, since it would otherwise keep the fixed
  overlay trapped inside the player).
- Page content could paint over an open dialog. A dialog escapes the player's
  box but not its stacking context, so a host stylesheet that gives the player
  a stacking level of its own — a common way to lift it over page decoration —
  left anything stacked above that level covering the dialog. The player is now
  lifted to the modal level itself (`vidply-modal-open`) while one is open.

## [1.2.5] - 2026-07-23

### Security

- Poster/artwork URLs are now validated and CSS-escaped before being
  written into the `--vidply-poster-image` custom property, so an
  attacker-influenced poster value can no longer break out of the CSS
  `url(...)` context (`PosterManager`, `Player.load`).
- Metadata-cue directives (`PAUSE` / `FOCUS:` / `#hashtags`) are handled
  by a single, container-scoped processor. The duplicate pipeline in the
  transcript layer that resolved `FOCUS:` selectors document-wide has
  been removed, so an untrusted VTT cue can no longer move focus to
  arbitrary elements on the host page (opt in with
  `metadataDirectives: 'global'` for the old document-wide behaviour).
- The default hls.js and dash.js CDN builds now load with a built-in
  Subresource Integrity hash, so the pinned scripts are verified out of
  the box. A custom `hlsScriptUrl`/`dashScriptUrl` still requires its own
  `*ScriptIntegrity` value; the built-in hash is only applied to the
  pinned default URL.
- Placeholder replacement in `i18n.t()` now inserts values literally, so
  `$`-sequences (`$&`, `$1`, `$$`, `` $` ``) in a substituted value can
  no longer be reinterpreted as `String.prototype.replace` patterns.

### Fixed

- Type declarations are now actually emitted to `dist/types` during the
  build (the `types` entry point was previously dangling because
  `tsc` ran with `noEmit`); CI asserts `dist/types/index.d.ts` exists.
- Removed a duplicate metadata `cuechange`/`loadedmetadata` listener
  registration in the transcript layer that accumulated across source
  changes.
- Renderer selection on source changes now uses a stable `rendererType`
  field instead of `constructor.name`, which minifiers mangle in
  production builds — fixing needless renderer re-creation (or missed
  swaps) in minified bundles.
- Recreating the player for a different track type no longer hangs if the
  new player becomes ready before the `ready` listener is attached; the
  wait resolves immediately when already ready and has a safety timeout.
- Playlist deferred callbacks (auto-play, guard-flag resets, live-region
  clears, focus moves) are now tracked and cancelled on `destroy()`, so
  they can no longer fire against a torn-down player.
- The player now tears down the iOS pseudo-fullscreen fallback in
  `destroy()`, restoring body/document scroll lock, background styles,
  viewport meta and inert siblings if destroyed while pseudo-fullscreen.
- Rebuilding the control bar (feature detection / playlist refresh /
  renderer swap) no longer stacks duplicate player-event listeners,
  `ResizeObserver`s or auto-hide DOM handlers — each control rebuild now
  detaches its previous listeners before re-attaching, and `destroy()`
  removes them all.
- On pages with multiple players, opening a menu (volume, chapters,
  quality, speed, captions, caption-style, overflow) no longer closes or
  toggles another player's open menu: the "already open" lookup is scoped
  to the player's own container instead of the whole document.
- The YouTube video-ID parser no longer folds trailing query/hash
  segments into the ID (e.g. `youtu.be/ID?t=60`, `.../embed/ID?autoplay=1`)
  and now also handles `v` appearing as a later query parameter, `/shorts/`
  and legacy `/v/` paths, and `youtube-nocookie.com`.

### Accessibility

- The draggable/resizable single-letter shortcuts (`d`/`r`) are no longer
  hijacked while typing in a form control or contenteditable, or when a
  modifier (Ctrl/Cmd/Alt) is held (e.g. Ctrl+D, Cmd+R).
- The resume ("Where were we?") prompt now traps Tab/Shift+Tab within the
  dialog while it is open and restores focus to the previously focused
  element (falling back to the play button) when it closes, matching its
  `role="dialog"`/`aria-modal` semantics (WCAG 2.4.3).

### Changed

- Source-URL → renderer detection is consolidated into one
  `classifyRendererType()` helper used by both `_detectRendererClass`
  (which renderer to build) and `shouldChangeRenderer` (whether to swap),
  so the two can no longer drift apart; `youtube-nocookie.com` is now
  recognised as a YouTube source.
- The pinned hls.js/dash.js default-URL + Subresource-Integrity resolution
  is centralised in a shared `loadPinnedScript()` loader, keeping the
  "built-in hash only applies to the pinned default URL" rule in one place.
- Light-theme focus rings and accents now reference the `--vidply-primary`
  custom property instead of a repeated hardcoded `#0a406e`, so theming the
  primary colour restyles them consistently.

### Removed

- Deleted the dead `SettingsDialog` component and its unreachable wiring
  (the settings button was never rendered and `showSettings()` had been a
  no-op stub); the public `showSettings()`/`hideSettings()` methods remain
  as deprecation stubs.

### Build

- The `dev` server dependency (`serve`) is now a pinned devDependency and
  run from the local install instead of being fetched at runtime via
  `npx serve`, removing a runtime supply-chain fetch.
- Production (minified) bundles now emit external source maps: the esbuild
  bundle map is chained through Terser so `dist/prod` / `dist/legacy`
  `.min.js` files map back to the original TypeScript for field debugging.
- CI now runs the unit/integration suite with coverage (`test:coverage`)
  so the configured coverage thresholds actually gate builds; thresholds
  were realigned to the current measured coverage as regression floors.

### Tests

- Added adversarial unit suites for the prototype-pollution sanitiser
  (`Sanitize`) and the poster URL allow-list/CSS-escaping (`UrlSafe`),
  and a dedicated `MetadataAlertsManager` suite covering scoped vs.
  global `FOCUS:` resolution.
- Added regression tests for the `i18n` `$`-escape, the drag/resize
  keyboard-shortcut guards, and the stable renderer-type identifier.
- Strengthened the YouTube `extractVideoId` suite to assert exact IDs
  (query/hash stripped) and cover `?si=` share links, `v` as a later
  query parameter, `/shorts/`, `youtube-nocookie.com`, and `#fragment`s.
- Added unit suites for the `classifyRendererType` URL classifier and the
  `loadPinnedScript` default-URL/SRI resolution rules.

## [1.2.4] - 2026-07-07

### Changed

- GitHub Actions CI: lint and Playwright e2e jobs, GitLab CI pipeline, expanded
  `.editorconfig`, and GitHub Actions artifact/cache actions v6 (Node 24).

### Fixed

- ESLint CI failures: `no-this-alias` in `MediaSessionManager` and implicit
  coercion warnings in player/renderers.

## [1.2.3] - 2026-06-27

### Added

- Caption preferences persist across sessions: the player remembers whether
  captions were turned on/off and which language was selected, restoring that
  choice on the next visit (preserving the last language even while captions
  are off).

### Changed

- Keyboard-shortcuts help dialog now lists only the shortcuts relevant to each
  player. Feature shortcuts (captions, caption styling, speed, quality,
  chapters, transcript, fullscreen) appear only when that feature is available,
  and the list is rebuilt on open so later-loading features (e.g. HLS
  captions/qualities) show up once ready.

## [1.2.2] - 2026-06-27

### Added

- Media Session API integration (`mediaSession` option, default on): exposes
  now-playing metadata (title/artist/album/artwork) and routes OS / lock-screen /
  notification / headset controls (play, pause, stop, seek, and previous/next
  track for playlists) back into the player. New `title`/`artist`/`album` options
  feed the metadata; playlist items take precedence. Position state is reported
  to the OS scrubber and degrades silently where unsupported.
- Keyboard-shortcuts help dialog: a focus-trapped, screen-reader-friendly modal
  listing the active key bindings. Reachable via a new control-bar help button
  (`helpButton` option, default on), the `?` keyboard shortcut, and the
  `player.toggleKeyboardHelp()` / `showKeyboardHelp()` / `hideKeyboardHelp()`
  API. Fully translated (en, de, es, fr, ja).

### Fixed

- Media Session: on pages with multiple players, the OS controls now drive the
  player that is actually playing. The single, document-global
  `navigator.mediaSession` is claimed by the most-recently-played player;
  background players no longer hijack it on init or wipe it on destroy. Fixes
  play/pause/seek/next/prev appearing in the OS dialog but doing nothing.

## [1.2.1] - 2026-06-14

### Added

- `descriptionSpeechManager` with mode routing, options, events and tests.
- Audio-description-mode documentation and demo page.

### Changed

- Lazy-load audio-description and sign-language chunks only when their content is present.
- Updated devDependencies and rebuilt `dist`.
- Enforce LF line endings via `.gitattributes`.

## [1.2.0] - 2026-06-04

### Changed

- Code-review hardening: accessibility, memory-leak, bundle-size and type-safety fixes.

## [1.1.19] - 2026-05-29

### Changed

- Updated vendored streaming libraries to hls.js 1.6.16 and dash.js 5.2.0.
- Bumped the pinned hls.js and dash.js CDN defaults to 1.6.16 and 5.2.0.

## [1.1.18] - 2026-05-18

### Fixed

- Video poster `max-width`/`width`.
- Auto-float PiP not redocking when scrolling back up.

## [1.1.17] - 2026-05-05

### Changed

- Removed `.npmrc` from version control.

## [1.1.16] - 2026-05-05

### Added

- Keep the transcript out of the mini-player and decorate the vacated slot with a centred PiP glyph.

### Changed

- Dropped ~2.1k lines of dead legacy code and plugged document/window listener leaks (-18% ESM bundle); sign-language mode badges are now translatable DOM nodes.
- Strict TypeScript: eliminated all `any`, dropped `eslint-disable`, fixed 91 lint warnings.
- Build now targets Node 24.

### Fixed

- White color in batches.
- README↔types drift check handles generics, nested-paren defaults and inherited EventEmitter methods.

## [1.1.15] - 2026-05-03

### Fixed

- Playwright tests.

## [1.1.12] - 2026-05-03

### Fixed

- Playwright tests.

## [1.1.11] - 2026-05-03

### Fixed

- Small `h1` fix and forwarding to the demo.

## [1.1.10] - 2026-05-03

### Changed

- Security/accessibility/quality audit.

### Fixed

- Mixed-playlist handling.
- Captions & transcript: full VTT fetch, HLS support and endonym labels.

## [1.1.9] - 2026-04-25

### Fixed

- DASH renderer: predictable initial audio-track selection.
- DASH track with label "null" but a valid language code (e.g. `de`).
- Pinned dash.js to 5.1.1.
- Console errors with preview images in HLS and DASH.
- Show captions and `lang` attributes on the language switcher.

## [1.1.8] - 2026-04-25

### Changed

- Updated terser dependencies.

## [1.1.7] - 2026-04-23

### Changed

- Maintenance release (version bump only).

## [1.1.6] - 2026-04-23

### Fixed

- Tooltip chevron stayed gray when the player is in light mode.
- Label the desktop volume button as "Volume <percent>%" instead of "Mute".

## [1.1.5] - 2026-04-21

### Fixed

- Resize handling for the floating/PiP player.

## [1.1.4] - 2026-04-21

### Added

- `FloatingPlayerManager` / PiP player module.
- Show file format and size on the download button label/tooltip.

## [1.1.3] - 2026-04-19

### Changed

- Refreshed docs and demos (TypeScript migration, SoundCloud renderer, buffering spinner, download button, native iOS HLS bridge).

### Fixed

- Sync the hls.js subtitle track on language switch and listen for `textcuesupdate`.

## [1.1.2] - 2026-04-17

### Fixed

- Listen to `SUBTITLE_FRAG_PROCESSED` for HLS subtitles.

## [1.1.1] - 2026-04-16

### Added

- Buffering spinner.

## [1.1.0] - 2026-04-16

### Added

- Buffering spinner shown until the media can play.

### Changed

- Converted ES modules to strict TypeScript; updated build and type definitions.

## [1.0.51] - 2026-04-14

### Added

- Download capability.

## [1.0.50] - 2026-04-12

### Added

- MPEG-DASH streaming support via dash.js.
- Captions, transcript and quality controls on Apple platforms via the native HLS TextTrack API.

### Fixed

- Show the menu button in fullscreen on iOS.

### Changed

- Updated HTML feature sections and README for DASH support.

## [1.0.45] - 2026-04-03

### Fixed

- Volume dot.

## [1.0.44] - 2026-04-03

### Accessibility

- WCAG 2.2 AA compliance: target size and dragging movements.

### Changed

- npm esbuild update.

## [1.0.43] - 2026-03-27

### Added

- Testing example video and audio.

### Changed

- npm updates (vitest, esbuild).

### Fixed

- Duration display and seek-forward in Firefox when the duration field is empty.
- Audio-description source init timing; demo pages use `data-vidply` auto-init.
- Removed unused CSS in demo files.

## [1.0.42] - 2026-02-22

### Fixed

- Set duration on initial load.

## [1.0.41] - 2026-02-21

### Added

- Dynamic HLS subtitle handling and light-theme fixes.

### Changed

- Updated copyright and docs.

### Fixed

- Removed a blocked Akamai video from the HLS stream page.

## [1.0.40] - 2026-02-11

### Fixed

- Transcript dialog overflow for full-width video players (WCAG 1.4.10).

## [1.0.39] - 2026-02-09

### Fixed

- Removed the browser fallback message.

## [1.0.38] - 2026-02-09

### Added

- vitest and Playwright tests.

### Changed

- esbuild update to 0.2.73.

### Fixed

- HTML5 validation errors for accessibility and media elements.

## [1.0.37] - 2026-02-01

### Added

- Sign-language display-mode option and a new PiP icon.
- Single-player and playlist test pages.

### Fixed

- Comprehensive fullscreen mode improvements.
- Close fullscreen when external media is in the playlist preview list.

## [1.0.35] - 2026-01-05

### Added

- Sign-language touch drag/resize via Pointer Events.

### Fixed

- Numerous iOS playlist fixes.
- Mobile overflow-menu height when positioned below the trigger.
- Aspect ratio applied only for the Vimeo/YouTube layer.
- Keyboard drag mode.

## [1.0.34] - 2026-01-01

### Fixed

- Audio artwork in mixed playlists when present.

## [1.0.33] - 2025-12-27

### Added

- Playlist selection loads metadata without autoplay; shows initial duration; defers loading audio/video/HLS files until play.

### Changed

- Updated docs and demo files.

## [1.0.32] - 2025-12-25

### Changed

- npm update.

### Fixed

- Hide the speed control for HLS streams (detected by `.m3u8` source).
- Removed outdated JS.

## [1.0.31] - 2025-12-22

### Added

- Video preview thumbnails and auto-poster generation in playlists.

## [1.0.30] - 2025-12-22

### Added

- Video preview thumbnails and auto-poster generation.

### Changed

- esbuild update.

## [1.0.29] - 2025-12-16

### Added

- Transcript: always show descriptions and swap tracks for audio-described videos.

### Fixed

- Audio-description caption-track swapping in playlists.

## [1.0.28] - 2025-12-15

### Fixed

- Added a missing translation.

## [1.0.27] - 2025-12-14

### Added

- Mixed playlist.

## [1.0.26] - 2025-12-12

### Fixed

- vidply language-detection lazy-loading.

## [1.0.25] - 2025-12-11

### Added

- Ship the `dist` directory on GitHub.
- ESM optimization with legacy code as an option.

## [1.0.24] - 2025-12-10

### Changed

- Maintenance release (version bump only).

## [1.0.23] - 2025-12-10

### Added

- `scrollIntoView` for keyboard navigation in all menu popups.

## [1.0.22] - 2025-12-03

### Changed

- Reworked theming: added a WCAG-compliant light mode with `color-scheme`, then removed light-mode support in favor of rem units.

## [1.0.21] - 2025-12-01

### Added

- Optional poster image for audio in single and playlist mode.

### Fixed

- Playlist accessibility and auto-scroll.
- Added a title to the quality button; added the quality button to Chrome in HLS mode.
- Added playlist translations.

## [1.0.20] - 2025-11-20

### Fixed

- iOS fullscreen issues where videos were positioned incorrectly and playlists weren't swipeable.

## [1.0.19] - 2025-11-20

### Added

- Horizontal auto-hiding playlist panel for fullscreen mode.
- New clock icon for timestamp show/hide.
- Playlist: WCAG accessibility and declarative configuration.

### Changed

- Transcript: improved semantic HTML and screen-reader UX.

### Fixed

- Portal fullscreen menus to container level so they appear above the playlist panel (WCAG).
- Fullscreen playlist overlay positioning in portrait mode.
- Prevented doubled screen-reader announcements for transcript autoscroll.
- Menu layout: prevent horizontal scrollbars and improve fullscreen display.
- Unique chapters icon to avoid duplication with the playlist toggle.
- Removed unused code.

## [1.0.18] - 2025-11-18

### Added

- Footer on all demo pages with improved accessibility.

### Changed

- Improved accessibility and screen-reader support.

### Fixed

- Transcript timestamp now hidden by default and made optional.

## [1.0.17] - 2025-11-17

### Added

- iOS fullscreen support with a pseudo-fullscreen fallback.
- Improved form labels and screen-reader support for time displays.

### Fixed

- Multi-player IDs and iOS sign-language playback.
- Keyboard navigation and ARIA semantics in settings menus.
- iOS touch events and drag-and-drop on touch devices.
- Landscape-mode problems on touch devices.
- Mute button on touch devices without a slider.
- Fullscreen button in landscape mode.
- Remove the overflow menu in landscape or on desktop > 768px.

## [1.0.16] - 2025-11-16

### Fixed

- Build all `dist` files.

## [1.0.15] - 2025-11-16

### Changed

- Updated docs and demo pages.

## [1.0.14] - 2025-11-16

### Added

- Responsive overflow menu and transcript view for audio players.
- Improved drag/resize button labels with shortcuts and full i18n support.
- `forced-colors` support for control icons.

### Changed

- Optimized mobile UX with dynamic caption/overlay positioning and accessibility improvements.
- Mobile view breakpoint set to 768px.

### Fixed

- Audio-description toggle with caption-based sync for differing video lengths.
- Moved the time display beside the progress bar.

## [1.0.12] - 2025-11-15

### Fixed

- Poster 404 error when enabling audio description.

## [1.0.11] - 2025-11-15

### Added

- Multi-language support for sign-language video.
- Settings menu in the sign-language video header.
- License.

### Changed

- Refactored the i18n system and improved accessibility.
- Switched the default language to English.

### Fixed

- Accessible labels on language select boxes.
- Sign-language settings-menu positioning, keyboard navigation and resize-icon display.
- Dropdown menu focus and closing behavior; improved focus management for menus and dialogs.
- HTML validation and CSS parse errors.

## [1.0.10] - 2025-11-09

### Changed

- Improved transcript accessibility and audio-description toggling.

## [1.0.9] - 2025-11-08

### Fixed

- Improved transcript language selector and fixed caption timelines.
- Added audio description to the first video; synced demo code blocks with implementations.

## [1.0.8] - 2025-11-05

### Changed

- Improved audio description with source and track swapping.

## [1.0.7] - 2025-10-31

### Changed

- Better contrast on demo pages and in the player.

### Fixed

- Prevent drag on UI interactions; complete i18n support.

## [1.0.6] - 2025-10-27

### Changed

- npm esbuild update.

### Fixed

- Added `playsinline` support for iOS/Android mobile playback.
- Video dimensions not resetting when exiting fullscreen with ESC.

## [1.0.5] - 2025-10-15

### Added

- Internationalized time display and duration formatting.

## [1.0.4] - 2025-10-15

### Added

- Enhanced playlist accessibility and UX.

### Fixed

- No more focus hijacking on load.
- Replaced the visual time format with natural language for screen readers.

## [1.0.3] - 2025-10-13

### Added

- Comprehensive keyboard navigation and accessibility.

### Fixed

- Only show the caption container when text is active.

## [1.0.2] - 2025-10-12

### Fixed

- Correct z-index stacking and sign-language video placement.
- Sign-language video positioned relative to the controls.
- Removed the circle from the sign-language SVG.
- Caption popups positioned above the play control with shorter popups.

## [1.0.1] - 2025-10-12

### Added

- Working sign-language demo page.

## [1.0.0] - 2025-10-11

- Initial release of the vidply accessible media player.

[1.2.34]: https://github.com/MatthiasPeltzer/vidply/compare/v1.2.33...v1.2.34
[1.2.33]: https://github.com/MatthiasPeltzer/vidply/compare/v1.2.32...v1.2.33
[1.2.32]: https://github.com/MatthiasPeltzer/vidply/compare/v1.2.31...v1.2.32
[1.2.31]: https://github.com/MatthiasPeltzer/vidply/compare/v1.2.30...v1.2.31
[1.2.30]: https://github.com/MatthiasPeltzer/vidply/compare/v1.2.29...v1.2.30
[1.2.29]: https://github.com/MatthiasPeltzer/vidply/compare/v1.2.28...v1.2.29
[1.2.28]: https://github.com/MatthiasPeltzer/vidply/compare/v1.2.27...v1.2.28
[1.2.27]: https://github.com/MatthiasPeltzer/vidply/compare/v1.2.26...v1.2.27
[1.2.26]: https://github.com/MatthiasPeltzer/vidply/compare/v1.2.25...v1.2.26
[1.2.25]: https://github.com/MatthiasPeltzer/vidply/compare/v1.2.24...v1.2.25
[1.2.24]: https://github.com/MatthiasPeltzer/vidply/compare/v1.2.23...v1.2.24
[1.2.23]: https://github.com/MatthiasPeltzer/vidply/compare/v1.2.22...v1.2.23
[1.2.22]: https://github.com/MatthiasPeltzer/vidply/compare/v1.2.21...v1.2.22
[1.2.21]: https://github.com/MatthiasPeltzer/vidply/compare/v1.2.20...v1.2.21
[1.2.20]: https://github.com/MatthiasPeltzer/vidply/compare/v1.2.19...v1.2.20
[1.2.19]: https://github.com/MatthiasPeltzer/vidply/compare/v1.2.18...v1.2.19
[1.2.18]: https://github.com/MatthiasPeltzer/vidply/compare/v1.2.17...v1.2.18
[1.2.17]: https://github.com/MatthiasPeltzer/vidply/compare/v1.2.16...v1.2.17
[1.2.16]: https://github.com/MatthiasPeltzer/vidply/compare/v1.2.15...v1.2.16
[1.2.15]: https://github.com/MatthiasPeltzer/vidply/compare/v1.2.14...v1.2.15
[1.2.14]: https://github.com/MatthiasPeltzer/vidply/compare/v1.2.13...v1.2.14
[1.2.13]: https://github.com/MatthiasPeltzer/vidply/compare/v1.2.12...v1.2.13
[1.2.12]: https://github.com/MatthiasPeltzer/vidply/compare/v1.2.11...v1.2.12
[1.2.11]: https://github.com/MatthiasPeltzer/vidply/compare/v1.2.10...v1.2.11
[1.2.10]: https://github.com/MatthiasPeltzer/vidply/compare/v1.2.9...v1.2.10
[1.2.9]: https://github.com/MatthiasPeltzer/vidply/compare/v1.2.8...v1.2.9
[1.2.8]: https://github.com/MatthiasPeltzer/vidply/compare/v1.2.7...v1.2.8
[1.2.7]: https://github.com/MatthiasPeltzer/vidply/compare/v1.2.6...v1.2.7
[1.2.6]: https://github.com/MatthiasPeltzer/vidply/compare/v1.2.5...v1.2.6
[1.2.5]: https://github.com/MatthiasPeltzer/vidply/compare/v1.2.4...v1.2.5
[1.2.4]: https://github.com/MatthiasPeltzer/vidply/compare/v1.2.3...v1.2.4
[1.2.3]: https://github.com/MatthiasPeltzer/vidply/compare/v1.2.2...v1.2.3
[1.2.2]: https://github.com/MatthiasPeltzer/vidply/compare/v1.2.1...v1.2.2
[1.2.1]: https://github.com/MatthiasPeltzer/vidply/compare/v1.2.0...v1.2.1
[1.2.0]: https://github.com/MatthiasPeltzer/vidply/compare/v1.1.19...v1.2.0
[1.1.19]: https://github.com/MatthiasPeltzer/vidply/compare/v1.1.18...v1.1.19
[1.1.18]: https://github.com/MatthiasPeltzer/vidply/compare/v1.1.17...v1.1.18
[1.1.17]: https://github.com/MatthiasPeltzer/vidply/compare/v1.1.16...v1.1.17
[1.1.16]: https://github.com/MatthiasPeltzer/vidply/compare/v1.1.15...v1.1.16
[1.1.15]: https://github.com/MatthiasPeltzer/vidply/compare/v1.1.12...v1.1.15
[1.1.12]: https://github.com/MatthiasPeltzer/vidply/compare/v1.1.11...v1.1.12
[1.1.11]: https://github.com/MatthiasPeltzer/vidply/compare/v1.1.10...v1.1.11
[1.1.10]: https://github.com/MatthiasPeltzer/vidply/compare/v1.1.9...v1.1.10
[1.1.9]: https://github.com/MatthiasPeltzer/vidply/compare/v1.1.8...v1.1.9
[1.1.8]: https://github.com/MatthiasPeltzer/vidply/compare/v1.1.7...v1.1.8
[1.1.7]: https://github.com/MatthiasPeltzer/vidply/compare/v1.1.6...v1.1.7
[1.1.6]: https://github.com/MatthiasPeltzer/vidply/compare/v1.1.5...v1.1.6
[1.1.5]: https://github.com/MatthiasPeltzer/vidply/compare/v1.1.4...v1.1.5
[1.1.4]: https://github.com/MatthiasPeltzer/vidply/compare/v1.1.3...v1.1.4
[1.1.3]: https://github.com/MatthiasPeltzer/vidply/compare/v1.1.2...v1.1.3
[1.1.2]: https://github.com/MatthiasPeltzer/vidply/compare/v1.1.1...v1.1.2
[1.1.1]: https://github.com/MatthiasPeltzer/vidply/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/MatthiasPeltzer/vidply/compare/v1.0.51...v1.1.0
[1.0.51]: https://github.com/MatthiasPeltzer/vidply/compare/v1.0.50...v1.0.51
[1.0.50]: https://github.com/MatthiasPeltzer/vidply/compare/v1.0.45...v1.0.50
[1.0.45]: https://github.com/MatthiasPeltzer/vidply/compare/v1.0.44...v1.0.45
[1.0.44]: https://github.com/MatthiasPeltzer/vidply/compare/v1.0.43...v1.0.44
[1.0.43]: https://github.com/MatthiasPeltzer/vidply/compare/v1.0.42...v1.0.43
[1.0.42]: https://github.com/MatthiasPeltzer/vidply/compare/v1.0.41...v1.0.42
[1.0.41]: https://github.com/MatthiasPeltzer/vidply/compare/v1.0.40...v1.0.41
[1.0.40]: https://github.com/MatthiasPeltzer/vidply/compare/v1.0.39...v1.0.40
[1.0.39]: https://github.com/MatthiasPeltzer/vidply/compare/v1.0.38...v1.0.39
[1.0.38]: https://github.com/MatthiasPeltzer/vidply/compare/v1.0.37...v1.0.38
[1.0.37]: https://github.com/MatthiasPeltzer/vidply/compare/v1.0.35...v1.0.37
[1.0.35]: https://github.com/MatthiasPeltzer/vidply/compare/v1.0.34...v1.0.35
[1.0.34]: https://github.com/MatthiasPeltzer/vidply/compare/v1.0.33...v1.0.34
[1.0.33]: https://github.com/MatthiasPeltzer/vidply/compare/v1.0.32...v1.0.33
[1.0.32]: https://github.com/MatthiasPeltzer/vidply/compare/v1.0.31...v1.0.32
[1.0.31]: https://github.com/MatthiasPeltzer/vidply/compare/v1.0.30...v1.0.31
[1.0.30]: https://github.com/MatthiasPeltzer/vidply/compare/v1.0.29...v1.0.30
[1.0.29]: https://github.com/MatthiasPeltzer/vidply/compare/v1.0.28...v1.0.29
[1.0.28]: https://github.com/MatthiasPeltzer/vidply/compare/v1.0.27...v1.0.28
[1.0.27]: https://github.com/MatthiasPeltzer/vidply/compare/v1.0.26...v1.0.27
[1.0.26]: https://github.com/MatthiasPeltzer/vidply/compare/v1.0.25...v1.0.26
[1.0.25]: https://github.com/MatthiasPeltzer/vidply/compare/v1.0.24...v1.0.25
[1.0.24]: https://github.com/MatthiasPeltzer/vidply/compare/v1.0.23...v1.0.24
[1.0.23]: https://github.com/MatthiasPeltzer/vidply/compare/v1.0.22...v1.0.23
[1.0.22]: https://github.com/MatthiasPeltzer/vidply/compare/v1.0.21...v1.0.22
[1.0.21]: https://github.com/MatthiasPeltzer/vidply/compare/v1.0.20...v1.0.21
[1.0.20]: https://github.com/MatthiasPeltzer/vidply/compare/v1.0.19...v1.0.20
[1.0.19]: https://github.com/MatthiasPeltzer/vidply/compare/v1.0.18...v1.0.19
[1.0.18]: https://github.com/MatthiasPeltzer/vidply/compare/v1.0.17...v1.0.18
[1.0.17]: https://github.com/MatthiasPeltzer/vidply/compare/v1.0.16...v1.0.17
[1.0.16]: https://github.com/MatthiasPeltzer/vidply/compare/v1.0.15...v1.0.16
[1.0.15]: https://github.com/MatthiasPeltzer/vidply/compare/v1.0.14...v1.0.15
[1.0.14]: https://github.com/MatthiasPeltzer/vidply/compare/v1.0.12...v1.0.14
[1.0.12]: https://github.com/MatthiasPeltzer/vidply/compare/v1.0.11...v1.0.12
[1.0.11]: https://github.com/MatthiasPeltzer/vidply/compare/v1.0.10...v1.0.11
[1.0.10]: https://github.com/MatthiasPeltzer/vidply/compare/v1.0.9...v1.0.10
[1.0.9]: https://github.com/MatthiasPeltzer/vidply/compare/v1.0.8...v1.0.9
[1.0.8]: https://github.com/MatthiasPeltzer/vidply/compare/v1.0.7...v1.0.8
[1.0.7]: https://github.com/MatthiasPeltzer/vidply/compare/v1.0.6...v1.0.7
[1.0.6]: https://github.com/MatthiasPeltzer/vidply/compare/v1.0.5...v1.0.6
[1.0.5]: https://github.com/MatthiasPeltzer/vidply/compare/v1.0.4...v1.0.5
[1.0.4]: https://github.com/MatthiasPeltzer/vidply/compare/v1.0.3...v1.0.4
[1.0.3]: https://github.com/MatthiasPeltzer/vidply/compare/v1.0.2...v1.0.3
[1.0.2]: https://github.com/MatthiasPeltzer/vidply/compare/v1.0.1...v1.0.2
[1.0.1]: https://github.com/MatthiasPeltzer/vidply/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/MatthiasPeltzer/vidply/releases/tag/v1.0.0
