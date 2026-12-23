import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Post } from './post.entity.js';
import { AdminPostsController, PostsController } from './posts.controller.js';
import { PostsService } from './posts.service.js';
@Module({
  imports: [TypeOrmModule.forFeature([Post])],
  controllers: [PostsController, AdminPostsController],
  providers: [PostsService],
  exports: [PostsService],
})
export class PostsModule {}
