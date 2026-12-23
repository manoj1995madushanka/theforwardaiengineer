import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CategoriesService } from './categories.service.js';
import { Category } from './category.entity.js';
import { Item } from './item.entity.js';
import { ItemsService } from './items.service.js';
import {
  AdminCategoriesController,
  AdminItemsController,
  CategoriesController,
  ItemsController,
} from './store.controller.js';
@Module({
  imports: [TypeOrmModule.forFeature([Item, Category])],
  controllers: [CategoriesController, ItemsController, AdminItemsController, AdminCategoriesController],
  providers: [ItemsService, CategoriesService],
  exports: [ItemsService, CategoriesService],
})
export class StoreModule {}
