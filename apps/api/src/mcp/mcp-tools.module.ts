import { Module } from '@nestjs/common';
import { PostsModule } from '../posts/posts.module.js';
import { ProjectsModule } from '../projects/projects.module.js';
import { StoreModule } from '../store/store.module.js';
import { PortfolioTools } from './portfolio.tools.js';

/** Holds the tools that McpModule serves at /mcp. Import the modules whose services the tools read. */
@Module({ imports: [ProjectsModule, StoreModule, PostsModule], providers: [PortfolioTools] })
export class McpToolsModule {}
