import AxeBuilder from '@axe-core/playwright';
import {
  type ItemView,
  type PostSummary,
  profile,
  type ProjectSummary,
  type Section,
  type VideoView,
} from '@portfolio/shared';
import { expect, type Locator, type Page, test } from '@playwright/test';

// Only projects are seeded, so the other blocks get their content from mocked API answers.
const project = (n: number, isFeatured = true): ProjectSummary => ({
  slug: `project-${n}`,
  title: `Project ${n}`,
  summary: 'What it does',
  kind: 'work',
  org: 'Mad Mobile',
  stack: ['Java'],
  image: null,
  isFeatured,
});
const item = (n: number, more: Partial<ItemView> = {}): ItemView => ({
  slug: `item-${n}`,
  name: `Item ${n}`,
  summary: 'What it is for',
  category: { slug: 'gadgets', name: 'Gadgets', code: 'G', colour: 'blue' },
  url: 'https://www.example.com/item',
  relation: 'recommended',
  isAffiliate: false,
  isAmazon: false,
  priceLabel: null,
  snippet: null,
  whyHtml: null,
  image: null,
  tags: [],
  isFeatured: true,
  ...more,
});
const post = (n: number, externalUrl: string | null = null): PostSummary => ({
  slug: `post-${n}`,
  title: `Post ${n}`,
  summary: 'What it says',
  externalUrl,
  image: null,
  tags: [],
  readingMinutes: externalUrl ? null : 8,
  publishedAt: '2026-12-01T00:00:00.000Z',
});
const video = (n: number): VideoView => ({
  youtubeId: `video-${n}`,
  title: `Video ${n}`,
  note: 'What it shows',
  tags: [],
  publishedAt: '2026-12-01T00:00:00.000Z',
});

interface Content {
  work?: ProjectSummary[];
  store?: ItemView[];
  blog?: PostSummary[];
  videos?: VideoView[];
}

/** Opens Home as the server would send it with only this content published. */
async function openHome(page: Page, content: Content) {
  const sections = Object.keys(content) as Section[];
  await page.route('/', async (route) => {
    const response = await route.fetch();
    const html = await response.text();
    const body = html.replace(/<meta name="sections" content="[^"]*">/, () => {
      return `<meta name="sections" content="${sections.join(' ')}">`;
    });
    await route.fulfill({ response, body });
  });
  const apis = { work: 'projects', store: 'items', blog: 'posts', videos: 'videos' };
  for (const section of sections)
    await page.route(`**/api/${apis[section]}`, (route) => route.fulfill({ json: content[section] }));
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}

const blocks = (page: Page) => page.getByRole('main').getByRole('heading', { level: 2 });

test('H1: Home shows the headline and intro from the profile, a link to Work and the CV', async ({ page }) => {
  await page.goto('/');
  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { level: 1 })).toHaveText(profile.headline);
  await expect(main.getByText(profile.intro, { exact: true })).toBeVisible();
  await expect(main.getByRole('link', { name: 'Download CV' })).toBeVisible();
  await main.getByRole('link', { name: 'See my work' }).click();
  await expect(page).toHaveURL(/\/work$/);
});

test('H2: the career is one arrow: oldest first left to right from 820 px, newest first top to bottom below', async ({
  page,
}) => {
  await page.goto('/');
  const stops = page.getByRole('main').getByRole('list', { name: 'Career' }).getByRole('listitem');
  await expect(stops).toHaveCount(5);
  // The order on screen, not in the HTML: that is what changes at 820 px.
  const onScreen = async (axis: 'x' | 'y') => {
    const all = await Promise.all((await stops.all()).map(async (s) => ({ s, at: (await s.boundingBox())![axis] })));
    const sorted = all.sort((a, b) => a.at - b.at);
    expect(new Set(sorted.map((stop) => Math.round(stop.at))).size).toBe(5); // no two share a place on the axis
    return Promise.all(sorted.map(({ s }) => (s as Locator).innerText()));
  };
  const oldestFirst = [
    /^Codegen\s+2019 to 2021\s+Travel platform, monolith to microservices$/,
    /^HCL Tech\s+2022 to 2023\s+Package tracking for FedEx$/,
    /^Mad Mobile\s+2023 to 2025\s+Point of sale for 4,000\+ restaurants$/,
    /^Cloud Solutions International\s+2025 to now\s+Hospital platform for the UAE$/,
    /^Next: AI engineering\s+MSc in progress, SLIIT$/,
  ];
  for (const width of [1280, 820]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await onScreen('x')).toEqual(oldestFirst.map((stop) => expect.stringMatching(stop)));
  }
  for (const width of [819, 360]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await onScreen('y')).toEqual([...oldestFirst].reverse().map((stop) => expect.stringMatching(stop)));
  }
});

test('H3: with only the seed, Home shows the four featured projects and no empty block', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('list', { name: 'Projects' }).getByRole('heading')).toHaveText([
    'React 19 inside an Angular 6 hospital app',
    'A data migration tool made 60% faster',
    'Email campaigns, from database design to launch',
    'Offer Tracker: which card saves the most?',
  ]);
  await expect(blocks(page)).toHaveText(['Selected work']);
});

