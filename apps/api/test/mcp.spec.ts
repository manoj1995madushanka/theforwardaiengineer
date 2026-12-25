import { connectMcpClient } from '@nestjs/mcp/testing';
import { profile } from '@portfolio/shared';
import request from 'supertest';
import { createApp } from './create-app.js';

let ctx: Awaited<ReturnType<typeof createApp>>, agent: ReturnType<typeof request.agent>;
type Client = Awaited<ReturnType<typeof connectMcpClient>>;
const clients = {} as Record<'modern' | 'legacy', Client>;
const eras = ['modern', 'legacy'] as const;

beforeAll(async () => {
  ctx = await createApp();
  agent = request.agent(ctx.app.getHttpServer());
  await agent.post('/api/auth/login').send({ password: 'pw' }).expect(204);
  for (const era of eras) clients[era] = await connectMcpClient(ctx.moduleRef, { era });
});
beforeEach(() => ctx.db.query('truncate projects, posts, items, categories'));
afterAll(async () => {
  for (const era of eras) await clients[era]?.close();
  await ctx.app.close();
});

const site = 'http://localhost:3000';
/** Created through the admin API, as Manoj would. */
const create = async (kind: string, body: Record<string, unknown>) =>
  (await agent.post(`/api/admin/${kind}`).send(body).expect(201)).body as { id: string };
/** What the assistant reads. */
const call = async (name: string, args: Record<string, unknown> = {}, client = clients.modern) => {
  const { content, isError } = await client.callTool({ name, arguments: args });
  return { text: (content as { text: string }[]).map((c) => c.text).join('\n'), isError: isError ?? false };
};
const read = async (name: string, args?: Record<string, unknown>) => {
  const { text, isError } = await call(name, args);
  expect(isError, text).toBe(false);
  return JSON.parse(text);
};

it('M1: get_profile returns the profile and the site address', async () => {
  const { siteUrl, ...rest } = await read('get_profile');
  expect(siteUrl).toBe(site);
  expect(rest).toEqual(profile);
});

const project = { slug: 'offers', title: 'Offers', summary: 'Ranks offers', kind: 'personal', status: 'published' };

it('M1: list_projects lists work first, each with the slug get_project needs, and filters by kind', async () => {
  await create('projects', { ...project, stack: ['Expo'] });
  await create('projects', { ...project, slug: 'crm', title: 'CRM', kind: 'work', org: 'Acme' });
  const crm = {
    slug: 'crm',
    title: 'CRM',
    summary: 'Ranks offers',
    kind: 'work',
    org: 'Acme',
    stack: [],
    pageUrl: `${site}/work/crm`,
  };
  const offers = { ...project, status: undefined, org: null, stack: ['Expo'], pageUrl: `${site}/work/offers` };
  expect(await read('list_projects')).toEqual([crm, offers]);
  expect(await read('list_projects', { kind: 'work' })).toEqual([crm]);
  expect(await read('list_projects', { kind: 'personal' })).toEqual([offers]);
});

it('M1: get_project returns the body as Markdown, with its links', async () => {
  const body = '## The problem\n\nToo *many* offers.';
  await create('projects', { ...project, body, repoUrl: 'https://github.com/example/offers' });
  expect(await read('get_project', { slug: 'offers' })).toEqual({
    slug: 'offers',
    title: 'Offers',
    summary: 'Ranks offers',
    kind: 'personal',
    org: null,
    stack: [],
    pageUrl: `${site}/work/offers`,
    repoUrl: 'https://github.com/example/offers',
    liveUrl: null,
    body,
  });
  expect(await call('get_project', { slug: 'nope' })).toEqual({ text: 'No published project "nope"', isError: true });
});

