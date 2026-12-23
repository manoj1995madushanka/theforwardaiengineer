import request from 'supertest';
import { createApp } from './create-app.js';

let ctx: Awaited<ReturnType<typeof createApp>>, agent: ReturnType<typeof request.agent>;
const visitor = () => request(ctx.app.getHttpServer());

beforeAll(async () => {
  ctx = await createApp();
  agent = request.agent(ctx.app.getHttpServer());
  await agent.post('/api/auth/login').send({ password: 'pw' }).expect(204);
});
beforeEach(() => ctx.db.query('truncate items, categories'));
afterAll(() => ctx.app.close());

/** Created through the admin API, as Manoj would. */
async function category(fields: { slug: string; name: string; code: string; sortOrder?: number }) {
  const body = { colour: 'blue', description: `${fields.name} I use`, ...fields };
  return (await agent.post('/api/admin/categories').send(body).expect(201)).body as { id: string; slug: string };
}
async function item(cat: { id: string }, slug: string, fields: Record<string, unknown> = {}) {
  const body = { slug, name: slug, summary: 'Useful', categoryId: cat.id, url: 'https://example.com', ...fields };
  return (await agent.post('/api/admin/items').send(body).expect(201)).body as { id: string; slug: string };
}

it('S1: lists only categories with published items, in admin order, counting published items only', async () => {
  const gadgets = await category({ slug: 'gadgets', name: 'Gadgets', code: 'G', sortOrder: 20 });
  const mcp = await category({ slug: 'ai-mcp', name: 'AI MCP', code: 'MCP', sortOrder: 10 });
  await category({ slug: 'saas', name: 'SaaS', code: 'S', sortOrder: 5 }); // empty
  const skills = await category({ slug: 'ai-skills', name: 'AI Skills', code: 'SK', sortOrder: 1 });
  await item(gadgets, 'usb-hub', { status: 'published' });
  await item(gadgets, 'desk-mat', { status: 'published' });
  await item(gadgets, 'lamp'); // draft
  await item(mcp, 'site-mcp', { status: 'published' });
  await item(skills, 'spec-skill'); // draft only, so the category stays hidden

  expect((await visitor().get('/api/categories').expect(200)).body).toEqual([
    { slug: 'ai-mcp', name: 'AI MCP', code: 'MCP', colour: 'blue', description: 'AI MCP I use', itemCount: 1 },
    { slug: 'gadgets', name: 'Gadgets', code: 'G', colour: 'blue', description: 'Gadgets I use', itemCount: 2 },
  ]);
});

it('G1: drafts appear in no public endpoint, and only published content turns a section on', async () => {
  const cat = await category({ slug: 'saas', name: 'SaaS', code: 'S' });
  await item(cat, 'draft-one');
  expect((await visitor().get('/').expect(200)).text).toContain('<meta name="sections" content="">');
  expect((await visitor().get('/api/site').expect(200)).body).toEqual({ sections: [] });
  expect((await visitor().get('/api/items').expect(200)).body).toEqual([]);
  expect((await visitor().get('/api/categories').expect(200)).body).toEqual([]);
  for (const page of ['/store', '/store/saas', '/store/saas/draft-one']) await visitor().get(page).expect(404);

  await item(cat, 'live-one', { status: 'published' });
  const res = await visitor().get('/api/items').expect(200);
  expect(res.body.map((i: { slug: string }) => i.slug)).toEqual(['live-one']);
  await visitor().get('/api/items/draft-one').expect(404);
  const html = (await visitor().get('/').expect(200)).text;
  expect(html).toContain('<meta name="sections" content="store">');
  expect(html).toContain('<title>Manoj Madushanka | Senior full-stack engineer</title>');
  await visitor().get('/no-such-page').expect(404);
});

