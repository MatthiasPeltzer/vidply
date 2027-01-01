/**
 * E2E Tests: several players on one page, teardown, shortcuts, floating focus
 * and fillContainer, run against the production build.
 */

import { test, expect } from '@playwright/test';

const VIDEO = (id) => `
  <video id="${id}" src="/demo/media/wwa.mp4" preload="metadata">
    <track kind="captions" src="/demo/media/wwa_captions_en.vtt" srclang="en" label="English">
  </video>`;

async function openPage(page, body) {
  await page.route('**/demo/regression-fixture.html', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><html lang="en"><head><title>Fixture</title>
        <link rel="stylesheet" href="/dist/vidply.min.css"></head><body>${body}
        <script type="module">
          import { Player } from '/dist/prod/vidply.esm.min.js';
          window.VidPlyPlayer = Player;
          window.createPlayer = (id, options) =>
            new Promise((resolve) => {
              const player = new Player(document.getElementById(id), options);
              window[id + 'Player'] = player;
              player.once('ready', () => resolve());
            });
        </script></body></html>`
    })
  );
  await page.goto('/demo/regression-fixture.html');
  await page.waitForFunction(() => window.createPlayer);
}

test('a player destroyed during init leaves nothing behind', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openPage(page, VIDEO('one'));

  const readyCalls = await page.evaluate(async () => {
    let calls = 0;
    const player = new window.VidPlyPlayer(document.getElementById('one'), {
      language: 'de',
      onReady: () => calls++
    });
    player.on('ready', () => calls++);
    await Promise.resolve();
    player.destroy();
    await new Promise((resolve) => setTimeout(resolve, 1000));
    return calls;
  });

  expect(readyCalls).toBe(0);
  await expect(page.locator('.vidply-player')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('two players keep their own language and region names', async ({ page }) => {
  await openPage(page, VIDEO('german') + VIDEO('spanish'));
  await page.evaluate(async () => {
    await window.createPlayer('german', { language: 'de' });
    await window.createPlayer('spanish', { language: 'es' });
  });
  const players = page.locator('.vidply-player');

  await expect(players.nth(0).locator('.vidply-play-pause')).toHaveAttribute(
    'aria-label',
    'Abspielen'
  );
  await expect(players.nth(1).locator('.vidply-play-pause')).toHaveAttribute(
    'aria-label',
    'Reproducir'
  );

  // Labels written after the second player exists must stay German as well.
  await page.evaluate(() => {
    window.germanPlayer.element.muted = true;
    return window.germanPlayer.play();
  });
  await expect(players.nth(0).locator('.vidply-play-pause')).toHaveAttribute('aria-label', 'Pause');
  await page.evaluate(() => window.germanPlayer.pause());
  await expect(players.nth(0).locator('.vidply-play-pause')).toHaveAttribute(
    'aria-label',
    'Abspielen'
  );

  const names = await page
    .locator('[role="region"]')
    .evaluateAll((regions) => regions.map((region) => region.getAttribute('aria-label')));
  expect(new Set(names).size).toBe(names.length);
});

test('the first T press opens the transcript', async ({ page }) => {
  await openPage(page, VIDEO('one'));
  await page.evaluate(() => window.createPlayer('one', {}));
  await page.locator('.vidply-player').focus();

  await page.keyboard.press('t');
  await expect(page.locator('.vidply-transcript-window')).toBeVisible();

  await page.evaluate(() => window.onePlayer.container.focus());
  await page.keyboard.press('t');
  await expect(page.locator('.vidply-transcript-window')).toBeHidden();
});

test('scroll-triggered floating keeps focus outside the player', async ({ page }) => {
  await openPage(
    page,
    `<div style="max-width: 640px">${VIDEO('one')}</div>
     <div style="height: 2000px"></div><input id="field" aria-label="Field">
     <div style="height: 1000px"></div>`
  );
  await page.evaluate(async () => {
    await window.createPlayer('one', { floating: true });
    window.onePlayer.element.muted = true;
    await window.onePlayer.play();
  });
  await page.waitForFunction(() => window.onePlayer.state.playing);

  await page.locator('#field').focus();
  await page.waitForFunction(() => window.onePlayer.state.floating === 'auto');
  await page.keyboard.type('abc');
  await expect(page.locator('#field')).toBeFocused();
  await expect(page.locator('#field')).toHaveValue('abc');

  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.waitForFunction(() => !window.onePlayer.state.floating);
  await expect(page.locator('#field')).toBeFocused();
});

for (const viewport of [
  { width: 1280, height: 800 },
  { width: 375, height: 700 }
]) {
  test(`fillContainer fills its parent at ${viewport.width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize(viewport);
    await openPage(page, `<div id="box" style="height: 500px">${VIDEO('one')}</div>`);
    await page.evaluate(() => window.createPlayer('one', { fillContainer: true }));
    const box = (selector) => page.locator(selector).boundingBox();

    await expect.poll(async () => Math.round((await box('.vidply-player')).height)).toBe(500);
    const player = await box('.vidply-player');
    const video = await box('.vidply-video-wrapper > video');
    const controls = await box('.vidply-controls');
    expect(video.height).toBeGreaterThan(300);
    expect(controls.y + controls.height).toBeLessThanOrEqual(player.y + player.height + 1);
    await page.screenshot({ path: testInfo.outputPath('fill-container.png') });
  });
}