/** Two categories; the items in `gadgets` come first. */
async function store() {
  const category = { colour: 'blue', description: 'd' };
  const gadgets = await create('categories', {
    ...category,
    slug: 'gadgets',
    name: 'Gadgets',
    code: 'G',
    sortOrder: 1,
  });
  const mcp = await create('categories', { ...category, slug: 'ai-mcp', name: 'AI MCP', code: 'MCP', sortOrder: 2 });
  const live = { status: 'published', url: 'https://a.dev/x' };
  await create('items', {
    ...live,
    slug: 'usb-hub',
    name: 'USB hub',
    summary: 'Seven ports',
    tags: ['desk'],
    categoryId: gadgets.id,
    isAffiliate: true,
  });
  await create('items', {
    ...live,
    slug: 'db-server',
    name: 'Database server',
    summary: 'Ask your data',
    categoryId: mcp.id,
    relation: 'built',
  });
}
const names = async (args: Record<string, unknown>) =>
  (await read('search_store', args)).map((i: { name: string }) => i.name) as string[];

it('M1, S6: search_store returns each item with its page, relation and whether its link is an affiliate link', async () => {
  await store();
  expect(await read('search_store')).toEqual([
    {
      name: 'USB hub',
      summary: 'Seven ports',
      category: 'Gadgets',
      url: 'https://a.dev/x',
      relation: 'recommended',
      isAffiliate: true,
      pageUrl: `${site}/store/gadgets/usb-hub`,
    },
    {
      name: 'Database server',
      summary: 'Ask your data',
      category: 'AI MCP',
      url: 'https://a.dev/x',
      relation: 'built',
      isAffiliate: false,
      pageUrl: `${site}/store/ai-mcp/db-server`,
    },
  ]);
  const { tools } = await clients.modern.listTools();
  expect(tools.find((t) => t.name === 'search_store')?.description).toMatch(/isAffiliate.*tell the user/);
});

it('M1: search_store finds every word in any order, in the name, summary, tags or category', async () => {
  await store();
  expect(await names({ query: 'hub usb' })).toEqual(['USB hub']);
  expect(await names({ query: 'DATA' })).toEqual(['Database server']);
  expect(await names({ query: 'desk' })).toEqual(['USB hub']);
  expect(await names({ query: 'mcp server' })).toEqual(['Database server']);
  expect(await names({ query: 'usb server' })).toEqual([]);
  expect(await names({ query: '  ' })).toHaveLength(2);
});

it('M1: search_store filters by the name or slug of a category, together with the query', async () => {
  await store();
  expect(await names({ category: 'ai mcp' })).toEqual(['Database server']);
  expect(await names({ category: 'ai-mcp' })).toEqual(['Database server']);
  expect(await names({ category: 'Gadgets', query: 'database' })).toEqual([]);
  expect(await names({ category: 'AI' })).toEqual([]);
});

const post = { slug: 'here', title: 'Here', summary: 'Written here', status: 'published' };
const elsewhere = 'https://medium.com/@someone/a-post';

it('M1, B2: list_posts lists the newest first, each with its slug and where to read it, and filters by tag', async () => {
  await create('posts', { ...post, body: 'Text', tags: ['Spring Boot', 'aop'], publishedAt: '2026-01-01T00:00:00Z' });
  await create('posts', {
    ...post,
    slug: 'linked',
    title: 'Linked',
    externalUrl: elsewhere,
    publishedAt: '2026-02-01T00:00:00Z',
  });
  const here = {
    slug: 'here',
    title: 'Here',
    summary: 'Written here',
    publishedAt: '2026-01-01T00:00:00.000Z',
    tags: ['spring boot', 'aop'],
    url: `${site}/blog/here`,
  };
  const linked = {
    slug: 'linked',
    title: 'Linked',
    summary: 'Written here',
    publishedAt: '2026-02-01T00:00:00.000Z',
    tags: [],
    url: elsewhere,
  };
  expect(await read('list_posts')).toEqual([linked, here]);
  expect(await read('list_posts', { tag: 'Spring Boot ' })).toEqual([here]);
  expect(await read('list_posts', { tag: 'spring' })).toEqual([]);
});

