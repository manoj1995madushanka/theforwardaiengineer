import AxeBuilder from '@axe-core/playwright';
import { type Cookie, expect, type Page, test } from '@playwright/test';
import { E2E_PASSWORD } from '../playwright.config.js';

// Sign-in allows 5 attempts a minute, so the tests sign in once through the form and share the session cookie.
let session: Cookie[];
test.beforeAll(async ({ browser }) => {
  const page = await browser.newPage({ baseURL: test.info().project.use.baseURL });
  await page.goto('/admin');
  await page.getByLabel('Password').fill(E2E_PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Store items' })).toBeVisible();
  session = await page.context().cookies();
  await page.close();
});

async function signIn(page: Page) {
  await page.context().addCookies(session);
  await page.goto('/admin');
  await expect(page.getByRole('heading', { level: 1, name: 'Store items' })).toBeVisible();
}

const items = (page: Page) => page.getByRole('list', { name: 'Store items' });

test('D1: /admin asks for a password, and tells search engines not to index it', async ({ page }) => {
  const res = await page.goto('/admin');
  expect(await res?.text()).toContain('<meta name="robots" content="noindex">');
  await expect(page.getByLabel('Password')).toBeVisible();
  await page.getByLabel('Password').fill('wrong-password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByLabel('Password')).toHaveAccessibleDescription('Wrong password');
});

test('D3: adds an item with only a name, summary, category and link; the slug fills in from the name', async ({
  page,
}) => {
  await signIn(page);
  await page.getByRole('link', { name: 'Add item' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Desk lamp');
  await expect(page.getByLabel('Slug')).toHaveValue('desk-lamp');
  await page.getByLabel('Summary').fill("Warm light that doesn't flicker");
  await page.getByLabel('Category').selectOption({ label: 'Gadgets' });
  await page.getByLabel('Link', { exact: true }).fill('https://example.com/lamp');
  await page.getByRole('button', { name: 'Save' }).click();

  await expect(page.getByRole('heading', { name: 'Edit item' })).toBeVisible();
  await expect(items(page).getByRole('listitem').filter({ hasText: 'Desk lamp' })).toContainText('Draft');
  await page.reload();
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Desk lamp');
});

const png = {
  name: 'lamp.png',
  mimeType: 'image/png',
  buffer: Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
    'base64',
  ),
};

/** Fixtures go in through the admin API with the browser's own session, as the form would send them. */
async function categoryId(page: Page, slug: string) {
  const all = (await (await page.request.get('/api/admin/categories')).json()) as { id: string; slug: string }[];
  return all.find((c) => c.slug === slug)!.id;
}
async function createItem(page: Page, slug: string, fields: Record<string, unknown> = {}) {
  const body = {
    slug,
    name: slug,
    summary: 'Useful',
    url: 'https://example.com',
    categoryId: await categoryId(page, 'saas'),
  };
  const res = await page.request.post('/api/admin/items', { data: { ...body, ...fields } });
  expect(res.status()).toBe(201);
  return (await res.json()) as { id: string };
}

test('D4: a duplicate slug shows "Already used" beside the slug, and nothing typed is lost', async ({ page }) => {
  await signIn(page);
  await createItem(page, 'usb-hub');
  await page.getByRole('link', { name: 'Add item' }).click();
  await page.getByLabel('Name', { exact: true }).fill('USB hub');
  await page.getByLabel('Summary').fill('One cable for everything');
  await page.getByLabel('Category').selectOption({ label: 'Gadgets' });
  await page.getByLabel('Link', { exact: true }).fill('https://example.com/hub');
  await page.getByRole('button', { name: 'Save' }).click();

  await expect(page.getByLabel('Slug')).toHaveAccessibleDescription('Already used');
  await expect(page.getByLabel('Slug')).toBeFocused();
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('USB hub');
  await expect(page.getByLabel('Summary')).toHaveValue('One cable for everything');
  await page.getByLabel('Slug').fill('usb-hub-7-in-1');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { name: 'Edit item' })).toBeVisible();
});

test('D4: leaving a form with unsaved changes asks first', async ({ page }) => {
  await signIn(page);
  await page.getByRole('link', { name: 'Add item' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Half-typed');

  const asked = page.waitForEvent('dialog');
  await page.getByRole('navigation', { name: 'Admin' }).getByRole('link', { name: 'Categories' }).click();
  const dialog = await asked;
  expect(dialog.message()).toBe('Leave without saving? Your changes will be lost.');
  await dialog.dismiss();
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Half-typed');
  await expect(page).toHaveURL(/\/admin\/items\/new$/);

  const unload = page.waitForEvent('dialog');
  await page.close({ runBeforeUnload: true });
  expect((await unload).type()).toBe('beforeunload');
});

/** What is stored now, read through the API rather than from the page. */
async function storedItem(page: Page, id: string) {
  return (await (await page.request.get(`/api/admin/items/${id}`)).json()) as Record<string, unknown>;
}

test('D2: publishing from the list updates the open form, so saving it does not undo the change', async ({ page }) => {
  await signIn(page);
  const { id } = await createItem(page, 'desk-fan');
  await page.goto(`/admin/items/${id}`);
  const row = items(page).getByRole('listitem').filter({ hasText: 'desk-fan' });
  await page.getByLabel('Summary').fill('Quiet at night'); // typed, not saved yet
  await row.getByRole('button', { name: 'Publish desk-fan' }).click();
  await expect(row).toContainText('Published');
  await expect(page.getByLabel('Status')).toHaveValue('published');
  await expect(page.getByLabel('Summary')).toHaveValue('Quiet at night');

  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible();
  expect(await storedItem(page, id)).toMatchObject({ status: 'published', summary: 'Quiet at night' });

  await row.getByRole('button', { name: 'Unpublish desk-fan' }).click();
  await expect(page.getByLabel('Status')).toHaveValue('draft');
});

test('D2: reopening a form shows changes made in another tab, so saving it does not undo them', async ({ page }) => {
  await signIn(page);
  const { id } = await createItem(page, 'cable-clip', { tags: ['old'] });
  await page.goto(`/admin/items/${id}`);
  await expect(page.getByLabel('Tags')).toHaveValue('old');
  await page.getByRole('link', { name: 'Add item' }).click();
  await expect(page.getByRole('heading', { name: 'Add item' })).toBeVisible();

  const { id: _id, createdAt: _c, updatedAt: _u, ...input } = await storedItem(page, id);
  const res = await page.request.put(`/api/admin/items/${id}`, {
    data: { ...input, summary: 'Changed in another tab', tags: ['new', 'desk'] },
  });
  expect(res.status()).toBe(200);

  await items(page).getByRole('link', { name: 'cable-clip' }).click();
  await expect(page.getByLabel('Summary')).toHaveValue('Changed in another tab');
  await expect(page.getByLabel('Tags')).toHaveValue('new, desk');
  await page.getByLabel('Price label').fill('Free');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible();
  expect(await storedItem(page, id)).toMatchObject({
    summary: 'Changed in another tab',
    tags: ['new', 'desk'],
    priceLabel: 'Free',
  });
});

test('D4: a failed refresh while a form is open says so and keeps what was typed', async ({ page }) => {
  await signIn(page);
  const { id } = await createItem(page, 'foot-rest');
  await page.goto(`/admin/items/${id}`);
  await page.getByLabel('Summary').fill('Typed on a train');
  await page.route(`**/api/admin/items/${id}`, (route) => route.abort());
  await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange'))); // coming back to the tab refetches
  await expect(page.getByRole('alert')).toContainText("Couldn't check this item for newer changes.");
  await expect(page.getByLabel('Summary')).toHaveValue('Typed on a train');
});

test('D2: edits a seeded project', async ({ page }) => {
  await signIn(page);
  const inPublic = async () => (await page.request.get('/api/projects/shuttler')).json();
  const before = await inPublic();
  await page.getByRole('navigation', { name: 'Admin' }).getByRole('link', { name: 'Projects' }).click();
  const list = page.getByRole('list', { name: 'Projects' });
  await expect(list.getByRole('listitem')).toHaveCount(6);
  await list.getByRole('link', { name: before.title }).click();
  await expect(page.getByLabel('Title')).toHaveValue(before.title);
  await expect(page.getByLabel('Kind')).toHaveValue('personal');
  await expect(page.getByLabel('Stack')).toHaveValue(before.stack.join(', '));
  await expect(page.getByLabel('Repository link')).toHaveValue(before.repoUrl);

  const save = async () => {
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible();
  };
  await page.getByLabel('Summary').fill('Edited in the admin');
  await page.getByLabel('Stack').fill('Next.js, Edited');
  await page.getByLabel('Body').fill('## Edited');
  await page.getByLabel('Live link').fill('https://example.com/live');
  await save();
  const after = await inPublic();
  expect(after).toMatchObject({
    ...before,
    summary: 'Edited in the admin',
    stack: ['Next.js', 'Edited'],
    bodyHtml: expect.stringContaining('Edited</h2>'),
    liveUrl: 'https://example.com/live',
  });

  // Clearing an optional link stores "none", not an empty string the contract would refuse.
  await page.getByLabel('Live link').fill('');
  await save();
  expect((await inPublic()).liveUrl).toBeNull();
});

test('D2: delete asks for confirmation first', async ({ page }) => {
  await signIn(page);
  const { id } = await createItem(page, 'old-mouse');
  await page.goto(`/admin/items/${id}`);
  page.once('dialog', (d) => void d.dismiss());
  await page.getByRole('button', { name: 'Delete' }).click();
  await expect(items(page)).toContainText('old-mouse');

  page.once('dialog', (d) => {
    expect(d.message()).toBe('Delete "old-mouse"? This can\'t be undone.');
    void d.accept();
  });
  await page.getByRole('button', { name: 'Delete' }).click();
  await expect(page).toHaveURL(/\/admin\/items$/);
  await expect(items(page)).not.toContainText('old-mouse');
});

test('D5: uploads a photo with a required description and shows it', async ({ page }) => {
  await signIn(page);
  const { id } = await createItem(page, 'desk-mat');
  await page.goto(`/admin/items/${id}`);
  await page.getByLabel('Photo file').setInputFiles(png);
  await page.getByRole('button', { name: 'Upload photo' }).click();
  await expect(page.getByLabel('Photo description')).toHaveAccessibleDescription(/Add a description/);

  await page.getByLabel('Photo description').fill('Grey felt mat under a keyboard');
  await page.getByRole('button', { name: 'Upload photo' }).click();
  const photo = page.getByRole('img', { name: 'Grey felt mat under a keyboard' });
  await expect(photo).toBeVisible();
  expect(await photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible();
});

test('D5: "Insert image" in a Markdown field uploads one and places it at the cursor', async ({ page }) => {
  await signIn(page);
  const { id } = await createItem(page, 'night-lamp');
  await page.goto(`/admin/items/${id}`);
  const why = page.getByLabel('Why I recommend it');
  await why.fill('Before.\n\nAfter.');
  await why.evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(9, 9)); // after the blank line
  await page.getByLabel('Image file').setInputFiles(png);
  await page.getByLabel('Image description').fill('The lamp at night');
  await page.getByRole('button', { name: 'Insert image' }).click();
  await expect(why).toHaveValue(/^Before\.\n\n!\[The lamp at night\]\(\/media\/[0-9a-f-]{36}\)After\.$/);

  await page.getByRole('button', { name: 'Preview' }).click();
  await expect(page.locator('.prose img[alt="The lamp at night"]')).toBeVisible();
});

test('G1: publishing an item from the list turns on the Store tab', async ({ page }) => {
  await signIn(page);
  await createItem(page, 'neon');
  await page.reload();
  const header = page.getByRole('navigation', { name: 'Main' });
  await expect(header.getByRole('link', { name: 'Store' })).toHaveCount(0);
  const row = items(page).getByRole('listitem').filter({ hasText: 'neon' });
  await row.getByRole('button', { name: 'Publish neon' }).click();
  await expect(row).toContainText('Published');
  await expect(header.getByRole('link', { name: 'Store' })).toBeVisible();
});

test('D8: a category that still has items cannot be deleted, and says how many to move first', async ({ page }) => {
  await signIn(page);
  const res = await page.request.post('/api/admin/categories', {
    data: { slug: 'desk', name: 'Desk', code: 'D', colour: 'brown', description: 'Things on my desk' },
  });
  expect(res.status()).toBe(201);
  const desk = (await res.json()) as { id: string };
  for (const slug of ['pen-cup', 'coaster'])
    await page.request.post('/api/admin/items', {
      data: { slug, name: slug, summary: 'Useful', url: 'https://example.com', categoryId: desk.id },
    });
  await page.getByRole('navigation', { name: 'Admin' }).getByRole('link', { name: 'Categories' }).click();
  await page.getByRole('list', { name: 'Categories' }).getByRole('link', { name: 'D Desk' }).click();
  page.once('dialog', (d) => void d.accept());
  await page.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByRole('alert')).toHaveText('Move the 2 items in this category first');
  await expect(page.getByRole('list', { name: 'Categories' })).toContainText('Desk');
});

test('G4: the signed-in admin list and form have no accessibility errors, in either theme', async ({ page }) => {
  await signIn(page);
  await page.getByRole('link', { name: 'Add item' }).click();
  await page.getByRole('button', { name: 'Save' }).click(); // shows the field errors too
  await expect(page.getByLabel('Name', { exact: true })).toHaveAccessibleDescription('Required');
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(violations.map((v) => `${colorScheme} ${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
  }
});