const BROKEN = [
  { src: '/demo/media/missing.mpd', type: 'application/dash+xml' },
  { src: '/demo/media/missing.m3u8', type: 'application/x-mpegURL' },
  { src: '/demo/media/missing.mp4', type: 'video/mp4' }
];
const WORKING = { src: '/demo/media/wwa.mp4', type: 'video/mp4' };

const sourceTags = (sources) =>
  sources.map(({ src, type }) => `<source src="${src}" type="${type}">`).join('');

const isPlaying = (page) =>
  page.waitForFunction(
    () => {
      const { element } = window.onePlayer;
      return element.currentSrc.endsWith('/wwa.mp4') && !element.paused && element.currentTime > 0;
    },
    undefined,
    { timeout: 20000 }
  );

test.describe('source fallbacks', () => {
  for (const sources of [
    [...BROKEN, WORKING],
    [BROKEN[1], BROKEN[2], WORKING],
    [BROKEN[2], WORKING]
  ]) {
    const name = sources.map(({ src }) => src.split('.').pop()).join(' > ');

    test(`single player reaches the working source: ${name}`, async ({ page }) => {
      await openPage(page, `<video id="one" muted>${sourceTags(sources)}</video>`);
      await page.evaluate(async () => {
        window.errors = 0;
        await window.createPlayer('one', { muted: true, onError: () => window.errors++ });
        window.onePlayer.play();
      });
      await isPlaying(page);
      expect(await page.evaluate(() => window.errors)).toBe(0);
    });

    test(`playlist track reaches the working source: ${name}`, async ({ page }) => {
      await openPage(page, '<video id="one" muted></video>');
      await page.evaluate(async (trackSources) => {
        window.errors = 0;
        const { PlaylistManager } = await import('/dist/prod/vidply.esm.min.js');
        await window.createPlayer('one', { muted: true, onError: () => window.errors++ });
        const playlist = new PlaylistManager(window.onePlayer, { autoAdvance: false });
        playlist.loadPlaylist([
          {
            title: 'First',
            src: trackSources[0].src,
            type: trackSources[0].type,
            sources: trackSources
          },
          { title: 'Second', src: '/demo/media/wwa.mp4', type: 'video/mp4' }
        ]);
        playlist.play(0);
      }, sources);
      await isPlaying(page);

      // Pausing and resuming must stay on the working source.
      const reloads = await page.evaluate(async () => {
        const { element } = window.onePlayer;
        let count = 0;
        element.addEventListener('loadstart', () => count++);
        window.onePlayer.pause();
        await new Promise((resolve) => setTimeout(resolve, 300));
        window.onePlayer.play();
        await new Promise((resolve) => setTimeout(resolve, 700));
        return count;
      });
      expect(reloads).toBe(0);
      await isPlaying(page);
      expect(await page.evaluate(() => window.errors)).toBe(0);
    });
  }

  test('one error is reported when no source works', async ({ page }) => {
    await openPage(page, `<video id="one" muted>${sourceTags(BROKEN)}</video>`);
    await page.evaluate(async () => {
      window.errors = 0;
      await window.createPlayer('one', { muted: true, onError: () => window.errors++ });
      window.onePlayer.play();
    });
    await page.waitForFunction(() => window.errors > 0, undefined, { timeout: 20000 });
    await page.waitForTimeout(1500);
    expect(await page.evaluate(() => window.errors)).toBe(1);
  });

  for (const source of BROKEN.slice(0, 2)) {
    test(`a missing manifest is reported once: ${source.src}`, async ({ page }) => {
      await openPage(page, `<video id="one" muted>${sourceTags([source])}</video>`);
      await page.evaluate(async () => {
        window.errors = 0;
        await window.createPlayer('one', { muted: true, onError: () => window.errors++ });
        window.onePlayer.play();
      });
      await page.waitForFunction(() => window.errors > 0, undefined, { timeout: 20000 });
      await page.waitForTimeout(1500);
      expect(await page.evaluate(() => window.errors)).toBe(1);
    });
  }
});

test('an English player stays English on a German page', async ({ page }) => {
  await openPage(page, VIDEO('one') + VIDEO('two'));
  await page.evaluate(async () => {
    document.documentElement.lang = 'de';
    await window.createPlayer('one', { language: 'en' });
    await window.createPlayer('two', {});
  });
  const buttons = page.locator('.vidply-play-pause');
  await expect(buttons.nth(0)).toHaveAttribute('aria-label', 'Play');
  await expect(buttons.nth(1)).toHaveAttribute('aria-label', 'Abspielen');
});

test('the duration on playlist thumbnails is readable in the light theme', async ({ page }) => {
  await openPage(page, '<video id="one"></video>');
  await page.evaluate(async () => {
    const { PlaylistManager } = await import('/dist/prod/vidply.esm.min.js');
    await window.createPlayer('one', { theme: 'light' });
    new PlaylistManager(window.onePlayer, {}).loadPlaylist([
      { title: 'First', src: '/demo/media/wwa.mp4', poster: '/demo/media/apple.jpg', duration: 52 }
    ]);
  });
  const badge = page.locator('.vidply-theme-light .vidply-playlist-duration-badge').first();
  await expect(badge).toHaveCSS('color', 'rgb(255, 255, 255)');
  expect(await badge.evaluate((el) => getComputedStyle(el, '::before').content)).toBe('"00:52"');
});
