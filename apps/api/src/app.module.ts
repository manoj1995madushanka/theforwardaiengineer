import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { McpModule } from '@nestjs/mcp';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module.js';
import { dbOptions } from './db/data-source.js';
import { MarkdownModule } from './markdown.controller.js';
import { McpToolsModule } from './mcp/mcp-tools.module.js';
import { MediaModule } from './media/media.module.js';
import { PostsModule } from './posts/posts.module.js';
import { ProjectsModule } from './projects/projects.module.js';
import { SiteModule } from './site/site.module.js';
import { StoreModule } from './store/store.module.js';
import { VideosModule } from './videos/videos.module.js';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({ useFactory: dbOptions }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 300 }]), // per visitor IP, across the whole app
    AuthModule,
    MediaModule,
    StoreModule,
    ProjectsModule,
    PostsModule,
    VideosModule,
    MarkdownModule,
    McpModule.forRoot({ name: 'theforwardaiengineer', version: '1.0.0', include: [McpToolsModule] }),
    McpToolsModule, // T20 adds the other tools
    SiteModule, // keep last: its catch-all route must come after every other route
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
