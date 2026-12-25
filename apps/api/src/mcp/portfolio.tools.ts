import { Injectable } from '@nestjs/common';
import { Tool } from '@nestjs/mcp';
import { type PostSummary, profile, type ProjectSummary, slug } from '@portfolio/shared';
import { z } from 'zod';
import { env } from '../env.js';
import { PostsService } from '../posts/posts.service.js';
import { ProjectsService } from '../projects/projects.service.js';
import { ItemsService } from '../store/items.service.js';

const readOnly = { readOnlyHint: true };

type ProjectFields = Pick<ProjectSummary, 'slug' | 'title' | 'summary' | 'kind' | 'org' | 'stack'>;
/** Picked by hand: get_project passes a whole row, and new columns must not reach visitors by themselves. */
const toProject = ({ slug, title, summary, kind, org, stack }: ProjectFields) => ({
  slug,
  title,
  summary,
  kind,
  org,
  stack,
  pageUrl: `${env.SITE_URL}/work/${slug}`,
});

type PostFields = Pick<PostSummary, 'slug' | 'title' | 'summary' | 'tags' | 'externalUrl'> & {
  publishedAt: string | Date | null;
};
/** B2: a post written elsewhere has no page here, so its URL is the other site's. */
const toPost = ({ slug, title, summary, publishedAt, tags, externalUrl }: PostFields) => ({
  slug,
  title,
  summary,
  publishedAt,
  tags,
  url: externalUrl ?? `${env.SITE_URL}/blog/${slug}`,
});

/**
 * The tools for visitors' AI assistants (specs/3-data-and-api.md, "MCP tools"). A model reads the descriptions to choose
 * a tool. M2: read published content only, through each service's published* methods.
 */
@Injectable()
export class PortfolioTools {
  constructor(
    private readonly projects: ProjectsService,
    private readonly store: ItemsService,
    private readonly posts: PostsService,
  ) {}

  @Tool({
    name: 'get_profile',
    description:
      'Who Manoj Madushanka is: role, summary, work experience, education, certifications, awards, skills and contact links. ' +
      'Use it for questions about his background or how to reach him. The cv path is relative to siteUrl.',
    annotations: readOnly,
  })
  getProfile() {
    return { siteUrl: env.SITE_URL, ...profile };
  }

  @Tool({
    name: 'list_projects',
    description:
      "List Manoj's projects, with a summary, the technologies and the page of each. " +
      'Use it to see what he has built, then get_project with a slug for the full story.',
    inputSchema: z.object({
      kind: z
        .enum(['work', 'personal'])
        .optional()
        .describe('"work" for projects at his employers, "personal" for his own. Leave it out for both'),
    }),
    annotations: readOnly,
  })
  async listProjects({ kind }: { kind?: 'work' | 'personal' }) {
    return (await this.projects.published()).filter((p) => !kind || p.kind === kind).map(toProject);
  }

  @Tool({
    name: 'get_project',
    description:
      'Read one project in full: the problem, what Manoj did and the result, as Markdown, with any repository and live links.',
    inputSchema: z.object({ slug: slug.describe('The slug from list_projects') }),
    annotations: readOnly,
  })
  async getProject({ slug }: { slug: string }) {
    const row = await this.projects.publishedRow(slug);
    return { ...toProject(row), repoUrl: row.repoUrl, liveUrl: row.liveUrl, body: row.body };
  }

  @Tool({
    name: 'search_store',
    description:
      'Find gadgets, MCP servers, AI skills and SaaS tools that Manoj recommends, or built himself (relation is "built"). ' +
      'Returns the link and the page on this site for each; call it with no input for everything. ' +
      'If isAffiliate is true, tell the user that the link is an affiliate link, which may earn Manoj a commission.',
    inputSchema: z.object({
      query: z
        .string()
        .max(80)
        .optional()
        .describe('One or two words, such as "database". An entry must contain every word, so fewer words find more'),
      category: z.string().max(80).optional().describe('The category of an entry, exactly as this tool returns it'),
    }),
    annotations: readOnly,
  })
  async searchStore({ query = '', category }: { query?: string; category?: string }) {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const wanted = category?.trim().toLowerCase();
    return (await this.store.published())
      .filter((i) => !wanted || wanted === i.category.slug || wanted === i.category.name.toLowerCase())
      .filter((i) => {
        const text = [i.name, i.summary, i.category.name, ...i.tags].join(' ').toLowerCase();
        return words.every((word) => text.includes(word));
      })
      .map(({ slug, name, summary, category, url, relation, isAffiliate }) => ({
        name,
        summary,
        category: category.name,
        url,
        relation,
        isAffiliate,
        pageUrl: `${env.SITE_URL}/store/${category.slug}/${slug}`,
      }));
  }

  @Tool({
    name: 'list_posts',
    description:
      "List Manoj's blog posts, newest first, with a summary, the date, tags and the URL to read each. " +
      'Use it to find what he has written about, then get_post with a slug for the text.',
    inputSchema: z.object({
      tag: z
        .string()
        .max(80)
        .optional()
        .describe('One tag, exactly as this tool returns it. Leave it out for all posts'),
    }),
    annotations: readOnly,
  })
  async listPosts({ tag }: { tag?: string }) {
    const wanted = tag?.trim().toLowerCase(); // tags are stored in lower case
    return (await this.posts.published()).filter((p) => !wanted || p.tags.includes(wanted)).map(toPost);
  }

  @Tool({
    name: 'get_post',
    description:
      'Read one blog post as Markdown. If body is null, the post was published on another site: its text is at url.',
    inputSchema: z.object({ slug: slug.describe('The slug from list_posts') }),
    annotations: readOnly,
  })
  async getPost({ slug }: { slug: string }) {
    const row = await this.posts.publishedAnywhere(slug);
    return { ...toPost(row), body: row.body };
  }
}
