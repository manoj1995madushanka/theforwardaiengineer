import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { isAmazonLink, type ItemInput, type ItemView } from '@portfolio/shared';
import { Repository } from 'typeorm';
import { CrudService } from '../db/crud.service.js';
import { renderMarkdown } from '../markdown.js';
import { Item } from './item.entity.js';

const toView = (i: Item): ItemView => ({
  slug: i.slug,
  name: i.name,
  summary: i.summary,
  url: i.url,
  relation: i.relation,
  isAffiliate: i.isAffiliate,
  priceLabel: i.priceLabel,
  snippet: i.snippet,
  tags: i.tags,
  isFeatured: i.isFeatured,
  isAmazon: isAmazonLink(i.url),
  category: {
    slug: i.category.slug,
    name: i.category.name,
    code: i.category.code,
    colour: i.category.colour as ItemView['category']['colour'],
  },
  whyHtml: i.why && renderMarkdown(i.why),
  image: i.image && { url: `/media/${i.image.id}`, width: i.image.width, height: i.image.height, alt: i.image.alt },
});

@Injectable()
export class ItemsService extends CrudService<Item, ItemInput> {
  constructor(@InjectRepository(Item) repo: Repository<Item>) {
    super(repo);
  }

  async published() {
    const rows = await this.repo.find({
      where: { status: 'published' },
      relations: { category: true, image: true },
      order: { category: { sortOrder: 'ASC' }, sortOrder: 'ASC', name: 'ASC' },
    });
    return rows.map(toView);
  }
  async bySlug(slug: string) {
    const row = await this.repo.findOne({
      where: { slug, status: 'published' },
      relations: { category: true, image: true },
    });
    if (!row) throw new NotFoundException(`No published item "${slug}"`);
    return toView(row);
  }
}
