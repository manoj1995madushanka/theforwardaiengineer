import type { Stored, PostInput, PostSummary } from '@portfolio/shared';
import request from 'supertest';
import { createApp } from './create-app.js';

let ctx: Awaited<ReturnType<typeof createApp>>, agent: ReturnType<typeof request.agent>;
const visitor = () => request(ctx.app.getHttpServer());

beforeAll(async () => {
  ctx = await createApp();
  agent = request.agent(ctx.app.getHttpServer());
  await agent.post('/api/auth/login').send({ password: 'pw' }).expect(204);
});
beforeEach(() => ctx.db.query('truncate posts'));
afterAll(() => ctx.app.close());

const elsewhere = 'https://medium.com/@someone/a-post';
const valid = { slug: 'first', title: 'First', summary: 'About it' };
/** Created through the admin API, as Manoj would. */
const post = async (fields: Record<string, unknown> = {}) =>
  (
    await agent
      .post('/api/admin/posts')
      .send({ ...valid, ...fields })
      .expect(201)
  ).body as Stored<PostInput>;
/** What the admin sends back: the stored post without the server's fields. */
const toInput = ({ id: _id, createdAt: _c, updatedAt: _u, ...input }: Stored<PostInput>) => input;
const update = async (stored: Stored<PostInput>, fields: Partial<PostInput>) =>
  (
    await agent
      .put(`/api/admin/posts/${stored.id}`)
      .send({ ...toInput(stored), ...fields })
      .expect(200)
  ).body as Stored<PostInput>;
const listed = async () => (await visitor().get('/api/posts').expect(200)).body as PostSummary[];

it("B2: a post can't have both a body and a link, even as a draft", async () => {
  const res = await agent
    .post('/api/admin/posts')
    .send({ ...valid, body: 'Text', externalUrl: elsewhere })
    .expect(400);
  expect(res.body.message).toEqual(['externalUrl: Write the post here or link to it, not both']);
  const stored = await post({ body: 'Text' });
  await agent
    .put(`/api/admin/posts/${stored.id}`)
    .send({ ...toInput(stored), externalUrl: elsewhere })
    .expect(400);
});

it('B2: a post needs a body or a link to be published, but not as a draft', async () => {
  const draft = await post();
  const res = await agent
    .put(`/api/admin/posts/${draft.id}`)
    .send({ ...toInput(draft), status: 'published' })
    .expect(400);
  expect(res.body.message).toEqual(['body: Add the text or a link before publishing']);
  await update(draft, { status: 'published', externalUrl: elsewhere });
  await post({ slug: 'second', status: 'published', body: 'Text' });
  expect(await listed()).toHaveLength(2);
});

it('B2: publishing sets the date, and unpublishing keeps it', async () => {
  const before = Date.now();
  const draft = await post({ body: 'Text' });
  expect(draft.publishedAt).toBeNull();

  const live = await update(draft, { status: 'published' });
  const date = live.publishedAt!;
  expect(Date.parse(date)).toBeGreaterThanOrEqual(before);
  expect(Date.parse(date)).toBeLessThanOrEqual(Date.now());

  const hidden = await update(live, { status: 'draft' });
  expect(hidden.publishedAt).toBe(date);
  expect((await update(hidden, { status: 'published' })).publishedAt).toBe(date);

  // A date typed by hand stays, whatever offset it came with, and a new post can be published straight away.
  const old = await post({ slug: 'old', status: 'published', body: 'Text', publishedAt: '2024-03-01T09:00:00+05:30' });
  expect(old.publishedAt).toBe('2024-03-01T03:30:00.000Z');
  expect((await post({ slug: 'new', status: 'published', body: 'Text' })).publishedAt).not.toBeNull();
});

it('B1: lists published posts newest first, with reading time and tags, and without their text', async () => {
  const live = { status: 'published', body: 'Text' };
  await post({ ...live, slug: 'middle', publishedAt: '2026-02-01T00:00:00Z' });
  await post({ ...live, slug: 'oldest', publishedAt: '2026-01-01T00:00:00Z' });
  await post({
    slug: 'newest',
    title: 'Newest',
    status: 'published',
    body: 'word '.repeat(660),
    tags: ['React', 'NestJS'],
    publishedAt: '2026-03-01T00:00:00Z',
  });
  await post({ slug: 'not-yet', body: 'Text' });
  const posts = await listed();
  expect(posts.map((p) => p.slug)).toEqual(['newest', 'middle', 'oldest']);
  expect(posts[0]).toEqual({
    slug: 'newest',
    title: 'Newest',
    summary: 'About it',
    externalUrl: null,
    image: null,
    tags: ['react', 'nestjs'],
    readingMinutes: 3,
    publishedAt: '2026-03-01T00:00:00.000Z',
  });
});

