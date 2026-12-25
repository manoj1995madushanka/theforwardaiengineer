import request from 'supertest';
import { createApp } from './create-app.js';
let ctx: Awaited<ReturnType<typeof createApp>>, agent: ReturnType<typeof request.agent>;
beforeAll(async () => {
  ctx = await createApp();
  agent = request.agent(ctx.app.getHttpServer());
  await agent.post('/api/auth/login').send({ password: 'pw' }).expect(204);
});
afterAll(() => ctx.app.close());

it('migrations match the entities', async () => {
  const pending = await ctx.db.driver.createSchemaBuilder().log();
  expect(pending.upQueries.map((q) => q.query)).toEqual([]);
});

it('creates, updates, protects and deletes', async () => {
  const cat = (
    await agent
      .post('/api/admin/categories')
      .send({ slug: 'saas', name: 'SaaS', code: 'S', colour: 'red', description: 'd' })
      .expect(201)
  ).body;
  const input = {
    slug: 'one',
    name: 'One',
    summary: 's',
    categoryId: cat.id,
    url: 'https://x.dev',
    why: '**Good**',
    status: 'published',
  };
  const item = (await agent.post('/api/admin/items').send(input).expect(201)).body;
  expect(item).toMatchObject({ slug: 'one', relation: 'recommended', tags: [], sortOrder: 100 });
  expect(item.createdAt).toBeTruthy();

  expect((await agent.post('/api/admin/items').send(input).expect(409)).body.message).toBe('slug: Already used');
  expect(
    (
      await agent
        .post('/api/admin/items')
        .send({ ...input, slug: 'two', categoryId: crypto.randomUUID() })
        .expect(409)
    ).body.message,
  ).toBe('categoryId: This no longer exists');

  const changed = (
    await agent
      .put(`/api/admin/items/${item.id}`)
      .send({ ...input, name: 'Renamed' })
      .expect(200)
  ).body;
  expect(changed).toMatchObject({ id: item.id, name: 'Renamed', createdAt: item.createdAt });
  await agent
    .put(`/api/admin/items/${crypto.randomUUID()}`)
    .send({ ...input, slug: 'three' })
    .expect(404);
  expect((await agent.put(`/api/admin/items/${item.id}`).send(item).expect(400)).body.message[0]).toMatch(
    /Unrecognized keys/,
  );

  const shown = (await request(ctx.app.getHttpServer()).get('/api/items/one').expect(200)).body;
  expect(shown).toMatchObject({
    name: 'Renamed',
    whyHtml: '<p><strong>Good</strong></p>\n',
    category: { slug: 'saas' },
    image: null,
  });
  expect(shown).not.toHaveProperty('id');

  expect((await agent.delete(`/api/admin/categories/${cat.id}`).expect(409)).body.message).toBe(
    'Move the 1 item in this category first',
  );
  const direct = await ctx.db.query('delete from categories').catch((e) => e.driverError.code);
  console.log('Postgres 18 code for deleting a category in use:', direct);
  await agent.delete(`/api/admin/items/${item.id}`).expect(204);
  await agent.delete(`/api/admin/categories/${cat.id}`).expect(204);
  await request(ctx.app.getHttpServer()).delete(`/api/admin/categories/${cat.id}`).expect(401);
});

it('uploads an image, serves it, and cleans up unused ones a day later', async () => {
  const { default: sharp } = await import('sharp');
  const png = await sharp({ create: { width: 3000, height: 2000, channels: 3, background: '#ffc20e' } })
    .png()
    .toBuffer();
  await agent.post('/api/admin/media').attach('file', png, 'a.png').expect(400); // description missing
  const img = (await agent.post('/api/admin/media').field('alt', 'Yellow').attach('file', png, 'a.png').expect(201))
    .body;
  expect(img).toMatchObject({ url: `/media/${img.id}`, width: 1600, height: 1067, alt: 'Yellow' });
  const res = await request(ctx.app.getHttpServer()).get(img.url).expect(200);
  expect(res.headers['content-type']).toBe('image/webp');
  await agent
    .post('/api/admin/media')
    .field('alt', 'x')
    .attach('file', Buffer.from('not an image'), 'a.png')
    .expect(422);
  await ctx.db.query(`update media set created_at = now() - interval '2 days'`);
  await agent.post('/api/admin/media').field('alt', 'Second').attach('file', png, 'b.png').expect(201);
  await request(ctx.app.getHttpServer()).get(img.url).expect(404);
});

it('G6: serves a copy at most 800 px wide of every image, turned the right way up', async () => {
  const { default: sharp } = await import('sharp');
  const visitor = request(ctx.app.getHttpServer());
  const upload = async (width: number, height: number, orientation = 1) => {
    const image = sharp({ create: { width, height, channels: 3, background: '#ffc20e' } });
    const file = await image.jpeg().withMetadata({ orientation }).toBuffer();
    const res = await agent.post('/api/admin/media').field('alt', 'Yellow').attach('file', file, 'a.jpg').expect(201);
    return res.body as { id: string; url: string };
  };
  const small = async (url: string) => {
    const res = await visitor.get(`${url}/small`).expect(200);
    expect(res.headers).toMatchObject({
      'content-type': 'image/webp',
      'cache-control': 'public, max-age=31536000, immutable',
    });
    const { width, height } = await sharp(res.body as Buffer).metadata();
    return [width, height];
  };
  const wide = await upload(3000, 1500);
  expect(await small(wide.url)).toEqual([800, 400]);
  expect(await small((await upload(3000, 1500, 6)).url)).toEqual([800, 1600]); // a phone held upright
  expect(await small((await upload(640, 480)).url)).toEqual([640, 480]); // never made larger
  await ctx.db.query('update media set small = null where id = $1', [wide.id]); // uploaded before there were copies
  expect(await small(wide.url)).toEqual([1600, 800]);
  await visitor.get(`/media/${crypto.randomUUID()}/small`).expect(404);
});

it('lists and edits categories', async () => {
  const cat = (
    await agent
      .post('/api/admin/categories')
      .send({ slug: 'gadgets', name: 'Gadgets', code: 'G', colour: 'blue', description: 'd' })
      .expect(201)
  ).body;
  await agent
    .put(`/api/admin/categories/${cat.id}`)
    .send({ slug: 'gadgets', name: 'Gear', code: 'G', colour: 'blue', description: 'd' })
    .expect(200);
  expect((await agent.get('/api/admin/categories').expect(200)).body.map((c: { name: string }) => c.name)).toContain(
    'Gear',
  );
});
