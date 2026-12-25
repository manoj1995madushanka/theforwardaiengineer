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

test.describe('videos', () => {
  // The server asks YouTube, out of the browser's reach, so the lookup's answer is replaced as well as the thumbnail.
  const thumbnail = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
  const linkTo = (id: string) => `https://www.youtube.com/watch?v=${id}`;
  const [FIRST, SECOND, MISSING, SILENT] = ['first-video', 'secondvideo', 'missing_vid', 'silent__vid'];
  const refused = "YouTube didn't find this video, or it can't be embedded";
  const silent = "YouTube didn't answer. Try again, or type the title yourself.";

  /** Opens the videos in the admin. Returns the links the page looked up, in order. */
  async function openVideos(page: Page) {
    const asked: string[] = [];
    await page.route('https://i.ytimg.com/**', (route) =>
      route.fulfill({ contentType: 'image/png', body: png.buffer }),
    );
    await page.route('**/api/admin/videos/lookup', (route) => {
      const { url } = route.request().postDataJSON() as { url: string };
      asked.push(url);
      const fail = (status: number, message: string) =>
        route.fulfill({ status, json: { statusCode: status, message } });
      if (url.includes(MISSING!)) return fail(422, `url: ${refused}`);
      if (url.includes(SILENT!)) return fail(502, `url: ${silent}`);
      const youtubeId = url.includes(FIRST!) ? FIRST! : SECOND!;
      const title = youtubeId === FIRST ? 'Agents, explained' : 'MCP in ten minutes';
      return route.fulfill({ json: { youtubeId, title, thumbnailUrl: thumbnail(youtubeId) } });
    });
    await signIn(page);
    await page.getByRole('navigation', { name: 'Admin' }).getByRole('link', { name: 'Videos' }).click();
    return asked;
  }
  async function newVideo(page: Page) {
    const asked = await openVideos(page);
    await addVideo(page);
    return asked;
  }
  async function addVideo(page: Page) {
    await page.getByRole('link', { name: 'Add video' }).click();
    await expect(page.getByRole('heading', { name: 'Add video' })).toBeVisible();
  }
  const link = (page: Page) => page.getByLabel('YouTube link');
  const title = (page: Page) => page.getByLabel('Title', { exact: true });
  const photo = (page: Page) => page.getByRole('img', { name: 'Thumbnail' });
  const save = async (page: Page) => {
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible();
  };
  const remove = async (page: Page) => {
    page.once('dialog', (d) => void d.accept());
    await page.getByRole('button', { name: 'Delete' }).click();
    await expect(page).toHaveURL(/\/admin\/videos$/);
  };

  test('D6: pasting a YouTube link fills in the title and thumbnail, and the video can be published', async ({
    page,
  }) => {
    const asked = await newVideo(page);
    await expect(photo(page)).toHaveCount(0);
    await link(page).fill(`https://youtu.be/${FIRST}?si=tracking`);
    await expect(title(page)).toHaveValue('Agents, explained');
    await expect(photo(page)).toHaveAttribute('src', thumbnail(FIRST!));
    expect(await photo(page).evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    expect(asked).toEqual([`https://youtu.be/${FIRST}?si=tracking`]);

    await page.getByLabel('Note').fill('Start here');
    await page.getByLabel('Tags').fill('Agents');
    await page.getByLabel('Status').selectOption('published');
    await save(page);
    expect(await (await page.request.get('/api/videos')).json()).toMatchObject([
      { youtubeId: FIRST, title: 'Agents, explained', note: 'Start here', tags: ['agents'] },
    ]);

    // Opened again, the stored id shows as a link with its thumbnail, and YouTube isn't asked again.
    await page.reload();
    await expect(link(page)).toHaveValue(linkTo(FIRST!));
    await expect(photo(page)).toBeVisible();
    expect(asked).toHaveLength(1);
    await remove(page);
  });

  test("D6, D4: a title already typed is kept, and YouTube's is offered beside it", async ({ page }) => {
    await newVideo(page);
    await title(page).fill('My own title');
    await link(page).fill(linkTo(FIRST!));
    const offer = page.getByRole('status').filter({ hasText: 'Agents, explained' });
    await expect(offer).toBeVisible();
    await expect(title(page)).toHaveValue('My own title');
    await page.getByRole('button', { name: "Use YouTube's title" }).click();
    await expect(title(page)).toHaveValue('Agents, explained');
    await expect(offer).toHaveCount(0);

    // A title that came from YouTube follows the link. One that was edited doesn't.
    await link(page).fill(linkTo(SECOND!));
    await expect(title(page)).toHaveValue('MCP in ten minutes');
    await title(page).fill('MCP, my way');
    await link(page).fill(linkTo(FIRST!));
    await expect(offer).toBeVisible();
    await expect(title(page)).toHaveValue('MCP, my way');
  });

  test("D6, D4: a video YouTube doesn't have is refused beside the link, and can't be saved", async ({ page }) => {
    await newVideo(page);
    await title(page).fill('Gone');
    await link(page).fill(linkTo(MISSING!));
    await expect(link(page)).toHaveAccessibleDescription(new RegExp(refused));
    await expect(photo(page)).toHaveCount(0);
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(link(page)).toBeFocused();
    await expect(link(page)).toHaveValue(linkTo(MISSING!));
    await expect(link(page)).toHaveAccessibleDescription(new RegExp(refused));
    expect(await (await page.request.get('/api/admin/videos')).json()).toEqual([]);

    await link(page).fill('hello-world'); // the length of an id, but not a link
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(link(page)).toHaveAccessibleDescription(/Paste a link to a YouTube video/);
    await expect(link(page)).toHaveValue('hello-world');
    await expect(title(page)).toHaveValue('Gone');
  });

  test('D6: when YouTube does not answer, the lookup can be tried again or the title typed by hand', async ({
    page,
  }) => {
    const asked = await newVideo(page);
    await link(page).fill(linkTo(SILENT!));
    const said = page.getByRole('status').filter({ hasText: silent });
    await expect(said).toBeVisible();
    await said.getByRole('button', { name: 'Try again' }).click();
    await expect.poll(() => asked).toHaveLength(2);
    await expect(said).toBeVisible();
    await title(page).fill('Typed by hand');
    await save(page);
    await remove(page);
  });

  test('D6: only the answer for the last link pasted counts', async ({ page }) => {
    await newVideo(page);
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route('**/api/admin/videos/lookup', async (route) => {
      if ((route.request().postDataJSON() as { url: string }).url.includes(MISSING!)) await held;
      await route.fallback();
    });
    await link(page).fill(linkTo(MISSING!));
    await expect(page.getByRole('status').filter({ hasText: 'Looking up the video' })).toBeVisible();
    await link(page).fill(linkTo(SECOND!));
    await expect(title(page)).toHaveValue('MCP in ten minutes');
    const late = page.waitForResponse((r) => r.status() === 422);
    release();
    await late;
    await save(page);
    await expect(link(page)).toHaveValue(linkTo(SECOND!));
    await remove(page);
  });

  test('D2, D4: a video already added is refused beside its link, and the list publishes and unpublishes', async ({
    page,
  }) => {
    await newVideo(page);
    await link(page).fill(linkTo(FIRST!));
    await expect(title(page)).toHaveValue('Agents, explained');
    await save(page);
    await addVideo(page);
    await link(page).fill(`https://youtu.be/${FIRST}`);
    await expect(title(page)).toHaveValue('Agents, explained');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(link(page)).toHaveAccessibleDescription(/Already used/);
    await expect(link(page)).toHaveValue(`https://youtu.be/${FIRST}`);

    page.once('dialog', (d) => void d.accept()); // leaving the refused form
    const list = page.getByRole('list', { name: 'Videos' });
    await list.getByRole('link', { name: 'Agents, explained' }).click();
    await expect(page.getByRole('heading', { name: 'Edit video' })).toBeVisible();
    await list.getByRole('button', { name: 'Publish Agents, explained' }).click();
    await expect(page.getByLabel('Status')).toHaveValue('published');
    await expect(page.getByLabel('Publish date')).not.toHaveValue('');
    await list.getByRole('button', { name: 'Unpublish Agents, explained' }).click();
    await expect(page.getByLabel('Status')).toHaveValue('draft');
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

test('G4: saving and publishing by keyboard leaves the focus on the button that was pressed', async ({ page }) => {
  await signIn(page);
  await page.goto('/admin/categories/new'); // opened directly, so adding is the first navigation inside the app
  await page.getByLabel('Name', { exact: true }).fill('Keyboard');
  await page.getByLabel('Code').fill('K');
  await page.getByLabel('Description').fill('Made without a mouse');
  const save = page.getByRole('button', { name: 'Save', exact: true });
  let saves = 0;
  await page.route('**/api/admin/categories**', async (route) => {
    if (route.request().method() !== 'GET') {
      saves++;
      await new Promise((done) => setTimeout(done, 300)); // long enough to press twice
    }
    return route.fallback();
  });
  await save.press('Enter');
  await save.press('Enter'); // pressed again while it works: ignored
  await expect(page.getByRole('heading', { name: 'Edit category' })).toBeVisible();
  await expect(save).toBeFocused();
  expect(saves).toBe(1);
  await save.press('Enter');
  await expect(save).toHaveAttribute('aria-disabled', 'true');
  await expect(save).not.toHaveAttribute('aria-disabled');
  await expect(save).toBeFocused();
  page.once('dialog', (d) => void d.accept());
  await page.getByRole('button', { name: 'Delete' }).press('Enter');
  await expect(page.getByText('Choose a category to edit, or add one.')).toBeVisible();

  await page.goto('/admin/projects');
  await page.getByRole('button', { name: 'Unpublish Shuttler: live van routes' }).press('Space');
  const publish = page.getByRole('button', { name: 'Publish Shuttler: live van routes', exact: true });
  await expect(publish).toBeFocused(); // although the entry moved to the top of the list
  await publish.press('Space');
  await expect(page.getByRole('button', { name: 'Unpublish Shuttler: live van routes' })).toBeFocused();
});

test('G7: an admin list keeps its entries when a refresh fails', async ({ page }) => {
  await signIn(page);
  await page.goto('/admin/projects');
  const entries = page.getByRole('list', { name: 'Projects' }).getByRole('listitem');
  await expect(entries.first()).toBeVisible();
  const count = await entries.count();
  let failed = 0;
  await page.route('**/api/admin/projects', async (route) => {
    await route.fulfill({ status: 500, json: { statusCode: 500, message: 'Internal server error' } });
    failed++;
  });
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange', { bubbles: true })));
  await expect.poll(() => failed).toBe(2); // the request and its one retry
  await expect(page.getByRole('alert')).toContainText("Couldn't refresh the projects.");
  await expect(entries).toHaveCount(count);

  // The entry has changed since the list was loaded. Unpublishing it from the old list must keep that change.
  await page.unroute('**/api/admin/projects');
  const all = (await (await page.request.get('/api/admin/projects')).json()) as Record<string, unknown>[];
  const { id, createdAt: _c, updatedAt: _u, ...input } = all.find((p) => p.slug === 'shuttler')!;
  const stored = `/api/admin/projects/${String(id)}`;
  await page.request.put(stored, { data: { ...input, summary: 'Edited elsewhere' } });
  await page.getByRole('button', { name: 'Unpublish Shuttler: live van routes' }).click();
  await expect(page.getByRole('button', { name: 'Publish Shuttler: live van routes', exact: true })).toBeVisible();
  expect(await (await page.request.get(stored)).json()).toMatchObject({ summary: 'Edited elsewhere', status: 'draft' });
  await page.request.put(stored, { data: input });
});

for (const [kind, first, path] of [
  ['item', 'Name', '/admin/items'],
  ['category', 'Name', '/admin/categories'],
  ['project', 'Title', '/admin/projects'],
  ['post', 'Title', '/admin/posts'],
  ['video', 'Title', '/admin/videos'],
] as const)
  test(`G4: the signed-in ${kind} list and form have no accessibility errors in either theme, and fit a phone`, async ({
    page,
  }) => {
    await signIn(page);
    await page.goto(path);
    await page.getByRole('link', { name: `Add ${kind}` }).click();
    await page.getByRole('button', { name: 'Save', exact: true }).click(); // shows the field errors too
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
