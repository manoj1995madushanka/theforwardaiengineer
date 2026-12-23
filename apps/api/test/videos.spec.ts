import type { Stored, VideoInput, VideoView } from '@portfolio/shared';
import request from 'supertest';
import { createApp } from './create-app.js';

let ctx: Awaited<ReturnType<typeof createApp>>, agent: ReturnType<typeof request.agent>;
const visitor = () => request(ctx.app.getHttpServer());

/** Stands in for YouTube. A test that forgets to say what it answers fails, rather than calling the real one. */
const youtube = vi.fn<typeof fetch>();

beforeAll(async () => {
  ctx = await createApp();
  agent = request.agent(ctx.app.getHttpServer());
  await agent.post('/api/auth/login').send({ password: 'pw' }).expect(204);
});
beforeEach(async () => {
  youtube.mockReset().mockRejectedValue(new Error('This test did not say what YouTube answers'));
  vi.stubGlobal('fetch', youtube);
  await ctx.db.query('truncate videos');
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
afterAll(() => ctx.app.close());

const ID = 'aB3_-xYz012';
const lookup = (url: unknown) => agent.post('/api/admin/videos/lookup').send({ url });

describe('D6: video lookup', () => {
  it('D6: a found video returns its id, title and thumbnail', async () => {
    youtube.mockResolvedValue(Response.json({ title: ' Agents & "tools" ', html: '<iframe></iframe>' }));
    const res = await lookup(`https://youtu.be/${ID}?si=tracking`).expect(200);
    expect(res.body).toEqual({
      youtubeId: ID,
      title: 'Agents & "tools"',
      thumbnailUrl: `https://i.ytimg.com/vi/${ID}/hqdefault.jpg`,
    });
  });

  it("D6: calls only YouTube's oEmbed address, whatever link was pasted", async () => {
    youtube.mockImplementation(async () => Response.json({ title: 'Found' }));
    for (const url of [
      `https://www.youtube.com/watch?v=${ID}&t=30`,
      `https://m.youtube.com/shorts/${ID}`,
      `http://youtu.be:8080/${ID}`,
    ])
      await lookup(url).expect(200);
    const called = youtube.mock.calls.map(([url]) => new URL(String(url)));
    expect(called).toHaveLength(3);
    for (const url of called) {
      expect(url.origin + url.pathname).toBe('https://www.youtube.com/oembed');
      expect(Object.fromEntries(url.searchParams)).toEqual({
        url: `https://www.youtube.com/watch?v=${ID}`,
        format: 'json',
      });
    }
  });

  // What YouTube answers for a malformed id, a video that can't be embedded, a private one and an unknown one.
  it.each([400, 401, 403, 404])('D6: a video YouTube refuses with %i returns 422', async (status) => {
    youtube.mockResolvedValue(new Response('Not Found', { status }));
    const res = await lookup(`https://youtu.be/${ID}`).expect(422);
    expect(res.body.message).toBe("url: YouTube didn't find this video, or it can't be embedded");
  });

  const unavailable = "url: YouTube didn't answer. Try again, or type the title yourself.";

  it('D6: no answer within 5 seconds returns 502', async () => {
    // The real limit is checked, then shortened, so the test doesn't wait for it.
    const timeout = AbortSignal.timeout.bind(AbortSignal);
    const limit = vi.spyOn(AbortSignal, 'timeout').mockImplementation(() => timeout(20));
    youtube.mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) =>
          init!.signal!.addEventListener('abort', () => reject(init!.signal!.reason as Error)),
        ),
    );
    const res = await lookup(`https://youtu.be/${ID}`).expect(502);
    expect(limit).toHaveBeenCalledExactlyOnceWith(5000);
    expect(res.body.message).toBe(unavailable);
  });

  it.each([
    ['cannot be reached', () => Promise.reject(new TypeError('fetch failed'))],
    ['has an error of its own', async () => new Response('Oops', { status: 500 })],
    ['asks us to slow down', async () => new Response('Slow down', { status: 429 })],
    ["answers something that isn't JSON", async () => new Response('<html>Before you continue</html>')],
    ['answers without a title', async () => Response.json({ type: 'video' })],
    ['answers with null', async () => Response.json(null)],
  ])('D6: returns 502 when YouTube %s', async (_what, answer) => {
    youtube.mockImplementation(answer);
    const res = await lookup(`https://youtu.be/${ID}`).expect(502);
    expect(res.body.message).toBe(unavailable);
  });

  it('D6: a link that is not a YouTube video is refused without calling anyone, and visitors cannot look up', async () => {
    for (const url of ['https://example.com/watch?v=' + ID, 'https://www.youtube.com/@channel', ID, '']) {
      const res = await lookup(url).expect(400);
      expect(res.body.message).toEqual(['url: Paste a link to a YouTube video']);
    }
    await visitor()
      .post('/api/admin/videos/lookup')
      .send({ url: `https://youtu.be/${ID}` })
      .expect(401);
    expect(youtube).not.toHaveBeenCalled();
  });
});