it('S6: marks amzn.to links as Amazon, and aws.amazon.com links as not', async () => {
  const cat = await category({ slug: 'gadgets', name: 'Gadgets', code: 'G' });
  await item(cat, 'usb-hub', { url: 'https://amzn.to/3xYz', isAffiliate: true, status: 'published' });
  await item(cat, 'rds', { url: 'https://aws.amazon.com/rds/', status: 'published' });
  const isAmazon = async (slug: string) => (await visitor().get(`/api/items/${slug}`).expect(200)).body.isAmazon;
  expect(await isAmazon('usb-hub')).toBe(true);
  expect(await isAmazon('rds')).toBe(false);
});

it('S7: refuses a price on an Amazon link, on create and on update', async () => {
  const cat = await category({ slug: 'gadgets', name: 'Gadgets', code: 'G' });
  const amazon = { slug: 'usb-hub', name: 'USB hub', summary: 'One cable', categoryId: cat.id };
  const priced = { ...amazon, url: 'https://www.amazon.com/dp/B0EXAMPLE', priceLabel: '$35' };
  const refused = await agent.post('/api/admin/items').send(priced).expect(400);
  expect(refused.body.message).toEqual(['priceLabel: Leave the price empty for Amazon links']);

  const elsewhere = await item(cat, 'usb-hub', { url: 'https://example.com/hub', priceLabel: '$35' });
  await agent.put(`/api/admin/items/${elsewhere.id}`).send(priced).expect(400);
});

it('D3: an item needs only a name, summary, category and link (and the slug the form fills in)', async () => {
  const cat = await category({ slug: 'saas', name: 'SaaS', code: 'S' });
  const minimal = {
    slug: 'neon',
    name: 'Neon',
    summary: 'Hosted Postgres',
    categoryId: cat.id,
    url: 'https://neon.com',
  };
  const saved = (await agent.post('/api/admin/items').send(minimal).expect(201)).body;
  expect(saved).toMatchObject({
    ...minimal,
    relation: 'recommended',
    isAffiliate: false,
    priceLabel: null,
    snippet: null,
    why: null,
    imageId: null,
    tags: [],
    isFeatured: false,
    status: 'draft',
  });

  const empty = await agent.post('/api/admin/items').send({ slug: 'empty' }).expect(400);
  const fields = (empty.body.message as string[]).map((m) => m.split(':')[0]).sort();
  expect(fields).toEqual(['categoryId', 'name', 'summary', 'url']);
});

it('D8: a category that still has items cannot be deleted, and the message says how many to move', async () => {
  const cat = await category({ slug: 'gadgets', name: 'Gadgets', code: 'G' });
  for (const slug of ['usb-hub', 'desk-mat', 'lamp']) await item(cat, slug);
  const refused = await agent.delete(`/api/admin/categories/${cat.id}`).expect(409);
  expect(refused.body.message).toBe('Move the 3 items in this category first');
  await agent.get(`/api/admin/categories/${cat.id}`).expect(200);
});

it('S1: /store and /store/:category answer 404 until they have a published item, then carry their own head tags', async () => {
  const gadgets = await category({ slug: 'gadgets', name: 'Gadgets', code: 'G' });
  await category({ slug: 'saas', name: 'SaaS', code: 'S' });
  await visitor().get('/store').expect(404);
  await visitor().get('/store/gadgets').expect(404);

  await item(gadgets, 'usb-hub', { status: 'published' });
  const store = (await visitor().get('/store').expect(200)).text;
  expect(store).toContain('<title>Store | Manoj Madushanka</title>');
  expect(store).toContain(
    '<meta name="description" content="Gadgets, MCP servers, AI skills and SaaS tools I use and recommend, plus a few I built.">',
  );
  expect(store).toContain('<link rel="canonical" href="http://localhost:3000/store">');
  const one = (await visitor().get('/store/gadgets').expect(200)).text;
  expect(one).toContain('<title>Gadgets | Manoj Madushanka</title>');
  expect(one).toContain('<meta name="description" content="Gadgets I use">');
  await visitor().get('/store/saas').expect(404);
  await visitor().get('/store/no-such-category').expect(404);
});
