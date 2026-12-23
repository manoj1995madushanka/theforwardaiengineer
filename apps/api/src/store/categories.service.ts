import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { CategoryInput } from '@portfolio/shared';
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
  override async remove(id: string) {
    const used = await this.items.countBy({ categoryId: id });
    if (used)
      throw new ConflictException(`Move ${used === 1 ? 'the 1 item' : `the ${used} items`} in this category first`);
    await super.remove(id);
  }
}
