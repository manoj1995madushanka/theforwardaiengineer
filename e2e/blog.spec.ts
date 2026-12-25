import AxeBuilder from '@axe-core/playwright';
import { type APIRequestContext, expect, type Page, request, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { E2E_PASSWORD } from '../playwright.config.js';

// Runs last: posts go in through the admin API once, signed in once (sign-in allows 5 attempts a minute).
const CODE =
  "// The port the server listens on, unless the environment names another one\nexport const port: number = Number(process.env.PORT ?? '3000');";
const ELSEWHERE = 'https://www.medium.com/@someone/linked-post';
let admin: APIRequestContext;

test.beforeAll(async () => {
  admin = await request.newContext({ baseURL: test.info().project.use.baseURL });
  expect((await admin.post('/api/auth/login', { data: { password: E2E_PASSWORD } })).status()).toBe(204);
  const photo = await admin.post('/api/admin/media', {
    multipart: {
      alt: 'A wide photo',
      file: { name: 'photo.png', mimeType: 'image/png', buffer: readFileSync('apps/web/public/og.png') }, // 1200 px wide
    },
  });
  const { id: imageId } = (await photo.json()) as { id: string };
  const live = { summary: 'What it says', status: 'published' };
  for (const data of [
    { ...live, slug: 'older', title: 'Older post', body: 'Text', imageId, publishedAt: '2026-02-01T06:00:00Z' },
    {
      ...live,
      slug: 'typed-config',
      title: 'Typed config & "quotes"',
      body: `Start here.\n\n## The setup\n\n\`\`\`typescript\n${CODE}\n\`\`\`\n\nThen run it:\n\n\`\`\`bash\nnpm start\n\`\`\``,
      tags: ['NestJS', 'TypeScript'],
      publishedAt: '2026-03-01T20:00:00Z', // already 2 March in Colombo
    },
    { ...live, slug: 'linked', title: 'Linked post', externalUrl: ELSEWHERE, publishedAt: '2026-02-15T06:00:00Z' },
    { ...live, slug: 'unfinished', title: 'Unfinished post', status: 'draft' },
  ]) {
    const res = await admin.post('/api/admin/posts', { data });
    // 409: after a failed test, Playwright runs beforeAll again in a new worker.
    expect([201, 409], await res.text()).toContain(res.status());
  }
});
test.afterAll(() => admin.dispose());

const posts = (page: Page) => page.getByRole('main').getByRole('list', { name: 'Blog' }).getByRole('listitem');

test('B1: /blog lists published posts newest first, with summary, date, reading time and tags', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Blog' }).click();
  await expect(page).toHaveTitle('Blog | Manoj Madushanka');
  await expect(posts(page).getByRole('heading', { level: 2 })).toHaveText([
    'Typed config & "quotes"',
    /^Linked post/,
    'Older post',
  ]);
  const first = posts(page).first();
  await expect(first).toContainText('What it says');
  await expect(first).toContainText('2 March 2026'); // the date in Colombo, wherever the visitor is
  await expect(first).toContainText('1 min read');
  await expect(first).toContainText('Tags: nestjs, typescript');
  await expect(posts(page).last()).not.toContainText('Tags');
  await expect(page.getByText('Unfinished post')).toHaveCount(0);
});

