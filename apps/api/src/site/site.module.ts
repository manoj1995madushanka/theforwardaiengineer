import { Module } from '@nestjs/common';
import { PostsModule } from '../posts/posts.module.js';
import { ProjectsModule } from '../projects/projects.module.js';
import { StoreModule } from '../store/store.module.js';
import { HeadService } from './head.service.js';
import { SiteController } from './site.controller.js';
import { SiteService } from './site.service.js';

@Module({
  imports: [ProjectsModule, StoreModule, PostsModule],
  controllers: [SiteController],
  providers: [SiteService, HeadService],
})
export class SiteModule {}
