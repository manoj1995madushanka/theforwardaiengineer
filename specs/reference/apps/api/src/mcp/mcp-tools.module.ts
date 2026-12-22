import { Module } from '@nestjs/common';
import { StoreModule } from '../store/store.module.js';
import { PortfolioTools } from './portfolio.tools.js';

/** Holds the tools that McpModule serves at /mcp. Import the modules whose services the tools read. */
@Module({ imports: [StoreModule], providers: [PortfolioTools] })
export class McpToolsModule {}
