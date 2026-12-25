import AxeBuilder from '@axe-core/playwright';
import type { CategoryView, ItemView, PostSummary } from '@portfolio/shared';
import { expect, test } from '@playwright/test';

// G7 on every page that asks the API for something. The answers are replaced, so nothing needs to be published.
const down = { status: 500, json: { statusCode: 500, message: 'Internal server error' } };

for (const [path, text] of [
  ['/', "Couldn't load my work."], // the only block the seed fills
  ['/work', "Couldn't load my work."],
  ['/work/offer-tracker', "Couldn't load this project."],
  ['/store', "Couldn't load the store."],
  ['/store/gadgets', "Couldn't load the store."],
  ['/store/gadgets/usb-hub', "Couldn't load this item."],
  ['/blog', "Couldn't load the blog."],
  ['/blog/agents', "Couldn't load this post."],
  ['/videos', "Couldn't load the videos."],
  ['/admin', "Couldn't check whether you're signed in."],
] as const)
  test(`G7, G4: ${path}: with the API failing, says so and offers "Try again"`, async ({ page }) => {
    let asked = 0;
    await page.route('**/api/**', (route) => {
      asked++;
      return route.fulfill(down);
    });
    await page.goto(path);
    await expect(page.getByRole('alert')).toHaveCount(1);
    await expect(page.getByRole('alert')).toContainText(text);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const before = asked;
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect.poll(() => asked).toBeGreaterThan(before);
    await expect(page.getByRole('alert')).toContainText(text); // still failing, so it says so again

    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(violations.map((v) => `${colorScheme} ${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
    }
  });

const category: CategoryView = {
  slug: 'gadgets',
  name: 'Gadgets',
  code: 'G',
  colour: 'blue',
  description: 'Things on my desk',
  itemCount: 1,
};
const item: ItemView = {
  slug: 'usb-hub',
  name: 'USB hub',
  summary: 'One cable',
  category,
  url: 'https://example.com',
  relation: 'recommended',
  isAffiliate: false,
  isAmazon: false,
  priceLabel: null,
  snippet: null,
  whyHtml: null,
  image: null,
  tags: [],
  isFeatured: false,
};
const post: PostSummary = {
  slug: 'agents',
  title: 'Agents',
  summary: 'What I learned',
  externalUrl: null,
  image: null,
  tags: [],
  readingMinutes: 1,
  publishedAt: '2026-01-01T06:00:00.000Z',
};

for (const path of ['/store', '/blog'])
  test(`G6: ${path}: the page doesn't jump when its content and fonts arrive, however little there is`, async ({
    page,
  }) => {
    // Most phones lack the narrow font the design falls back to, so show a wide one until ours arrives, as they do.
    await page.route('**/assets/*.css', async (route) => {
      const response = await route.fetch();
      const body = (await response.text()).replaceAll(/Arial Narrow|system-ui/g, 'Verdana');
      await route.fulfill({ response, body });
    });
    await page.route('**/*.woff2', async (route) => {
      await new Promise((done) => setTimeout(done, 200));
      await route.fallback();
    });
    await page.route('**/api/**', async (route) => {
      await new Promise((done) => setTimeout(done, 300)); // long enough for the loading text to be painted
      const api = new URL(route.request().url()).pathname;
      return route.fulfill({
        json: { '/api/categories': [category], '/api/items': [item], '/api/posts': [post] }[api],
      });
    });
    await page.goto(path);
    await expect(page.getByRole('status')).toBeVisible();
    await expect(page.getByRole('heading', { name: path === '/store' ? 'USB hub' : 'Agents' })).toBeVisible();
    const shift = await page.evaluate(
      () =>
        new Promise<number>((done) => {
          let total = 0;
          new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) total += (entry as PerformanceEntry & { value: number }).value;
          }).observe({ type: 'layout-shift', buffered: true });
          setTimeout(() => done(total), 500);
        }),
    );
    expect(shift).toBeLessThan(0.05); // 0.1 is the most Google calls good
  });

// Videos has its own test in videos.spec.ts, because there a player must also keep playing.
for (const [path, shown] of [
  ['/', 'A data migration tool made 60% faster'],
  ['/work', 'A data migration tool made 60% faster'],
  ['/work/shuttler', 'Shuttler: live van routes'],
  ['/store', 'USB hub'],
  ['/store/gadgets', 'USB hub'],
  ['/store/nope', 'Page not found'],
  ['/blog', 'Agents'],
] as const)
  test(`G7: ${path}: keeps what it shows when a refresh fails`, async ({ page }) => {
    await page.clock.install();
    await page.route('**/api/categories', (route) => route.fulfill({ json: [category] }));
    await page.route('**/api/items', (route) => route.fulfill({ json: [item] }));
    await page.route('**/api/posts', (route) => route.fulfill({ json: [post] }));
    await page.goto(path);
    const heading = page.getByRole('heading', { name: shown });
    await expect(heading).toBeVisible();

    const failed = new Map<string, number>();
    await page.route('**/api/**', async (route) => {
      await route.fulfill(down);
      const api = new URL(route.request().url()).pathname;
      failed.set(api, (failed.get(api) ?? 0) + 1);
    });
    await page.clock.fastForward(61_000); // stale after a minute, and asked for when the visitor comes back
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange', { bubbles: true })));
    // Each request and its one retry.
    await expect.poll(() => failed.size > 0 && [...failed.values()].every((n) => n === 2)).toBe(true);
    await page.clock.runFor(1000);
    await expect(heading).toBeVisible();
    await expect(page.getByRole('alert')).toHaveCount(0);
  });
