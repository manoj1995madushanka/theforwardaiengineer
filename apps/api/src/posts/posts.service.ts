import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { PostInput, PostSummary, PostView } from '@portfolio/shared';
import { Repository } from 'typeorm';
import { CrudService } from '../db/crud.service.js';
import { withPublishDate } from '../db/publish-date.js';
import { readingMinutes, renderMarkdown } from '../markdown.js';
import type { FeedEntry } from '../site/rss.js';
import { Post } from './post.entity.js';

const NEWEST_FIRST = { publishedAt: 'DESC', createdAt: 'DESC' } as const;

const toSummary = (p: Post): PostSummary => ({
  slug: p.slug,
  title: p.title,
  summary: p.summary,
  externalUrl: p.externalUrl,
  image: p.image && { url: `/media/${p.image.id}`, width: p.image.width, height: p.image.height, alt: p.image.alt },
  tags: p.tags,
  readingMinutes: p.body && !p.externalUrl ? readingMinutes(p.body) : null,
  publishedAt: p.publishedAt!.toISOString(), // publishing always sets it
});

const toView = (p: Post): PostView => ({ ...toSummary(p), bodyHtml: renderMarkdown(p.body ?? '') });

@Injectable()
export class PostsService extends CrudService<Post, PostInput> {
  constructor(@InjectRepository(Post) repo: Repository<Post>) {
    super(repo);
  }

  override create(input: PostInput) {
    return super.create(withPublishDate(input));
  }
  override update(id: string, input: PostInput) {
    return super.update(id, withPublishDate(input));
  }

  async published() {
    const rows = await this.repo.find({
      where: { status: 'published' },
      relations: { image: true },
      order: NEWEST_FIRST,
    });
    return rows.map(toSummary);
  }
  /** B4: the newest posts, for the feed. A post written elsewhere links there. */
  async feed(origin: string): Promise<FeedEntry[]> {
    const rows = await this.repo.find({ where: { status: 'published' }, order: NEWEST_FIRST, take: 20 });
    return rows.map(({ id, slug, title, summary, externalUrl, publishedAt }) => ({
      id,
      title,
      summary,
      url: externalUrl ?? `${origin}/blog/${slug}`,
      publishedAt: publishedAt!,
    }));
  }
  async bySlug(slug: string) {
    return toView(await this.publishedRow(slug));
  }
  /** For the head tags, which also need the date of the last edit. B2: a post written elsewhere has no page here. */
  async publishedRow(slug: string) {
    const row = await this.publishedAnywhere(slug);
    if (row.externalUrl) throw new NotFoundException(`No published post "${slug}"`);
    return row;
  }
  /** For the MCP tools: a post written here or elsewhere, with its Markdown. */
  async publishedAnywhere(slug: string) {
    const row = await this.repo.findOne({ where: { slug, status: 'published' }, relations: { image: true } });
    if (!row) throw new NotFoundException(`No published post "${slug}"`);
    return row;
  }
}