const id = (n: number) => `video-${n}`.padEnd(11, '_');
/** Created through the admin API, as Manoj would. */
const video = async (n: number, fields: Record<string, unknown> = {}) =>
  (
    await agent
      .post('/api/admin/videos')
      .send({ youtubeId: id(n), title: `Video ${n}`, ...fields })
      .expect(201)
  ).body as Stored<VideoInput>;
const toInput = ({ id: _id, createdAt: _c, updatedAt: _u, ...input }: Stored<VideoInput>) => input;
const update = async (stored: Stored<VideoInput>, fields: Partial<VideoInput>) =>
  (
    await agent
      .put(`/api/admin/videos/${stored.id}`)
      .send({ ...toInput(stored), ...fields })
      .expect(200)
  ).body as Stored<VideoInput>;
const listed = async () => (await visitor().get('/api/videos').expect(200)).body as VideoView[];

it('V1: lists published videos newest first, and drafts stay private', async () => {
  await video(1, { status: 'published', publishedAt: '2026-02-01T00:00:00Z' });
  await video(2, { status: 'published', publishedAt: '2026-01-01T00:00:00Z' });
  await video(3, {
    status: 'published',
    note: 'Why I like it',
    tags: ['MCP', 'Agents'],
    publishedAt: '2026-03-01T00:00:00Z',
  });
  await video(4);
  const videos = await listed();
  expect(videos.map((v) => v.title)).toEqual(['Video 3', 'Video 1', 'Video 2']);
  expect(videos[0]).toEqual({
    youtubeId: id(3),
    title: 'Video 3',
    note: 'Why I like it',
    tags: ['mcp', 'agents'],
    publishedAt: '2026-03-01T00:00:00.000Z',
  });
  await visitor().get('/api/admin/videos').expect(401);
});

it('G1: only a published video turns on the Videos section', async () => {
  const sections = async () => (await visitor().get('/api/site').expect(200)).body.sections;
  const draft = await video(1);
  expect(await sections()).toEqual([]);
  await update(draft, { status: 'published' });
  expect(await sections()).toEqual(['videos']);
});

it('D2: publishing a video sets the date, and unpublishing keeps it', async () => {
  const before = Date.now();
  const draft = await video(1);
  expect(draft.publishedAt).toBeNull();
  const live = await update(draft, { status: 'published' });
  expect(Date.parse(live.publishedAt!)).toBeGreaterThanOrEqual(before);
  expect((await update(live, { status: 'draft' })).publishedAt).toBe(live.publishedAt);
  expect((await video(2, { status: 'published' })).publishedAt).not.toBeNull();
});

it('D2: the admin adds, edits and deletes a video, and refuses one already added', async () => {
  const first = await video(1);
  await video(2);
  await update(first, { title: 'Video 1, edited' });
  const list = (await agent.get('/api/admin/videos').expect(200)).body as { title: string }[];
  expect(list.map((v) => v.title)).toEqual(['Video 1, edited', 'Video 2']); // last edited first
  const taken = await agent
    .post('/api/admin/videos')
    .send({ youtubeId: id(1), title: 'Again' })
    .expect(409);
  expect(taken.body.message).toBe('youtubeId: Already used');
  await agent.delete(`/api/admin/videos/${first.id}`).expect(204);
  await agent.get(`/api/admin/videos/${first.id}`).expect(404);
});

it('G2, G3: the videos page has its title and description, and answers 404 until a video is published', async () => {
  const draft = await video(1);
  await visitor().get('/videos').expect(404);
  await update(draft, { status: 'published' });
  const page = (await visitor().get('/videos').expect(200)).text;
  expect(page).toContain('<title>Videos | Manoj Madushanka</title>');
  expect(page).toContain('content="Videos about building software and AI tools."');
  await visitor().get('/videos/nope').expect(404);
});
