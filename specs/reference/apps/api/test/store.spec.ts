import request from 'supertest';
import { Category } from '../src/store/category.entity.js';
import { createApp } from './create-app.js';

let ctx: Awaited<ReturnType<typeof createApp>>;
beforeAll(async () => {
  ctx = await createApp();
});
afterAll(() => ctx.app.close());

it('G1: drafts stay private, and only published content turns a section on', async () => {
  const cat = await ctx.db
    .getRepository(Category)
    .save({ slug: 'saas', name: 'SaaS', code: 'S', colour: 'red', description: 'd' });
  const agent = request.agent(ctx.app.getHttpServer());
  await agent.post('/api/auth/login').send({ password: 'pw' }).expect(204);
  const base = { name: 'N', summary: 'T', categoryId: cat.id, url: 'https://x.dev' };
  await agent
    .post('/api/admin/items')
    .send({ ...base, slug: 'draft-one' })
    .expect(201);
  expect((await request(ctx.app.getHttpServer()).get('/').expect(200)).text).toContain(
    '<meta name="sections" content="">',
  );

  await agent
    .post('/api/admin/items')
    .send({ ...base, slug: 'live-one', status: 'published' })
    .expect(201);
  const res = await request(ctx.app.getHttpServer()).get('/api/items').expect(200);
  expect(res.body.map((i: { slug: string }) => i.slug)).toEqual(['live-one']);
  await request(ctx.app.getHttpServer()).get('/api/items/draft-one').expect(404);
  const html = (await request(ctx.app.getHttpServer()).get('/').expect(200)).text;
  expect(html).toContain('<meta name="sections" content="store">');
  expect(html).toContain('<title>Manoj Madushanka | Senior full-stack engineer</title>');
  await request(ctx.app.getHttpServer()).get('/no-such-page').expect(404);
});
