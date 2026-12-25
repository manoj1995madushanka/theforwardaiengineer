import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { ProjectInput, ProjectSummary, ProjectView } from '@portfolio/shared';
import { Repository } from 'typeorm';
import { CrudService } from '../db/crud.service.js';
import { renderMarkdown } from '../markdown.js';
import { Project } from './project.entity.js';

const toSummary = (p: Project): ProjectSummary => ({
  slug: p.slug,
  title: p.title,
  summary: p.summary,
  kind: p.kind,
  org: p.org,
  stack: p.stack,
  image: p.image && { url: `/media/${p.image.id}`, width: p.image.width, height: p.image.height, alt: p.image.alt },
  isFeatured: p.isFeatured,
});

const toView = (p: Project): ProjectView => ({
  ...toSummary(p),
  bodyHtml: p.body && renderMarkdown(p.body),
  repoUrl: p.repoUrl,
  liveUrl: p.liveUrl,
});

@Injectable()
export class ProjectsService extends CrudService<Project, ProjectInput> {
  constructor(@InjectRepository(Project) repo: Repository<Project>) {
    super(repo);
  }

  async published() {
    const rows = await this.repo.find({
      where: { status: 'published' },
      relations: { image: true },
      order: { kind: 'DESC', sortOrder: 'ASC', title: 'ASC' }, // "work" sorts after "personal", so DESC puts it first
    });
    return rows.map(toSummary);
  }
  async bySlug(slug: string) {
    return toView(await this.publishedRow(slug));
  }
  /** For the MCP tools, which send the body as Markdown. */
  async publishedRow(slug: string) {
    const row = await this.repo.findOne({ where: { slug, status: 'published' }, relations: { image: true } });
    if (!row) throw new NotFoundException(`No published project "${slug}"`);
    return row;
  }
}
