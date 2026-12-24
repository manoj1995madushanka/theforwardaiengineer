import { profile } from '@portfolio/shared';
import request from 'supertest';
import { PostsService } from '../src/posts/posts.service.js';
import { ProjectsService } from '../src/projects/projects.service.js';
import { SiteService } from '../src/site/site.service.js';
import { ItemsService } from '../src/store/items.service.js';
import { createApp } from './create-app.js';

const ORIGIN = 'http://localhost:3000'; // SITE_URL in vitest.config.ts
let ctx: Awaited<ReturnType<typeof createApp>>, agent: ReturnType<typeof request.agent>;
const visitor = () => request(ctx.app.getHttpServer());

beforeAll(async () => {
  ctx = await createApp();
  agent = request.agent(ctx.app.getHttpServer());
  await agent.post('/api/auth/login').send({ password: 'pw' }).expect(204);
});
beforeEach(() => ctx.db.query('truncate items, categories, projects, posts, videos'));
afterAll(() => ctx.app.close());

type Created = Record<string, unknown> & { id: string; updatedAt: string };
/** Created through the admin API, as Manoj would. */
const create = async (kind: string, fields: Record<string, unknown>) =>
  (await agent.post(`/api/admin/${kind}`).send(fields).expect(201)).body as Created;

const HARD_TITLE = 'Agents & </script><b>"tools"</b>';
const PUBLISHED = '2026-01-02T03:04:05.000Z';

/** One published entry of each kind, with a draft beside it, and a post written elsewhere. */
async function publishOneOfEach() {
  const live = { summary: 'Live summary', status: 'published' };
  const draft = { summary: 'Draft summary' };
  const project = await create('projects', { ...live, slug: 'tracker', title: 'Tracker', kind: 'work' });
  await create('projects', { ...draft, slug: 'draft', title: 'Draft', kind: 'work' });
  const category = { colour: 'blue', description: 'Things on my desk' };
  const gadgets = await create('categories', { ...category, slug: 'gadgets', name: 'Gadgets', code: 'G' });
  const empty = await create('categories', { ...category, slug: 'empty', name: 'Empty', code: 'E' });
  const link = { url: 'https://example.com' };
  const item = await create('items', { ...live, ...link, slug: 'usb-hub', name: 'USB hub', categoryId: gadgets.id });
  await create('items', { ...draft, ...link, slug: 'draft', name: 'Draft', categoryId: empty.id });
  const post = await create('posts', {
    ...live,
    slug: 'agents',
    title: HARD_TITLE,
    body: 'Text',
    publishedAt: PUBLISHED,
  });
  await create('posts', { ...live, slug: 'elsewhere', title: 'Elsewhere', externalUrl: 'https://medium.com/a-post' });
  await create('posts', { ...draft, slug: 'draft', title: 'Draft', body: 'Text' });
  await create('videos', { youtubeId: 'aB3_-xYz012', title: 'Video', status: 'published' });
  return { project, item, post };
}

const unescape = (s?: string) => s?.replace(/&#(\d+);/g, (_, code: string) => String.fromCharCode(Number(code)));
/** What a crawler or link preview reads in the first HTML. */
function head(html: string) {
  const first = (pattern: RegExp) => unescape(pattern.exec(html)?.[1]);
  const jsonLd = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1];
  return {
    title: first(/<title>(.*?)<\/title>/),
    description: first(/<meta name="description" content="(.*?)">/),
    canonical: first(/<link rel="canonical" href="(.*?)">/),
    ogTitle: first(/<meta property="og:title" content="(.*?)">/),
    ogDescription: first(/<meta property="og:description" content="(.*?)">/),
    ogUrl: first(/<meta property="og:url" content="(.*?)">/),
    ogImage: first(/<meta property="og:image" content="(.*?)">/),
    noindex: html.includes('<meta name="robots" content="noindex">'),
    jsonLd: jsonLd === undefined ? undefined : (JSON.parse(jsonLd) as Record<string, unknown>),
  };
}

const HOME = 'Manoj Madushanka | Senior full-stack engineer';
const STORE = 'Gadgets, MCP servers, AI skills and SaaS tools I use and recommend, plus a few I built.';
const GONE = ['Page not found', 'This page does not exist.'] as const;

describe('G2: the head-tag table in specs/3-data-and-api.md', () => {
  // path, status, title, description, and whether search engines are told not to index it
  it.each([
    ['/', 200, HOME, profile.headline, false],
    ['/work', 200, 'Work', 'Features I led at work, and things I built on my own.', false],
    ['/work/tracker', 200, 'Tracker', 'Live summary', false],
    ['/work/draft', 404, ...GONE, true],
    ['/work/nope', 404, ...GONE, true],
    ['/store', 200, 'Store', STORE, false],
    ['/store/gadgets', 200, 'Gadgets', 'Things on my desk', false],
    ['/store/empty', 404, ...GONE, true],
    ['/store/gadgets/usb-hub', 200, 'USB hub', 'Live summary', false],
    ['/store/gadgets/nope', 404, ...GONE, true],
    ['/store/empty/draft', 404, ...GONE, true],
    ['/blog', 200, 'Blog', 'Posts about building software and moving into AI.', false],
    ['/blog/agents', 200, HARD_TITLE, 'Live summary', false],
    ['/blog/elsewhere', 404, ...GONE, true],
    ['/blog/draft', 404, ...GONE, true],
    ['/videos', 200, 'Videos', 'Videos about building software and AI tools.', false],
    ['/about', 200, 'About', profile.summary, false],
    ['/admin', 200, 'Admin', 'Sign in', true],
    ['/admin/posts', 200, 'Admin', 'Sign in', true],
    ['/anything-else', 404, ...GONE, true],
  ])('G2: %s answers %i with its own tags', async (path, status, page, description, noindex) => {
    await publishOneOfEach();
    const title = path === '/' ? page : `${page} | Manoj Madushanka`;
    const { jsonLd: _, ...tags } = head((await visitor().get(path).expect(status)).text);
    expect(tags).toEqual({
      title,
      description,
      canonical: ORIGIN + path,
      ogTitle: title,
      ogDescription: description,
      ogUrl: ORIGIN + path,
      ogImage: `${ORIGIN}/og.png`,
      noindex,
    });
  });

  it('G2: an item under the wrong category answers 301 to the right one', async () => {
    await publishOneOfEach();
    await visitor().get('/store/empty/usb-hub').expect(301).expect('Location', '/store/gadgets/usb-hub');
  });

  it.each(['/work', '/store', '/blog', '/videos'])('G2: %s answers 404 while nothing is published', async (path) => {
    expect(head((await visitor().get(path).expect(404)).text)).toMatchObject({ noindex: true });
  });
});

