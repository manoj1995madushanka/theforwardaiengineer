import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type { Section } from '@portfolio/shared';
import { DataSource } from 'typeorm';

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
}