it('B2: a linked post is listed with its link, and has no page or reading time of its own', async () => {
  await post({ slug: 'linked', status: 'published', externalUrl: elsewhere });
  expect(await listed()).toMatchObject([{ slug: 'linked', externalUrl: elsewhere, readingMinutes: null }]);
  await visitor().get('/api/posts/linked').expect(404);
});

it('B3: one post adds its body as HTML with highlighted code; drafts and unknown posts are 404', async () => {
  const draft = await post({ body: '## Setup\n\n```bash\nnpm i\n```' });
  await visitor().get('/api/posts/first').expect(404);
  await visitor().get('/api/posts/nope').expect(404);
  await visitor().get('/api/admin/posts').expect(401);
  await update(draft, { status: 'published' });
  const { bodyHtml, ...summary } = (await visitor().get('/api/posts/first').expect(200)).body;
  expect([summary]).toEqual(await listed());
  expect(bodyHtml).toContain('Setup</h2>');
  expect(bodyHtml).toContain('class="shiki');
  expect((await visitor().get('/api/site').expect(200)).body).toEqual({ sections: ['blog'] });
});

it('D2: the admin adds, edits and deletes a post, and refuses a slug already used', async () => {
  const first = await post();
  await post({ slug: 'second', title: 'Second' });
  await update(first, { title: 'First, edited' });
  const list = (await agent.get('/api/admin/posts').expect(200)).body as { title: string }[];
  expect(list.map((p) => p.title)).toEqual(['First, edited', 'Second']); // last edited first
  const taken = await agent
    .put(`/api/admin/posts/${first.id}`)
    .send({ ...toInput(first), slug: 'second' })
    .expect(409);
  expect(taken.body.message).toBe('slug: Already used');
  await agent.delete(`/api/admin/posts/${first.id}`).expect(204);
  await agent.get(`/api/admin/posts/${first.id}`).expect(404);
});

it('G2, G3: the blog pages have their title and description, and answer 404 until a post is published', async () => {
  const draft = await post({ title: 'First <post>', body: 'Text' });
  for (const page of ['/blog', '/blog/first', '/blog/nope']) {
    const res = await visitor().get(page).expect(404);
    expect(res.text).not.toContain('First');
  }
  await update(draft, { status: 'published' });
  await post({ slug: 'linked', status: 'published', externalUrl: elsewhere });
  const list = (await visitor().get('/blog').expect(200)).text;
  expect(list).toContain('<title>Blog | Manoj Madushanka</title>');
  expect(list).toContain('content="Posts about building software and moving into AI."');
  const one = (await visitor().get('/blog/first').expect(200)).text;
  expect(one).toContain('<title>First &#60;post&#62; | Manoj Madushanka</title>');
  expect(one).toContain('<meta name="description" content="About it">');
  await visitor().get('/blog/linked').expect(404);
});

it('B4: the feed holds the 20 newest published posts, escaped, each with its link, date and id', async () => {
  const feed = async () => {
    const res = await visitor()
      .get('/rss.xml')
      .expect(200)
      .expect('Content-Type', 'application/rss+xml; charset=utf-8');
    return { text: res.text, items: res.text.match(/<item>[\s\S]*?<\/item>/g) ?? [] };
  };
  expect((await feed()).items).toEqual([]);
  for (let n = 1; n <= 20; n++)
    await post({
      slug: `post-${n}`,
      title: `Post ${n}`,
      status: 'published',
      body: 'Text',
      publishedAt: new Date(Date.UTC(2026, 0, n)).toISOString(),
    });
  const linked = await post({
    slug: 'linked',
    title: 'Q&A: <b>"tips"</b>\u0008',
    status: 'published',
    externalUrl: `${elsewhere}?a=1&b=2`,
    publishedAt: '2026-02-01T09:30:00Z',
  });
  await post({ slug: 'hidden', title: 'Hidden', body: 'Text' });

  const { text, items } = await feed();
  expect(items).toHaveLength(20);
  const titles = items.map((item) => /<title>(.*)<\/title>/.exec(item)?.[1]);
  expect(titles.slice(0, 2)).toEqual(['Q&#38;A: &#60;b&#62;&#34;tips&#34;&#60;/b&#62;', 'Post 20']);
  expect(titles.at(-1)).toBe('Post 2'); // Post 1 is the 21st
  expect(text).not.toContain('Hidden');
  expect(items[0]).toContain(`<link>${elsewhere}?a=1&#38;b=2</link>`);
  expect(items[0]).toContain(`<guid isPermaLink="false">${linked.id}</guid>`);
  expect(items[0]).toContain('<pubDate>Sun, 01 Feb 2026 09:30:00 GMT</pubDate>');
  expect(items[0]).toContain('<description>About it</description>');
  expect(items[1]).toContain('<link>http://localhost:3000/blog/post-20</link>');
});
