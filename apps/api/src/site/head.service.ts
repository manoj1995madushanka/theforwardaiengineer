import { Injectable, NotFoundException } from '@nestjs/common';
import { profile } from '@portfolio/shared';
import { env } from '../env.js';
import { PostsService } from '../posts/posts.service.js';
import { ProjectsService } from '../projects/projects.service.js';
import { CategoriesService } from '../store/categories.service.js';
import { ItemsService } from '../store/items.service.js';
import { VideosService } from '../videos/videos.service.js';
import type { PageMeta } from './head.js';
import { BLOG_DESCRIPTION } from './rss.js';

/** "<page> | Manoj Madushanka". Home uses the name and role instead. */
const title = (page: string) => `${page} | ${profile.name}`;

const manoj = { '@type': 'Person', name: profile.name, url: `${env.SITE_URL}/` };

const notFound = (path: string): PageMeta => ({
  status: 404,
  path,
  title: title('Page not found'),
  description: 'This page does not exist.',
  noindex: true,
});

/** Any other error stays an error: a 404 would tell search engines to drop the page. */
const nullIfMissing = (error: unknown) => {
  if (error instanceof NotFoundException) return null;
  throw error;
};

/** Head tags for each route. The full table is in specs/3-data-and-api.md, "Head tags". */
@Injectable()
export class HeadService {
  constructor(
    private readonly projects: ProjectsService,
    private readonly items: ItemsService,
    private readonly categories: CategoriesService,
    private readonly posts: PostsService,
    private readonly videos: VideosService,
  ) {}

  async forPath(path: string): Promise<PageMeta> {
    if (path === '/')
      return {
        status: 200,
        path,
        title: `${profile.name} | ${profile.role}`,
        description: profile.headline,
        jsonLd: {
          '@context': 'https://schema.org',
          ...manoj,
          jobTitle: profile.role,
          sameAs: [profile.links.linkedin, profile.links.github, profile.links.youtube],
          address: { '@type': 'PostalAddress', addressLocality: 'Colombo', addressCountry: 'LK' },
        },
      };
    if (path === '/about') return { status: 200, path, title: title('About'), description: profile.summary };
    if (path === '/admin' || path.startsWith('/admin/'))
      return { status: 200, path, title: title('Admin'), description: 'Sign in', noindex: true };

    if (path === '/work') {
      if (!(await this.projects.published()).length) return notFound(path);
      const description = 'Features I led at work, and things I built on my own.';
      return { status: 200, path, title: title('Work'), description };
    }
    const project = /^\/work\/([^/]+)$/.exec(path);
    if (project) {
      const found = await this.projects.bySlug(project[1]).catch(nullIfMissing);
      if (!found) return notFound(path);
      return { status: 200, path, title: title(found.title), description: found.summary };
    }

    if (path === '/store') {
      if (!(await this.categories.published()).length) return notFound(path);
      return {
        status: 200,
        path,
        title: title('Store'),
        description: 'Gadgets, MCP servers, AI skills and SaaS tools I use and recommend, plus a few I built.',
      };
    }
    const category = /^\/store\/([^/]+)$/.exec(path);
    if (category) {
      const found = (await this.categories.published()).find((c) => c.slug === category[1]);
      if (!found) return notFound(path);
      return { status: 200, path, title: title(found.name), description: found.description };
    }

    const item = /^\/store\/([^/]+)\/([^/]+)$/.exec(path);
    if (item) {
      const found = await this.items.bySlug(item[2]).catch(nullIfMissing);
      if (!found) return notFound(path);
      const canonical = `/store/${found.category.slug}/${found.slug}`;
      if (canonical !== path) return { ...notFound(path), redirect: canonical }; // the item moved to another category
      return { status: 200, path, title: title(found.name), description: found.summary };
    }

    if (path === '/blog') {
      if (!(await this.posts.published()).length) return notFound(path);
      return { status: 200, path, title: title('Blog'), description: BLOG_DESCRIPTION };
    }
    const post = /^\/blog\/([^/]+)$/.exec(path);
    if (post) {
      const found = await this.posts.publishedRow(post[1]).catch(nullIfMissing);
      if (!found) return notFound(path);
      return {
        status: 200,
        path,
        title: title(found.title),
        description: found.summary,
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'BlogPosting',
          headline: found.title,
          description: found.summary,
          datePublished: found.publishedAt,
          dateModified: found.updatedAt,
          author: manoj,
        },
      };
    }

    if (path === '/videos') {
      if (!(await this.videos.published()).length) return notFound(path);
      return { status: 200, path, title: title('Videos'), description: 'Videos about building software and AI tools.' };
    }
    return notFound(path);
  }
}