test('B2: a linked post opens the other site in a new tab and names it, on /blog and on Home', async ({ page }) => {
  for (const path of ['/blog', '/']) {
    await page.goto(path);
    const link = page.getByRole('main').getByRole('link', { name: 'Linked post (opens in a new tab)' });
    await expect(link).toHaveAttribute('href', ELSEWHERE);
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', 'noopener');
    const entry = page.getByRole('main').getByRole('listitem').filter({ hasText: 'Linked post' });
    await expect(entry).toContainText('On medium.com');
    await expect(entry).not.toContainText('min read');
  }
  expect((await page.goto('/blog/linked'))?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
});

test('B3: a post shows highlighted code with a Copy button each, in a comfortable width', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/blog');
  await page.getByRole('link', { name: 'Typed config & "quotes"' }).click();
  await expect(page).toHaveURL(/\/blog\/typed-config$/);
  const article = page.getByRole('article');
  await expect(article.getByRole('heading', { level: 1 })).toHaveText('Typed config & "quotes"');
  await expect(article).toContainText('2 March 2026');
  await expect(article.getByRole('heading', { level: 2 })).toHaveText(['The setup']);
  expect((await article.boundingBox())!.width).toBeLessThanOrEqual(720);

  const colours = await article
    .locator('pre')
    .first()
    .locator('.line span')
    .evaluateAll((spans) => spans.map((s) => getComputedStyle(s).color));
  expect(new Set(colours).size).toBeGreaterThanOrEqual(4);

  const copy = article.getByRole('button', { name: /^Cop/ });
  await expect(copy).toHaveCount(2);
  await copy.first().click();
  await expect(copy.first()).toHaveText('Copied');
  await expect(copy.last()).toHaveText('Copy');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(CODE);
  await expect(copy.first()).toHaveText('Copy'); // after 2 seconds
  await copy.last().click();
  await expect(copy.last()).toHaveText('Copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('npm start');

  await article.getByRole('link', { name: 'All posts' }).click();
  await expect(posts(page)).toHaveCount(3);
});

test('B4: the feed is valid XML that readers can find, with each post newest first', async ({ page }) => {
  await page.goto('/blog');
  await expect(page.locator('link[rel=alternate][type="application/rss+xml"]')).toHaveAttribute('href', '/rss.xml');
  const feed = await page.evaluate(async () => {
    const res = await fetch('/rss.xml');
    const xml = new DOMParser().parseFromString(await res.text(), 'application/xml');
    return {
      type: res.headers.get('content-type'),
      error: xml.querySelector('parsererror')?.textContent ?? null,
      items: [...xml.querySelectorAll('rss > channel > item')].map((item) => ({
        title: item.querySelector('title')?.textContent,
        link: item.querySelector('link')?.textContent,
      })),
    };
  });
  const origin = new URL(page.url()).origin;
  expect(feed).toEqual({
    type: 'application/rss+xml; charset=utf-8',
    error: null,
    items: [
      { title: 'Typed config & "quotes"', link: `${origin}/blog/typed-config` },
      { title: 'Linked post', link: ELSEWHERE },
      { title: 'Older post', link: `${origin}/blog/older` },
    ],
  });
});

for (const path of ['/blog', '/blog/typed-config'])
  test(`G4: ${path}: fits a phone, no accessibility errors in either theme, no console errors`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    expect((await page.goto(path))?.status()).toBe(200);
    await expect(page.getByText('2 March 2026')).toBeVisible();
    for (const width of [1280, 360]) {
      await page.setViewportSize({ width, height: 740 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      for (const box of await page.locator('.code').all())
        expect(await box.evaluate((el) => el.getBoundingClientRect().right)).toBeLessThanOrEqual(width);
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

test('G6: a phone downloads the small copy of a photo, and a large sharp screen the full one', async ({ browser }) => {
  const { baseURL } = test.info().project.use;
  for (const [width, deviceScaleFactor, small] of [
    [360, 1.75, true],
    [1280, 1, true],
    [1280, 2, false],
  ] as const) {
    const context = await browser.newContext({ baseURL, viewport: { width, height: 740 }, deviceScaleFactor });
    const page = await context.newPage();
    const asked: string[] = [];
    page.on('request', (r) => r.url().includes('/media/') && asked.push(new URL(r.url()).pathname));
    await page.goto('/blog/older');
    const photo = page.getByRole('img', { name: 'A wide photo' });
    await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBeTruthy();
    expect(asked).toEqual([expect.stringMatching(small ? /^\/media\/[\w-]+\/small$/ : /^\/media\/[\w-]+$/)]);
    await context.close();
  }
});

test('G7: while loading and after an error the blog pages say so, and "Try again" recovers', async ({ page }) => {
  for (const [path, loading, failed, ready] of [
    ['/blog', 'Loading the blog', "Couldn't load the blog.", 'Older post'],
    ['/blog/older', 'Loading the post', "Couldn't load this post.", 'Older post'],
  ] as const) {
    let fail = true;
    await page.route(path.replace('/blog', '**/api/posts'), async (route) => {
      await new Promise((done) => setTimeout(done, 300));
      if (!fail) return route.fallback();
      return route.fulfill({ status: 500, json: { statusCode: 500, message: 'Internal server error' } });
    });
    await page.goto(path);
    await expect(page.getByRole('status').filter({ hasText: loading })).toBeVisible();
    await expect(page.getByRole('alert')).toContainText(failed);
    fail = false;
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByRole('heading', { name: ready })).toBeVisible();
  }
});
