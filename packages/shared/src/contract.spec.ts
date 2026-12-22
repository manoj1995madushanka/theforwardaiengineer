// Tests for contract.ts. Task T02 moves this file to packages/shared/src/contract.spec.ts.
import { expect, it } from 'vitest';
import {
  isAmazonLink,
  itemInput,
  postInput,
  youtubeIdFromUrl,
  categoryInput,
  projectInput,
  videoInput,
  videoLookupInput,
} from './contract.js';
const id = '7f1b7c62-6c0e-4b0c-9a51-0d1d6b7f3a11';
const item = { slug: 'usb-c-hub', name: 'Hub', summary: 'One cable', categoryId: id, url: 'https://example.com/x' };
const issues = (r: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) =>
  r.error?.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
it('fills defaults from the four fields a new item needs', () => {
  const v = itemInput.parse(item);
  expect(v).toMatchObject({
    status: 'draft',
    relation: 'recommended',
    priceLabel: null,
    tags: [],
    sortOrder: 100,
    isFeatured: false,
  });
});
it('knows Amazon links', () => {
  for (const u of [
    'https://www.amazon.com/dp/X',
    'https://amazon.co.uk/x',
    'https://amzn.to/3x',
    'https://www.amazon.ae/x',
    'https://a.co/d/x',
    'https://www.amazon.com.au/x',
  ])
    expect(isAmazonLink(u), u).toBe(true);
  for (const u of [
    'https://notamazon.com/x',
    'https://aws.amazon.com/rds',
    'https://amazon.example.com',
    'https://aws.amazon.dev.example.com',
    'nope',
  ])
    expect(isAmazonLink(u), u).toBe(false);
});
it('blocks a price on Amazon links only', () => {
  expect(issues(itemInput.safeParse({ ...item, url: 'https://amzn.to/3x', priceLabel: '$5' }))).toEqual([
    'priceLabel: Leave the price empty for Amazon links',
  ]);
  expect(itemInput.safeParse({ ...item, priceLabel: '$5' }).success).toBe(true);
});
it('rejects http, javascript and unknown fields', () => {
  for (const url of ['http://a.dev', 'javascript:alert(1)', 'x'])
    expect(itemInput.safeParse({ ...item, url }).success, url).toBe(false);
  expect(itemInput.safeParse({ ...item, admin: true }).success).toBe(false);
});
it('post: here or elsewhere, never both; drafts may be empty', () => {
  const p = { slug: 'a', title: 'T', summary: 'S' };
  expect(postInput.safeParse(p).success).toBe(true);
  expect(issues(postInput.safeParse({ ...p, status: 'published' }))).toEqual([
    'body: Add the text or a link before publishing',
  ]);
  expect(issues(postInput.safeParse({ ...p, body: 'x', externalUrl: 'https://medium.com/x' }))).toEqual([
    'externalUrl: Write the post here or link to it, not both',
  ]);
  expect(
    postInput.safeParse({ ...p, status: 'published', body: 'x', publishedAt: '2026-12-22T00:00:00+05:30' }).success,
  ).toBe(true);
});
it('reads YouTube ids', () => {
  const v = 'dQw4w9WgXcQ';
  for (const u of [
    `https://www.youtube.com/watch?v=${v}&t=3s`,
    `https://youtu.be/${v}?si=x`,
    `https://youtube.com/shorts/${v}`,
    `https://m.youtube.com/live/${v}`,
    `https://www.youtube-nocookie.com/embed/${v}`,
  ])
    expect(youtubeIdFromUrl(u), u).toBe(v);
  for (const u of [
    'https://youtube.com/@channel',
    'https://vimeo.com/1',
    'x',
    'https://youtube.com/watch?v=short',
    'https://youtube.com',
  ])
    expect(youtubeIdFromUrl(u), u).toBeNull();
  expect(videoLookupInput.safeParse({ url: 'x' }).success).toBe(false);
  expect(videoInput.safeParse({ youtubeId: v, title: 'T' }).success).toBe(true);
});
it('category and project', () => {
  expect(
    categoryInput.safeParse({ slug: 'ai-mcp', name: 'AI MCP', code: 'MCP', colour: 'purple', description: 'd' })
      .success,
  ).toBe(true);
  expect(
    categoryInput.safeParse({ slug: 'x', name: 'x', code: 'mcp', colour: 'purple', description: 'd' }).success,
  ).toBe(false);
  expect(projectInput.parse({ slug: 'x', title: 't', summary: 's', kind: 'work' }).stack).toEqual([]);
});
