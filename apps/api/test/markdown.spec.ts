import request from 'supertest';
import { createApp } from './create-app.js';

let ctx: Awaited<ReturnType<typeof createApp>>;
beforeAll(async () => {
  ctx = await createApp();
});
afterAll(() => ctx.app.close());

it('D7: the Markdown preview is rendered exactly as published, and only for the admin', async () => {
  const markdown = '**Runs** my monitor.\n\n```bash\nnpm i\n```\n\n<script>alert(1)</script>';
  await request(ctx.app.getHttpServer()).post('/api/admin/markdown').send({ markdown }).expect(401);

  const agent = request.agent(ctx.app.getHttpServer());
  await agent.post('/api/auth/login').send({ password: 'pw' }).expect(204);
  const preview = (await agent.post('/api/admin/markdown').send({ markdown }).expect(200)).body.html;

  const cat = (
    await agent
      .post('/api/admin/categories')
      .send({ slug: 'gadgets', name: 'Gadgets', code: 'G', colour: 'blue', description: 'd' })
      .expect(201)
  ).body;
  const item = { slug: 'hub', name: 'Hub', summary: 's', categoryId: cat.id, url: 'https://x.dev', why: markdown };
  await agent
    .post('/api/admin/items')
    .send({ ...item, status: 'published' })
    .expect(201);
  const published = (await agent.get('/api/items/hub').expect(200)).body.whyHtml;
  expect(preview).toBe(published);
  expect(preview).toContain('<strong>Runs</strong>');
  expect(preview).not.toContain('<script>');

  await agent.post('/api/admin/markdown').send({ text: 'x' }).expect(400);
});
