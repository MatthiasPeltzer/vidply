// Automated axe-core/playwright accessibility smoke test.
// Runs against the demo pages and asserts WCAG 2.2 AA + jurisdictional rules.

import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// The YouTube and Vimeo pages are left out: their iframes hold third-party
// documents that VidPly cannot change.
const PAGES = [
  '/demo/',
  '/demo/demo.html',
  '/demo/demo-de.html',
  '/demo/demo-es.html',
  '/demo/demo-fr.html',
  '/demo/demo-it.html',
  '/demo/demo-jp.html',
  '/demo/single-player-video.html',
  '/demo/single-player-video-sign-main.html',
  '/demo/single-player-vtt-speech.html',
  '/demo/single-player-audio.html',
  '/demo/single-player-hls.html',
  '/demo/single-player-dash.html',
  '/demo/single-player-soundcloud.html',
  '/demo/single-playlist.html',
  '/demo/playlist-video.html',
  '/demo/playlist-audio.html',
  '/demo/playlist-mixed.html',
  '/demo/hls-test.html',
  '/demo/dash-test.html'
];

// Rules below "serious" that must pass as well.
const REQUIRED_RULES = ['landmark-unique', 'label-content-name-mismatch'];

const SOUNDCLOUD_API = `
  window.SC = {
    Widget: Object.assign(
      () => ({
        bind(event, callback) {
          if (event === 'ready') setTimeout(callback, 0);
        },
        unbind() {},
        getDuration(callback) { callback(60000); },
        getVolume(callback) { callback(100); },
        getCurrentSound(callback) { callback({ title: 'Stub' }); },
        setVolume() {},
        play() {},
        pause() {},
        seekTo() {}
      }),
      {
        Events: {
          READY: 'ready', PLAY: 'play', PAUSE: 'pause', FINISH: 'finish', SEEK: 'seek',
          PLAY_PROGRESS: 'playProgress', LOAD_PROGRESS: 'loadProgress', ERROR: 'error'
        }
      }
    )
  };
`;

/** Serve a local widget, so the page is checked without SoundCloud's own document. */
async function stubSoundCloud(page) {
  await page.route('https://w.soundcloud.com/**', (route) =>
    route.request().url().includes('/player/api.js')
      ? route.fulfill({ contentType: 'text/javascript', body: SOUNDCLOUD_API })
      : route.fulfill({
          contentType: 'text/html',
          body: '<!doctype html><html lang="en"><title>Widget</title><p>Widget</p></html>'
        })
  );
}

/** Scroll through the page, so players that wait for the viewport get set up. */
async function scrollThroughPage(page) {
  await page.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += window.innerHeight / 2) {
      window.scrollTo({ top: y, behavior: 'instant' });
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  });
}

for (const path of PAGES) {
  test(`axe-core: ${path} has no critical/serious violations`, async ({ page }) => {
    test.slow();
    await stubSoundCloud(page);
    await page.goto(path);
    await scrollThroughPage(page);
    // Live streams keep loading segments, so an idle network is not guaranteed.
    await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});

    if (path.includes('soundcloud')) {
      await expect(page.locator('iframe[src*="w.soundcloud.com"]')).toHaveAttribute('title', /\S/);
    }

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
      .analyze();

    const blocking = results.violations.filter(
      (v) => v.impact === 'critical' || v.impact === 'serious' || REQUIRED_RULES.includes(v.id)
    );

    if (blocking.length > 0) {
      console.log(JSON.stringify(blocking, null, 2));
    }

    expect(blocking).toEqual([]);
  });
}
