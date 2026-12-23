import { Injectable } from '@nestjs/common';
import { Tool } from '@nestjs/mcp';
import { z } from 'zod';
import { ItemsService } from '../store/items.service.js';
@Injectable()
export class PortfolioTools {
  constructor(private readonly store: ItemsService) {}
  @Tool({
    name: 'search_store',
    description: 'Find gadgets, MCP servers, AI skills and SaaS tools recommended on this site',
    inputSchema: z.object({ query: z.string().max(80).optional().describe('Words to match, such as "database"') }),
    annotations: { readOnlyHint: true },
  })
  async search({ query }: { query?: string }) {
    const q = query?.toLowerCase();
    return (await this.store.published())
      .filter((i) => !q || `${i.name} ${i.summary}`.toLowerCase().includes(q))
      .map(({ name, summary, url, category }) => ({ name, summary, url, category: category.name }));
  }
}