// A search engine drops a page that answers 404, but comes back to one that answers 500.
it('G3: a page answers 500, not 404, when the database fails', async () => {
  const failure = new Error('Connection terminated');
  // The page doesn't wait for this query once another has failed. Left running, it can deadlock with the next truncate.
  const sections = vi.spyOn(ctx.app.get(SiteService), 'sections').mockResolvedValue([]);
  const failing = [
    vi.spyOn(ctx.app.get(ProjectsService), 'bySlug'),
    vi.spyOn(ctx.app.get(ItemsService), 'bySlug'),
    vi.spyOn(ctx.app.get(PostsService), 'publishedRow'),
  ];
  try {
    for (const query of failing) query.mockRejectedValue(failure);
    for (const path of ['/work/tracker', '/store/gadgets/usb-hub', '/blog/agents'])
      expect((await visitor().get(path)).status, path).toBe(500);
  } finally {
    for (const query of [sections, ...failing]) query.mockRestore();
  }
});

describe('G2: structured data', () => {
  it('G2: Home describes Manoj as a Person', async () => {
    expect(head((await visitor().get('/').expect(200)).text).jsonLd).toEqual({
      '@context': 'https://schema.org',
      '@type': 'Person',
      name: 'Manoj Madushanka',
      jobTitle: 'Senior full-stack engineer',
      url: `${ORIGIN}/`,
      sameAs: [profile.links.linkedin, profile.links.github, profile.links.youtube],
      address: { '@type': 'PostalAddress', addressLocality: 'Colombo', addressCountry: 'LK' },
    });
  });

  it('G2: a post is a BlogPosting with its dates, and its title cannot end the block early', async () => {
    const { post } = await publishOneOfEach();
    const { text } = await visitor().get('/blog/agents').expect(200);
    expect(head(text).jsonLd).toEqual({
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: HARD_TITLE,
      description: 'Live summary',
      datePublished: PUBLISHED,
      dateModified: post.updatedAt,
      author: { '@type': 'Person', name: 'Manoj Madushanka', url: `${ORIGIN}/` },
    });
  });

  it('G2: no other page has any', async () => {
    await publishOneOfEach();
    for (const path of ['/work', '/work/tracker', '/store/gadgets/usb-hub', '/blog', '/about', '/blog/nope'])
      expect(head((await visitor().get(path)).text).jsonLd, path).toBeUndefined();
  });
});

describe('G2: sitemap and robots', () => {
  /** Each address in the sitemap with its lastmod, which only entries have. */
  const sitemap = async () => {
    const res = await visitor()
      .get('/sitemap.xml')
      .expect(200)
      .expect('Content-Type', 'application/xml; charset=utf-8')
      .expect('Cache-Control', 'no-cache');
    const urls = res.text.match(/<url>[\s\S]*?<\/url>/g) ?? [];
    const read = (url: string, tag: string) => new RegExp(`<${tag}>(.*?)</${tag}>`).exec(url)?.[1];
    return urls.map((url) => [read(url, 'loc'), read(url, 'lastmod')]);
  };

  it('G2: the sitemap holds only Home and About until something is published', async () => {
    await create('projects', { slug: 'draft', title: 'Draft', summary: 'Draft', kind: 'work' });
    expect(await sitemap()).toEqual([
      [`${ORIGIN}/`, undefined],
      [`${ORIGIN}/about`, undefined],
    ]);
  });

  it('G2: the sitemap lists each section and store category with content and each published page, and every one answers 200', async () => {
    const { project, item, post } = await publishOneOfEach();
    const pages = await sitemap();
    expect(pages).toEqual([
      [`${ORIGIN}/`, undefined],
      [`${ORIGIN}/about`, undefined],
      [`${ORIGIN}/work`, undefined],
      [`${ORIGIN}/store`, undefined],
      [`${ORIGIN}/blog`, undefined],
      [`${ORIGIN}/videos`, undefined],
      [`${ORIGIN}/blog/agents`, post.updatedAt],
      [`${ORIGIN}/store/gadgets`, undefined], // and not /store/empty, which holds only a draft
      [`${ORIGIN}/store/gadgets/usb-hub`, item.updatedAt],
      [`${ORIGIN}/work/tracker`, project.updatedAt],
    ]);
    for (const [url] of pages) {
      const res = await visitor().get(url!.slice(ORIGIN.length)).expect(200);
      expect(head(res.text)).toMatchObject({ canonical: url, noindex: false });
    }
  });

  it('G2: robots.txt allows everything, names the sitemap and does not mention /admin', async () => {
    const res = await visitor().get('/robots.txt').expect(200).expect('Content-Type', 'text/plain; charset=utf-8');
    expect(res.text).toBe(`User-agent: *\nAllow: /\n\nSitemap: ${ORIGIN}/sitemap.xml\n`);
  });
});
