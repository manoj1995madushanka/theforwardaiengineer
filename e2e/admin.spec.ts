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

test.describe('posts', () => {
  test.use({ timezoneId: 'Asia/Colombo' }); // not UTC, so a date that shifts would show

  const save = async (page: Page) => {
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible();
  };
  const remove = async (page: Page) => {
    page.once('dialog', (d) => void d.accept());
    await page.getByRole('button', { name: 'Delete' }).click();
    await expect(page).toHaveURL(/\/admin\/posts$/);
  };
  async function newPost(page: Page, title: string) {
    await signIn(page);
    await page.getByRole('navigation', { name: 'Admin' }).getByRole('link', { name: 'Posts' }).click();
    await page.getByRole('link', { name: 'Add post' }).click();
    await page.getByLabel('Title').fill(title);
    await page.getByLabel('Summary').fill('What it says');
  }

  test('D7: the post editor previews a code block, highlighted exactly as it is published', async ({ page }) => {
    await newPost(page, 'Typed config');
    await page
      .getByLabel('Body', { exact: true })
      .fill(
        "Read it **once**:\n\n```typescript\nconst port: number = 3000; // default, unless the environment sets another one\nexport const host = 'x';\n```",
      );
    await page.getByRole('button', { name: 'Preview' }).click();
    const preview = page.locator('.prose');
    await expect(preview.locator('pre code')).toContainText('const port: number = 3000; // default');
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme });
      const colours = await preview
        .locator('pre .line span')
        .evaluateAll((spans) => spans.map((s) => getComputedStyle(s).color));
      expect(new Set(colours).size).toBeGreaterThanOrEqual(4); // keyword, name, value and comment differ
    }

    // G4: a long line scrolls inside its own box. It must not push the form off a phone's screen.
    const desktop = page.viewportSize()!;
    await page.setViewportSize({ width: 360, height: 740 });
    const box = (await preview.locator('pre').boundingBox())!;
    expect(box.x + box.width).toBeLessThanOrEqual(360);
    await page.setViewportSize(desktop);

    await page.getByLabel('Status').selectOption('published');
    await save(page);
    const { bodyHtml } = await (await page.request.get('/api/posts/typed-config')).json();
    await page.getByRole('button', { name: 'Preview' }).click();
    await expect(preview.locator('pre code')).toBeVisible();
    const [shown, published] = await preview.evaluate((el, html) => {
      const copy = document.createElement('div');
      copy.innerHTML = html;
      const shown = el.cloneNode(true) as HTMLElement;
      shown.querySelectorAll('.code > :not(pre)').forEach((button) => button.remove()); // the page adds these (B3)
      return [shown.innerHTML, copy.innerHTML];
    }, bodyHtml as string);
    expect(shown).toBe(published);
    await expect(preview.getByRole('button', { name: 'Copy' })).toBeVisible();
    await remove(page);
  });

  test('B2: the form refuses a body with a link, and publishing with neither, and keeps what was typed', async ({
    page,
  }) => {
    await newPost(page, 'Either or');
    const body = page.getByLabel('Body', { exact: true });
    const link = page.getByLabel('Link to the post');
    await page.getByLabel('Status').selectOption('published');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(body).toHaveAccessibleDescription(/Add the text or a link before publishing/);

    await body.fill('Written here');
    await link.fill('https://medium.com/@someone/a-post');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(link).toHaveAccessibleDescription(/Write the post here or link to it, not both/);
    await expect(body).toHaveValue('Written here');

    await body.fill('');
    await page.getByLabel('Tags').fill('React, Careers');
    await save(page);
    const posts = await (await page.request.get('/api/posts')).json();
    expect(posts).toMatchObject([
      { slug: 'either-or', externalUrl: 'https://medium.com/@someone/a-post', tags: ['react', 'careers'] },
    ]);
    await remove(page);
  });

  test('D2: the publish date fills in on publishing, and a date typed by hand is stored in local time', async ({
    page,
  }) => {
    await newPost(page, 'Dated');
    const date = page.getByLabel('Publish date');
    const inPublic = async () => (await (await page.request.get('/api/posts/dated')).json()).publishedAt as string;
    await page.getByLabel('Body', { exact: true }).fill('Text');
    await page.getByLabel('Status').selectOption('published');
    await save(page);
    await expect(date).toHaveValue(/^\d{4}-\d\d-\d\dT\d\d:\d\d$/);
    const stamped = await inPublic();
    expect(Math.abs(Date.now() - Date.parse(stamped))).toBeLessThan(60_000);

    // Saving something else must not cut the seconds off the date.
    await page.getByLabel('Summary').fill('Edited');
    await save(page);
    expect(await inPublic()).toBe(stamped);

    await date.fill('2025-03-01T09:00');
    await save(page);
    expect(await inPublic()).toBe('2025-03-01T03:30:00.000Z'); // Colombo is UTC+5:30
    await page.reload();
    await expect(date).toHaveValue('2025-03-01T09:00');

    // Unpublishing from the list keeps the date.
    await page.getByRole('button', { name: 'Unpublish Dated' }).click();
    await expect(page.getByRole('button', { name: 'Publish Dated', exact: true })).toBeVisible();
    await expect(date).toHaveValue('2025-03-01T09:00');
    await remove(page);
  });

  test('D4: a half-typed publish date is refused, not dropped', async ({ page }) => {
    await newPost(page, 'Half a date');
    const date = page.getByLabel('Publish date');
    await date.focus();
    await page.keyboard.type('12');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(date).toHaveAccessibleDescription(/Enter the whole date and time, or clear it/);
    await date.fill('2025-03-01T09:00');
    await save(page);
    await remove(page);
  });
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

for (const [kind, first] of [
  ['item', 'Name'],
  ['post', 'Title'],
] as const)
  test(`G4: the signed-in ${kind} list and form have no accessibility errors in either theme, and fit a phone`, async ({
    page,
  }) => {
    await signIn(page);
    await page.goto(`/admin/${kind}s`);
    await page.getByRole('link', { name: `Add ${kind}` }).click();
    await page.getByRole('button', { name: 'Save' }).click(); // shows the field errors too
    await expect(page.getByLabel(first, { exact: true })).toHaveAccessibleDescription('Required');
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(violations.map((v) => `${colorScheme} ${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
    }
    await page.setViewportSize({ width: 360, height: 740 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