test('H3: shows at most four featured projects, three featured items, two posts and two videos', async ({ page }) => {
  await openHome(page, {
    work: [project(1), project(2, false), project(3), project(4), project(5), project(6)],
    store: [
      item(1, { isFeatured: false }),
      item(2, { isAffiliate: true, isAmazon: true, url: 'https://www.amazon.com/dp/B0EXAMPLE' }),
      item(3, { priceLabel: '$25' }),
      item(4, { relation: 'built', snippet: 'npx example' }),
      item(5),
    ],
    blog: [post(1), post(2, 'https://www.medium.com/@someone/a-post'), post(3)],
    videos: [video(1), video(2), video(3)],
  });
  const main = page.getByRole('main');
  await expect(blocks(page)).toHaveText(['Selected work', 'From the store', 'Blog', 'Videos']);
  const titles = (list: string) => main.getByRole('list', { name: list, exact: true }).getByRole('heading');
  await expect(titles('Projects')).toHaveText(['Project 1', 'Project 3', 'Project 4', 'Project 5']);
  await expect(titles('From the store')).toHaveText(['Item 2', 'Item 3', 'Item 4']);
  await expect(titles('Blog')).toHaveText([/^Post 1/, /^Post 2/]);
  await expect(titles('Videos')).toHaveText(['Video 1', 'Video 2']);

  // Store cards lead to the item's page, where the disclosures are, and never straight to the shop.
  await expect(main.getByRole('link', { name: 'Details about Item 2' })).toHaveAttribute(
    'href',
    '/store/gadgets/item-2',
  );
  await expect(main.getByRole('link', { name: /^Visit/ })).toHaveCount(0);
  await expect(main.locator('a[href*="amazon"]')).toHaveCount(0);
  await expect(main.getByRole('link', { name: 'Open the store' })).toHaveAttribute('href', '/store');

  // B2: a post written elsewhere opens that site and shows its name.
  await expect(main.getByRole('link', { name: 'Post 1' })).toHaveAttribute('href', '/blog/post-1');
  await expect(main.getByText('8 min read')).toHaveCount(1);
  const elsewhere = main.getByRole('link', { name: /^Post 2/ });
  await expect(elsewhere).toHaveAttribute('href', 'https://www.medium.com/@someone/a-post');
  await expect(elsewhere).toHaveAttribute('target', '_blank');
  await expect(main.getByText('On medium.com')).toBeVisible();
  await expect(main.getByRole('link', { name: 'Video 1' })).toHaveAttribute('href', '/videos');

  // pages.spec.ts checks Home with the seed only, so check the full page here too (G4).
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(violations.map((v) => `${colorScheme} ${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
  }
});

test('H3: a block is absent when nothing in it is featured, or its section is empty', async ({ page }) => {
  await openHome(page, { work: [project(1, false)], store: [item(1, { isFeatured: false })], videos: [video(1)] });
  await expect(page.getByRole('main').getByRole('link', { name: 'Video 1' })).toBeVisible();
  await expect(blocks(page)).toHaveText(['Videos']);
  await expect(page.getByRole('main').getByText(/^Loading/)).toHaveCount(0);
});

test('H3, G7: a block with nothing featured stays absent when a refresh fails', async ({ page }) => {
  await page.clock.install();
  await page.route('**/api/site', (route) => route.fulfill({ json: { sections: ['work', 'store', 'videos'] } }));
  await openHome(page, { work: [project(1, false)], store: [item(1, { isFeatured: false })], videos: [video(1)] });
  await expect(page.getByRole('main').getByRole('link', { name: 'Video 1' })).toBeVisible();
  let failed = 0;
  await page.route('**/api/{projects,items}', async (route) => {
    await route.fulfill({ status: 500, json: { statusCode: 500, message: 'Internal server error' } });
    failed++;
  });
  await page.clock.fastForward(61_000); // stale after a minute, and asked for when the visitor comes back
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange', { bubbles: true })));
  await expect.poll(() => failed).toBe(4); // two requests, each with its one retry
  await page.clock.runFor(1000);
  await expect(blocks(page)).toHaveText(['Videos']);
});

test('G7: while loading and after an error a Home block says so, and "Try again" recovers', async ({ page }) => {
  let fail = true;
  await page.route('**/api/projects', async (route) => {
    await new Promise((done) => setTimeout(done, 300));
    if (!fail) return route.fallback();
    return route.fulfill({ status: 500, json: { statusCode: 500, message: 'Internal server error' } });
  });
  await page.goto('/');
  await expect(page.getByRole('status').filter({ hasText: 'Loading my work' })).toBeVisible();
  await expect(page.getByRole('alert')).toContainText("Couldn't load my work.");
  fail = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('heading', { name: 'A data migration tool made 60% faster' })).toBeVisible();
});
