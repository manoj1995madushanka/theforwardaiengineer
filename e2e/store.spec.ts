import AxeBuilder from '@axe-core/playwright';
import { type APIRequestContext, expect, type Page, request, test } from '@playwright/test';
import { E2E_PASSWORD } from '../playwright.config.js';

// Items go in through the admin API once, signed in once (sign-in allows 5 attempts a minute).
// Admin tests may have published other items before these run, so checks look at these items only.
const MCP_COMMAND = 'claude mcp add --transport http manoj https://theforwardaiengineer.tech/mcp';
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);
let admin: APIRequestContext;

/** Tolerates "slug: Already used": after a failed test, Playwright runs beforeAll again in a new worker. */
async function create(path: string, data: Record<string, unknown>) {
  const res = await admin.post(path, { data });
  expect([201, 409], await res.text()).toContain(res.status());
}
async function setStatus(slug: string, status: 'draft' | 'published') {
  const all = (await (await admin.get('/api/admin/items')).json()) as Record<string, unknown>[];
  const { id, createdAt: _c, updatedAt: _u, ...input } = all.find((i) => i.slug === slug)!;
  expect((await admin.put(`/api/admin/items/${String(id)}`, { data: { ...input, status } })).status()).toBe(200);
}

test.beforeAll(async () => {
  admin = await request.newContext({ baseURL: test.info().project.use.baseURL });
  expect((await admin.post('/api/auth/login', { data: { password: E2E_PASSWORD } })).status()).toBe(204);
  const cats = (await (await admin.get('/api/admin/categories')).json()) as { id: string; slug: string }[];
  const cat = (slug: string) => cats.find((c) => c.slug === slug)!.id;
  const photo = (await (
    await admin.post('/api/admin/media', {
      multipart: { alt: 'A grey hub with six ports', file: { name: 'hub.png', mimeType: 'image/png', buffer: png } },
    })
  ).json()) as { id: string };

  const base = { status: 'published', summary: 'Useful every day' };
  await create('/api/admin/items', {
    ...base,
    slug: 'hub-7-in-1',
    name: '7-in-1 USB-C hub',
    summary: 'Runs my monitor, keyboard and charger from one cable',
    categoryId: cat('gadgets'),
    url: 'https://www.amazon.com/dp/B0EXAMPLE',
    isAffiliate: true,
    imageId: photo.id,
    sortOrder: 20,
  });
  await create('/api/admin/items', {
    ...base,
    slug: 'felt-desk-mat',
    name: 'Felt desk mat',
    categoryId: cat('gadgets'),
    url: 'https://www.example.com/mat',
    priceLabel: '$25',
    sortOrder: 10,
  });
  await create('/api/admin/items', {
    ...base,
    slug: 'hosted-db',
    name: 'Hosted database',
    categoryId: cat('saas'),
    url: 'https://example.com/db',
    isAffiliate: true, // an affiliate link that isn't Amazon
  });
  await create('/api/admin/items', {
    slug: 'draft-lamp',
    name: 'Draft lamp',
    summary: 'Not ready',
    categoryId: cat('gadgets'),
    url: 'https://example.com/lamp',
  });
  await create('/api/admin/items', {
    ...base,
    slug: 'site-mcp',
    name: "This site's MCP server",
    summary: 'Ask about my work from your own AI assistant',
    categoryId: cat('ai-mcp'),
    url: 'https://theforwardaiengineer.tech/mcp',
    relation: 'built',
    priceLabel: 'Free',
    snippet: MCP_COMMAND,
    why: 'So **assistants** can read this site.',
  });
});
test.afterAll(() => admin.dispose());

const groups = (page: Page) => page.getByRole('region');

