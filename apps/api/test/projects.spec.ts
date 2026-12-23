import request from 'supertest';
import { createApp } from './create-app.js';

let ctx: Awaited<ReturnType<typeof createApp>>, agent: ReturnType<typeof request.agent>;
const visitor = () => request(ctx.app.getHttpServer());

beforeAll(async () => {
  ctx = await createApp();
  agent = request.agent(ctx.app.getHttpServer());
  await agent.post('/api/auth/login').send({ password: 'pw' }).expect(204);
});
beforeEach(() => ctx.db.query('truncate projects'));
afterAll(() => ctx.app.close());

/** Created through the admin API, as Manoj would. */
async function project(slug: string, fields: Record<string, unknown> = {}) {
  const body = { slug, title: slug, summary: 'Useful', kind: 'work', ...fields };
  return (await agent.post('/api/admin/projects').send(body).expect(201)).body as { id: string; slug: string };
}
const slugs = async () =>
  (await visitor().get('/api/projects').expect(200)).body.map((p: { slug: string }) => p.slug) as string[];

it('W1: lists work before personal, each in admin order and then by title', async () => {
  const live = { status: 'published' };
  await project('side-first', { ...live, kind: 'personal', sortOrder: 1 });
  await project('work-last', { ...live, sortOrder: 30 });
  await project('work-b', { ...live, title: 'B', sortOrder: 20 });
  await project('work-a', { ...live, title: 'A', sortOrder: 20 });
  await project('side-second', { ...live, kind: 'personal', sortOrder: 2 });
  await project('work-first', { ...live, sortOrder: 10 });
  expect(await slugs()).toEqual(['work-first', 'work-a', 'work-b', 'work-last', 'side-first', 'side-second']);
});

it('W1: drafts stay private, and unpublishing hides a project again', async () => {
  const { id } = await project('draft-one', { title: 'Draft one' });
  const site = async () => (await visitor().get('/api/site').expect(200)).body;
  expect(await slugs()).toEqual([]);
  await visitor().get('/api/projects/draft-one').expect(404);
  expect(await site()).toEqual({ sections: [] });
  for (const path of ['/api/admin/projects', `/api/admin/projects/${id}`]) await visitor().get(path).expect(401);

  const input = { slug: 'draft-one', title: 'Draft one', summary: 'Useful', kind: 'work' };
  await agent
    .put(`/api/admin/projects/${id}`)
    .send({ ...input, status: 'published' })
    .expect(200);
  expect(await slugs()).toEqual(['draft-one']);
  await visitor().get('/api/projects/draft-one').expect(200);
  expect(await site()).toEqual({ sections: ['work'] });

  await agent
    .put(`/api/admin/projects/${id}`)
    .send({ ...input, status: 'draft' })
    .expect(200);
  expect(await slugs()).toEqual([]);
  await visitor().get('/api/projects/draft-one').expect(404);
});

it('W2: the list gives summaries, and one project adds its body as HTML and its links', async () => {
  await project('offer-app', {
    title: 'Offer app',
    kind: 'personal',
    stack: ['Expo', 'TypeScript'],
    body: '## The problem\n\nToo many offers.',
    repoUrl: 'https://github.com/example/offers',
    isFeatured: true,
    status: 'published',
  });
  const summary = {
    slug: 'offer-app',
    title: 'Offer app',
    summary: 'Useful',
    kind: 'personal',
    org: null,
    stack: ['Expo', 'TypeScript'],
    image: null,
    isFeatured: true,
  };
  expect((await visitor().get('/api/projects').expect(200)).body).toEqual([summary]);
  const { bodyHtml, ...rest } = (await visitor().get('/api/projects/offer-app').expect(200)).body;
  expect(rest).toEqual({ ...summary, repoUrl: 'https://github.com/example/offers', liveUrl: null });
  expect(bodyHtml).toContain('The problem</h2>');
  expect(bodyHtml).toContain('<p>Too many offers.</p>');
});

it('G1: the work pages answer 404 until a project is published, and never show a draft', async () => {
  await project('draft-one', { title: 'Draft one' });
  for (const page of ['/work', '/work/draft-one', '/work/nope']) {
    const res = await visitor().get(page).expect(404);
    expect(res.text).not.toContain('Draft one');
  }
  await project('live-one', { title: 'Live one', status: 'published' });
  await visitor().get('/work').expect(200);
  expect((await visitor().get('/work/live-one').expect(200)).text).toContain(
    '<title>Live one | Manoj Madushanka</title>',
  );
  await visitor().get('/work/draft-one').expect(404);
});

it('D2: the admin adds, edits and deletes a project, and refuses a slug already used', async () => {
  const { id } = await project('first');
  await project('second');
  const input = { slug: 'first', title: 'First, edited', summary: 'Useful', kind: 'work' };
  await agent.put(`/api/admin/projects/${id}`).send(input).expect(200);
  const list = (await agent.get('/api/admin/projects').expect(200)).body as { title: string }[];
  expect(list.map((p) => p.title)).toEqual(['First, edited', 'second']); // last edited first

  const taken = await agent
    .put(`/api/admin/projects/${id}`)
    .send({ ...input, slug: 'second' })
    .expect(409);
  expect(taken.body.message).toBe('slug: Already used');
  await agent.delete(`/api/admin/projects/${id}`).expect(204);
  await agent.get(`/api/admin/projects/${id}`).expect(404);
});
