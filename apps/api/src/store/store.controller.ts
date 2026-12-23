import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, UseGuards } from '@nestjs/common';
import { categoryInput, type CategoryInput, itemInput, type ItemInput, slug } from '@portfolio/shared';
import { AdminGuard } from '../auth/admin.guard.js';
import { CategoriesService } from './categories.service.js';
import { ItemsService } from './items.service.js';

@Controller('api/categories')
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}
  @Get() list() {
    return this.categories.published();
  }
}

@Controller('api/items')
export class ItemsController {
  constructor(private readonly items: ItemsService) {}
  @Get() list() {
    return this.items.published();
  }
  @Get(':slug') one(@Param('slug', { schema: slug }) s: string) {
    return this.items.bySlug(s);
  }
}

@Controller('api/admin/items')
@UseGuards(AdminGuard)
export class AdminItemsController {
  constructor(private readonly items: ItemsService) {}
  @Get() list() {
    return this.items.list();
  }
  @Get(':id') get(@Param('id', ParseUUIDPipe) id: string) {
    return this.items.get(id);
  }
  @Post() create(@Body({ schema: itemInput }) input: ItemInput) {
    return this.items.create(input);
  }
  @Put(':id') update(@Param('id', ParseUUIDPipe) id: string, @Body({ schema: itemInput }) input: ItemInput) {
    return this.items.update(id, input);
  }
  @Delete(':id') @HttpCode(204) remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.items.remove(id);
  }
}

@Controller('api/admin/categories')
@UseGuards(AdminGuard)
export class AdminCategoriesController {
  constructor(private readonly categories: CategoriesService) {}
  @Get() list() {
    return this.categories.list();
  }
  @Get(':id') get(@Param('id', ParseUUIDPipe) id: string) {
    return this.categories.get(id);
  }
  @Post() create(@Body({ schema: categoryInput }) input: CategoryInput) {
    return this.categories.create(input);
  }
  @Put(':id') update(@Param('id', ParseUUIDPipe) id: string, @Body({ schema: categoryInput }) input: CategoryInput) {
    return this.categories.update(id, input);
  }
  @Delete(':id') @HttpCode(204) remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.categories.remove(id);
  }
}
