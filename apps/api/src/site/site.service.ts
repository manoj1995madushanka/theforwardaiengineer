import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type { Section } from '@portfolio/shared';
import { DataSource } from 'typeorm';
import type { SitemapPage } from './sitemap.js';

@Injectable()
export class SiteService {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  /** The sections with something published. The navigation shows only these (requirement G1). */
  async sections(): Promise<Section[]> {
    const [row] = await this.db.query(`select
      exists(select 1 from projects where status = 'published') as work,
      exists(select 1 from items where status = 'published') as store,
      exists(select 1 from posts where status = 'published') as blog,
      exists(select 1 from videos where status = 'published') as videos`);
    return (['work', 'store', 'blog', 'videos'] as const).filter((section) => row[section]);
  }

  /** Every page for the sitemap. A post written elsewhere has no page here. */
  async pages(): Promise<SitemapPage[]> {
    const [sections, entries] = await Promise.all([
      this.sections(),
      this.db.query<SitemapPage[]>(`
        select '/work/' || slug as path, updated_at as "updatedAt" from projects where status = 'published'
        union all
        select '/store/' || slug, null from categories c
          where exists(select 1 from items where category_id = c.id and status = 'published')
        union all
        select '/store/' || c.slug || '/' || i.slug, i.updated_at
          from items i join categories c on c.id = i.category_id where i.status = 'published'
        union all
        select '/blog/' || slug, updated_at from posts where status = 'published' and external_url is null
        order by path`),
    ]);
    return [{ path: '/' }, { path: '/about' }, ...sections.map((section) => ({ path: `/${section}` })), ...entries];
  }
}
