import { connectMcpClient } from '@nestjs/mcp/testing';
import { Category } from '../src/store/category.entity.js';
import { Item } from '../src/store/item.entity.js';
import { createApp } from './create-app.js';
let ctx: Awaited<ReturnType<typeof createApp>>;
beforeAll(async () => {
  ctx = await createApp();
  const c = await ctx.db
    .getRepository(Category)
    .save({ slug: 'mcp-cat', name: 'AI MCP', code: 'MCP', colour: 'purple', description: 'd' });
  await ctx.db.getRepository(Item).save([
    {
      slug: 'pub',
      name: 'Public database tool',
      summary: 's',
      categoryId: c.id,
      url: 'https://a.dev',
      status: 'published',
    },
    {
      slug: 'secret',
      name: 'Draft database tool',
      summary: 's',
      categoryId: c.id,
      url: 'https://b.dev',
      status: 'draft',
    },
  ]);
});
afterAll(() => ctx.app.close());
it.each(['modern', 'legacy'] as const)('serves %s clients and never shows drafts', async (era) => {
  const client = await connectMcpClient(ctx.moduleRef, { era });
  expect(client.getProtocolEra()).toBe(era);
  expect((await client.listTools()).tools.map((t) => t.name)).toEqual(['search_store']);
  const text = JSON.stringify(await client.callTool({ name: 'search_store', arguments: { query: 'database' } }));
  expect(text).toContain('Public database tool');
  expect(text).not.toContain('Draft database tool');
  await client.close();
});
