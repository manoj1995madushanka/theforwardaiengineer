import AxeBuilder from '@axe-core/playwright';
import { type APIRequestContext, expect, type Page, request, test } from '@playwright/test';
import { E2E_PASSWORD } from '../playwright.config.js';

// Runs last: videos go in through the admin API once, signed in once (sign-in allows 5 attempts a minute).
// Nothing here reaches YouTube: its thumbnails and its player are replaced.
const [OLDEST, NEWEST, MIDDLE, DRAFT] = ['oldest__vid', 'newest__vid', 'middle__vid', 'draft___vid'];
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);
let admin: APIRequestContext;

test.beforeAll(async () => {
  admin = await request.newContext({ baseURL: test.info().project.use.baseURL });
  expect((await admin.post('/api/auth/login', { data: { password: E2E_PASSWORD } })).status()).toBe(204);
  const live = { status: 'published' };
  for (const data of [
    { ...live, youtubeId: OLDEST, title: 'Oldest video', publishedAt: '2026-01-01T06:00:00Z' },
    {
      ...live,
      youtubeId: NEWEST,
      title: 'Agents & "tools"',
      note: 'Start with this one',
      publishedAt: '2026-03-01T06:00:00Z',
    },
    { ...live, youtubeId: MIDDLE, title: 'Middle video', publishedAt: '2026-02-01T06:00:00Z' },
    { youtubeId: DRAFT, title: 'Draft video' },
  ]) {
    const res = await admin.post('/api/admin/videos', { data });
    // 409: after a failed test, Playwright runs beforeAll again in a new worker.
    expect([201, 409], await res.text()).toContain(res.status());
  }
});
test.afterAll(() => admin.dispose());

test.beforeEach(async ({ page }) => {
  await page.route('https://i.ytimg.com/**', (route) => route.fulfill({ contentType: 'image/png', body: png }));
  await page.route('https://www.youtube-nocookie.com/**', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><html lang="en"><title>Player</title><button>Pause</button></html>',
    }),
  );
});

const videos = (page: Page) => page.getByRole('main').getByRole('list', { name: 'Videos' }).getByRole('listitem');

test('V1: /videos lists published videos newest first, each with its thumbnail, title and note', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Videos' }).click();
  await expect(page).toHaveTitle('Videos | Manoj Madushanka');
  await expect(videos(page).getByRole('heading', { level: 2 })).toHaveText([
    'Agents & "tools"',
    'Middle video',
    'Oldest video',
  ]);
  await expect(videos(page).first()).toContainText('Start with this one');
  for (const [n, id] of [NEWEST, MIDDLE, OLDEST].entries()) {
    const thumbnail = videos(page).nth(n).locator('img');
    await expect(thumbnail).toHaveAttribute('src', `https://i.ytimg.com/vi/${id}/hqdefault.jpg`);
    await thumbnail.scrollIntoViewIfNeeded(); // it loads lazily
    await expect.poll(() => thumbnail.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    const { width, height } = (await thumbnail.boundingBox())!;
    expect(width / height).toBeCloseTo(16 / 9, 1);
  }
  await expect(page.getByText('Draft video')).toHaveCount(0);
});

test("V2: YouTube's player loads only after play is pressed, and plays on the page", async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (r) => /(^|\.)youtube(-nocookie)?\.com$/.test(new URL(r.url()).hostname) && asked.push(r.url()));
  await page.goto('/videos');
  const play = page.getByRole('button', { name: 'Play Agents & "tools"' });
  await expect(play).toBeVisible();
  await play.hover();
  await play.focus();
  await page.waitForLoadState('networkidle');
  await expect(page.locator('iframe')).toHaveCount(0);
  expect(asked).toEqual([]);

  await page.keyboard.press('Enter');
  const player = videos(page).first().locator('iframe');
  await expect(player).toHaveAttribute('title', 'Agents & "tools"');
  // The player answered inside the page, so the content security policy lets it in.
  await expect(player.contentFrame().getByRole('button', { name: 'Pause' })).toBeVisible();
  expect(asked).toHaveLength(1);
  const url = new URL(asked[0]!);
  expect(url.origin + url.pathname).toBe(`https://www.youtube-nocookie.com/embed/${NEWEST}`);
  expect(url.searchParams.get('autoplay')).toBe('1');
  await expect(player).toHaveAttribute('allow', /autoplay/);

  // G4: the button is gone, so the keyboard carries on in the player.
  await expect(play).toHaveCount(0);
  await expect(player).toBeFocused();
  // It took the thumbnail's place, and the other videos still wait.
  await expect(page).toHaveURL(/\/videos$/);
  await expect(videos(page).getByRole('button', { name: /^Play / })).toHaveCount(2);
  const { width, height } = (await player.boundingBox())!;
  expect(width / height).toBeCloseTo(16 / 9, 1);
});

test('V2, G7: a video keeps playing when the list is asked for again and that fails', async ({ page }) => {
  await page.clock.install();
  await page.goto('/videos');
  await page.getByRole('button', { name: 'Play Middle video' }).click();
  const player = videos(page).locator('iframe');
  await expect(player).toHaveCount(1);

  let failed = 0;
  await page.route('**/api/videos', async (route) => {
    await route.fulfill({ status: 500, json: { statusCode: 500, message: 'Internal server error' } });
    failed++;
  });
  await page.clock.fastForward(61_000); // the list is stale after a minute, and asked for when the visitor comes back
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange', { bubbles: true })));
  await expect.poll(() => failed).toBe(2); // the request and its one retry
  await page.clock.runFor(1000);
  await expect(player).toHaveCount(1);
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('G4: /videos fits a phone, no accessibility errors in either theme, no console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  expect((await page.goto('/videos'))?.status()).toBe(200);
  // One plays and two wait, so both states are checked.
  await page.getByRole('button', { name: 'Play Middle video' }).click();
  await expect(videos(page).locator('iframe').contentFrame().getByRole('button', { name: 'Pause' })).toBeVisible();
  for (const width of [1280, 360]) {
    await page.setViewportSize({ width, height: 740 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(violations.map((v) => `${colorScheme} ${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
    }
  }
  expect(errors).toEqual([]);
});

test('G7: /videos says when it is loading, failed or empty, and "Try again" recovers', async ({ page }) => {
  let answer: 'error' | 'empty' | 'real' = 'error';
  await page.route('**/api/videos', async (route) => {
    await new Promise((done) => setTimeout(done, 300));
    if (answer === 'real') return route.fallback();
    if (answer === 'empty') return route.fulfill({ json: [] });
    return route.fulfill({ status: 500, json: { statusCode: 500, message: 'Internal server error' } });
  });
  await page.goto('/videos');
  await expect(page.getByRole('status').filter({ hasText: 'Loading the videos' })).toBeVisible();
  await expect(page.getByRole('alert')).toContainText("Couldn't load the videos.");
  answer = 'real';
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(videos(page)).toHaveCount(3);
  answer = 'empty';
  await page.reload();
  await expect(page.getByText('Nothing here yet. The videos I publish will appear here.')).toBeVisible();
});