test('S1: /store groups published items by category, in admin order, and hides empty categories', async ({ page }) => {
  await page.goto('/store');
  await expect(page.getByRole('heading', { level: 1, name: 'Store' })).toBeVisible();
  // The h1 shows while the items load, and allTextContents doesn't wait, so wait for a group first.
  await expect(groups(page).getByRole('heading', { level: 2, name: 'Gadgets' })).toBeVisible();
  const names = await groups(page).getByRole('heading', { level: 2 }).allTextContents();
  expect(names.indexOf('GGadgets')).toBeLessThan(names.indexOf('MCPAI MCP'));
  expect(names).not.toContain('SKAI Skills'); // nothing published there

  const gadgets = groups(page).filter({ has: page.getByRole('heading', { name: 'Gadgets' }) });
  await expect(gadgets.getByRole('heading', { level: 3 })).toHaveText(['Felt desk mat', '7-in-1 USB-C hub']);
  await expect(page.getByText('Draft lamp')).toHaveCount(0);
});

test('S2: each category filter is a link with its own address', async ({ page }) => {
  await page.goto('/store');
  const filter = page.getByRole('navigation', { name: 'Categories' });
  await expect(filter.getByRole('link', { name: 'All' })).toHaveAttribute('aria-current', 'page');
  await filter.getByRole('link', { name: 'Gadgets' }).click();
  await expect(page).toHaveURL(/\/store\/gadgets$/);
  await expect(page).toHaveTitle('Gadgets | Manoj Madushanka');
  await expect(filter.getByRole('link', { name: 'Gadgets' })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('heading', { level: 3 })).toHaveText(['Felt desk mat', '7-in-1 USB-C hub']);

  await page.goto('/store/ai-mcp'); // a shared link opens the same view
  await expect(page.getByRole('heading', { level: 1, name: 'AI MCP' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 3 })).toHaveText(["This site's MCP server"]);
});

test('S3: an item page shows its summary, why, photo, snippet, price label and link, and leaves out empty parts', async ({
  page,
}) => {
  await page.goto('/store/ai-mcp/site-mcp');
  await expect(page.getByRole('heading', { level: 1, name: "This site's MCP server" })).toBeVisible();
  await expect(page.getByText('Ask about my work from your own AI assistant')).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Why I built it' })).toBeVisible();
  await expect(page.locator('.prose strong')).toHaveText('assistants');
  await expect(page.locator('pre')).toHaveText(MCP_COMMAND);
  await expect(page.getByText('Free', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: /^Visit theforwardaiengineer\.tech/ })).toBeVisible();

  await page.goto('/store/gadgets/hub-7-in-1');
  await expect(page.getByRole('img', { name: 'A grey hub with six ports' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Why I recommend it' })).toHaveCount(0);

  await page.goto('/store/gadgets/felt-desk-mat'); // no why, photo or snippet
  await expect(page.getByRole('heading', { level: 1, name: 'Felt desk mat' })).toBeVisible();
  await expect(page.getByText('$25', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2 })).toHaveCount(0);
  await expect(page.locator('main img, main pre')).toHaveCount(0);
});

test('S4: items Manoj made carry "Built by me", and others don\'t', async ({ page }) => {
  await page.goto('/store');
  const card = (name: string) => page.getByRole('listitem').filter({ has: page.getByRole('heading', { name }) });
  await expect(card("This site's MCP server").getByText('Built by me')).toBeVisible();
  await expect(card('Felt desk mat').getByText('Built by me')).toHaveCount(0);
  await page.goto('/store/ai-mcp/site-mcp');
  await expect(page.getByText('Built by me')).toBeVisible();
});

test('S5: Copy copies the exact snippet and then reads "Copied"', async ({ page }) => {
  await page
    .context()
    .grantPermissions(['clipboard-read', 'clipboard-write'], { origin: test.info().project.use.baseURL });
  await page.goto('/store/ai-mcp');
  const button = page.getByRole('button', { name: /the command for This site's MCP server/ });
  await expect(button).toHaveText(/^Copy\b/);
  await button.click();
  await expect(button).toHaveText(/^Copied/);
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(MCP_COMMAND);
  await expect(page.getByText('Copied', { exact: true }).last()).toBeAttached(); // the live region
  await expect(button).toHaveText(/^Copy\b/, { timeout: 4000 });
});

test("S6: affiliate links say so and are sponsored; store pages carry the notes, and Amazon's only for Amazon", async ({
  page,
}) => {
  const amazonNote = page.getByText('As an Amazon Associate I earn from qualifying purchases.', { exact: true });
  const commission = page.getByText(/may earn me a commission/);
  for (const path of ['/store', '/store/ai-mcp', '/store/ai-mcp/site-mcp']) {
    await page.goto(path);
    await expect(commission, path).toBeVisible();
    await expect(amazonNote, path).toBeVisible();
  }
  await page.goto('/store/gadgets');
  const hub = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: '7-in-1 USB-C hub' }) });
  await expect(hub.getByRole('link', { name: /^Visit amazon\.com/ })).toHaveAttribute('rel', 'sponsored noopener');
  await expect(hub.getByText('affiliate', { exact: true })).toBeVisible();
  const mat = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'Felt desk mat' }) });
  await expect(mat.getByRole('link', { name: /^Visit example\.com/ })).toHaveAttribute('rel', 'noopener');

  await setStatus('hub-7-in-1', 'draft'); // only a non-Amazon affiliate link is left
  try {
    await page.goto('/store');
    await expect(commission).toBeVisible();
    await expect(amazonNote).toHaveCount(0);
  } finally {
    await setStatus('hub-7-in-1', 'published');
  }
});

