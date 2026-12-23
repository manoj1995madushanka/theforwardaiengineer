import { Body, Controller, HttpCode, Module, Post, UseGuards } from '@nestjs/common';
import { markdownPreviewInput } from '@portfolio/shared';
import { AdminGuard } from './auth/admin.guard.js';
import { renderMarkdown } from './markdown.js';

/** The preview in every admin Markdown field: the same renderer the public pages use, so it matches exactly. */
@Controller('api/admin/markdown')
@UseGuards(AdminGuard)
export class MarkdownController {
  @Post()
  @HttpCode(200)
  preview(@Body({ schema: markdownPreviewInput }) { markdown }: { markdown: string }) {
    return { html: renderMarkdown(markdown) };
  }
}

@Module({ controllers: [MarkdownController] })
export class MarkdownModule {}
