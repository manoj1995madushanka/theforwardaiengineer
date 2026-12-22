import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CategoriesService } from './categories.service.js';
import { Category } from './category.entity.js';
import { Item } from './item.entity.js';
import { ItemsService } from './items.service.js';
import { AdminCategoriesController, AdminItemsController, ItemsController } from './store.controller.js';
@Module({
  imports: [TypeOrmModule.forFeature([Item, Category])],
  controllers: [ItemsController, AdminItemsController, AdminCategoriesController],
  providers: [ItemsService, CategoriesService],
  exports: [ItemsService],
})
export class StoreModule {}
