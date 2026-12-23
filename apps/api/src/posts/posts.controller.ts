import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, UseGuards } from '@nestjs/common';
import { postInput, type PostInput, slug } from '@portfolio/shared';
import { AdminGuard } from '../auth/admin.guard.js';
import { PostsService } from './posts.service.js';

@Controller('api/posts')
export class PostsController {
  constructor(private readonly posts: PostsService) {}
  @Get() list() {
    return this.posts.published();
  }
  @Get(':slug') one(@Param('slug', { schema: slug }) s: string) {
    return this.posts.bySlug(s);
  }
}

@Controller('api/admin/posts')
@UseGuards(AdminGuard)
export class AdminPostsController {
  constructor(private readonly posts: PostsService) {}
  @Get() list() {
    return this.posts.list();
  }
  @Get(':id') get(@Param('id', ParseUUIDPipe) id: string) {
    return this.posts.get(id);
  }
  @Post() create(@Body({ schema: postInput }) input: PostInput) {
    return this.posts.create(input);
  }
  @Put(':id') update(@Param('id', ParseUUIDPipe) id: string, @Body({ schema: postInput }) input: PostInput) {
    return this.posts.update(id, input);
  }
  @Delete(':id') @HttpCode(204) remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.posts.remove(id);
  }
}