test('S7: an Amazon link shows no price and goes straight to Amazon', async ({ page }) => {
  await page.goto('/store/gadgets/hub-7-in-1');
  const visit = page.getByRole('link', { name: /^Visit amazon\.com/ });
  await expect(visit).toHaveAttribute('href', 'https://www.amazon.com/dp/B0EXAMPLE');
  await expect(visit).toHaveAttribute('target', '_blank');
  await expect(page.getByText(/\$\d/)).toHaveCount(0);
});

test('an item in the wrong category redirects to the right one (301)', async ({ request }) => {
  const res = await request.get('/store/ai-mcp/hub-7-in-1', { maxRedirects: 0 });
  expect(res.status()).toBe(301);
  expect(res.headers().location).toBe('/store/gadgets/hub-7-in-1');
});

test("G2: an item page's first HTML already has its title and description", async ({ request }) => {
  const html = await (await request.get('/store/gadgets/hub-7-in-1')).text();
  expect(html).toContain('<title>7-in-1 USB-C hub | Manoj Madushanka</title>');
  expect(html).toContain('<meta name="description" content="Runs my monitor, keyboard and charger from one cable">');
  expect(html).toContain('<meta property="og:title" content="7-in-1 USB-C hub | Manoj Madushanka">');
});

test('G3: an unknown item or category answers 404, with links to Home and Store', async ({ page }) => {
  for (const path of ['/store/gadgets/no-such-item', '/store/no-such-category']) {
    expect((await page.goto(path))?.status(), path).toBe(404);
    await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
    await expect(page.getByRole('main').getByRole('link', { name: 'Go to Home' })).toHaveAttribute('href', '/');
    await expect(page.getByRole('main').getByRole('link', { name: 'Open the store' })).toHaveAttribute(
      'href',
      '/store',
    );
  }
});

test('G4: store pages fit a phone, no accessibility errors in either theme or width, no console errors', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  for (const path of ['/store', '/store/gadgets', '/store/ai-mcp/site-mcp', '/store/gadgets/hub-7-in-1']) {
    await page.goto(path);
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.getByText('Loading the')).toHaveCount(0);
    for (const width of [1280, 360]) {
      await page.setViewportSize({ width, height: 740 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path).toBe(true);
      for (const colorScheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
        const { violations } = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
          .analyze();
        expect(violations.map((v) => `${path} ${width} ${colorScheme} ${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
      }
    }
  }
  expect(errors).toEqual([]);
});

test('G7: while loading and after an error the store says so, and "Try again" recovers', async ({ page }) => {
  let fail = true;
  await page.route('**/api/items', async (route) => {
    await new Promise((done) => setTimeout(done, 300));
    if (!fail) return route.fallback();
    return route.fulfill({ status: 500, json: { statusCode: 500, message: 'Internal server error' } });
  });
  await page.goto('/store');
  await expect(page.getByRole('status').filter({ hasText: 'Loading the store' })).toBeVisible();
  await expect(page.getByRole('alert')).toContainText("Couldn't load the store.");
  fail = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('heading', { name: 'Felt desk mat' })).toBeVisible();
});