it('M1, B2: get_post returns the Markdown of a post written here, and the link of one written elsewhere', async () => {
  const publishedAt = '2026-01-01T00:00:00.000Z';
  const body = '## Setup\n\n```bash\nnpm i\n```';
  await create('posts', { ...post, body, publishedAt });
  await create('posts', { ...post, slug: 'linked', externalUrl: elsewhere, publishedAt });
  const shared = { title: 'Here', summary: 'Written here', publishedAt, tags: [] };
  expect(await read('get_post', { slug: 'here' })).toEqual({ ...shared, slug: 'here', url: `${site}/blog/here`, body });
  expect(await read('get_post', { slug: 'linked' })).toEqual({ ...shared, slug: 'linked', url: elsewhere, body: null });
  expect(await call('get_post', { slug: 'nope' })).toEqual({ text: 'No published post "nope"', isError: true });
});

const TOOLS = ['get_post', 'get_profile', 'get_project', 'list_posts', 'list_projects', 'search_store'];

it.each(eras)('M1: a %s client gets exactly six tools, all read-only, and each one answers', async (era) => {
  const client = clients[era];
  expect(client.getProtocolEra()).toBe(era);
  const { tools } = await client.listTools();
  expect(tools.map((t) => t.name).sort()).toEqual(TOOLS);
  for (const tool of tools) expect(tool.annotations, tool.name).toMatchObject({ readOnlyHint: true });

  await store();
  await create('projects', project);
  await create('posts', { ...post, body: 'Text' });
  const args: Record<string, object> = { get_project: { slug: 'offers' }, get_post: { slug: 'here' } };
  for (const { name } of tools) {
    const { text, isError } = await call(name, { ...args[name] }, client);
    expect(isError, `${name}: ${text}`).toBe(false);
    expect(text, name).toContain(site);
  }
});

it('M2: a draft never appears in any tool, and asking for one says the same as for an unknown slug', async () => {
  const hidden = { title: 'Hidden', summary: 'Hidden', status: 'draft' };
  const category = { slug: 'secrets', name: 'Hidden', code: 'H', colour: 'red', description: 'd' };
  const { id: categoryId } = await create('categories', category);
  const item = { slug: 'item', name: 'Hidden', summary: 'Hidden', status: 'draft', url: 'https://a.dev', categoryId };
  await create('items', item);
  await create('projects', { ...hidden, slug: 'project', kind: 'work', body: 'Hidden' });
  await create('posts', { ...hidden, slug: 'post', body: 'Hidden' });
  await create('posts', { ...hidden, slug: 'linked', externalUrl: 'https://medium.com/hidden' });
  // Unpublished again: it keeps its publish date.
  await create('posts', { ...hidden, slug: 'dated', body: 'Hidden', publishedAt: '2026-01-01T00:00:00Z' });

  const calls: [string, Record<string, unknown>][] = [
    ['get_profile', {}],
    ['list_projects', {}],
    ['list_projects', { kind: 'work' }],
    ['get_project', { slug: 'project' }],
    ['search_store', {}],
    ['search_store', { query: 'hidden' }],
    ['search_store', { category: 'secrets' }],
    ['list_posts', {}],
    ['get_post', { slug: 'post' }],
    ['get_post', { slug: 'linked' }],
    ['get_post', { slug: 'dated' }],
  ];
  expect([...new Set(calls.map(([name]) => name))].sort()).toEqual(TOOLS);
  for (const [name, args] of calls) {
    const { text, isError } = await call(name, args);
    expect(text, `${name} ${JSON.stringify(args)}`).not.toMatch(/hidden/i);
    if (name === 'get_project')
      expect({ text, isError }).toEqual({ text: 'No published project "project"', isError: true });
    else if (name === 'get_post')
      expect({ text, isError }).toEqual({ text: `No published post "${args.slug as string}"`, isError: true });
    else if (name !== 'get_profile') expect(JSON.parse(text)).toEqual([]);
  }
});
