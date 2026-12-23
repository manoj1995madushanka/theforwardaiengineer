import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { CategoryInput, CategoryView } from '@portfolio/shared';
import { Repository } from 'typeorm';
import { CrudService } from '../db/crud.service.js';
import { Category } from './category.entity.js';
import { Item } from './item.entity.js';
@Injectable()
export class CategoriesService extends CrudService<Category, CategoryInput> {
  constructor(
    @InjectRepository(Category) repo: Repository<Category>,
    @InjectRepository(Item) private readonly items: Repository<Item>,
  ) {
    super(repo);
  }

  /** Categories with at least one published item, in admin order. itemCount counts published items only. */
  published(): Promise<CategoryView[]> {
    return this.repo.query(`select c.slug, c.name, c.code, c.colour, c.description, count(*)::int as "itemCount"
      from categories c join items i on i.category_id = c.id and i.status = 'published'
      group by c.id order by c.sort_order, c.name`);
  }
  override async remove(id: string) {
    const used = await this.items.countBy({ categoryId: id });
    if (used)
      throw new ConflictException(`Move ${used === 1 ? 'the 1 item' : `the ${used} items`} in this category first`);
    await super.remove(id);
  }
}
