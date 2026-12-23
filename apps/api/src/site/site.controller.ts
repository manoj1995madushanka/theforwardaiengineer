import { Controller, Get, Header, NotFoundException, Req, Res } from '@nestjs/common';
import type { SiteView } from '@portfolio/shared';
import type { Request, Response } from 'express';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { env } from '../env.js';
import { PostsService } from '../posts/posts.service.js';
import { renderHead } from './head.js';
import { HeadService } from './head.service.js';
import { renderRss } from './rss.js';
import { SiteService } from './site.service.js';
import { renderSitemap } from './sitemap.js';

export const WEB_DIST = join(import.meta.dirname, '../../../web/dist');

/** Used outside production until the web app has been built, so API tests don't depend on it. */
const BARE_PAGE =
  '<!doctype html><html lang="en"><head><!--app-head--></head><body><div id="root"></div></body></html>';

@Controller()
export class SiteController {
  private html?: string;

  constructor(
    private readonly site: SiteService,
    private readonly heads: HeadService,
    private readonly posts: PostsService,
  ) {}

  @Get('api/health')
  health() {
    return { ok: true };
  }

  @Get('api/site')
  async view(): Promise<SiteView> {
    return { sections: await this.site.sections() };
  }

  /** B4. Like the pages, always checked with the server, so a new post shows at once. */
  @Get('rss.xml')
  @Header('Content-Type', 'application/rss+xml; charset=utf-8')
  @Header('Cache-Control', 'no-cache')
  async rss() {
    return renderRss(await this.posts.feed(env.SITE_URL), env.SITE_URL);
  }

  @Get('sitemap.xml')
  @Header('Content-Type', 'application/xml; charset=utf-8')
  @Header('Cache-Control', 'no-cache')
  async sitemap() {
    return renderSitemap(await this.site.pages(), env.SITE_URL);
  }

  /** It doesn't mention /admin: a page blocked here can't show crawlers its noindex. */
  @Get('robots.txt')
  @Header('Content-Type', 'text/plain; charset=utf-8')
  robots() {
    return `User-agent: *\nAllow: /\n\nSitemap: ${env.SITE_URL}/sitemap.xml\n`;
  }

  // Routes with a fixed path go above this one.
  /** Every other GET: the React app, with this page's head tags already written in. */
  @Get('{*path}')
  async page(@Req() req: Request, @Res() res: Response) {
    if (/^\/(api|media|mcp|assets)(\/|$)/.test(req.path)) throw new NotFoundException(`Cannot GET ${req.path}`);
    const [meta, sections] = await Promise.all([this.heads.forPath(req.path), this.site.sections()]);
    if (meta.redirect) return res.redirect(301, meta.redirect);
    const head = renderHead(meta, env.SITE_URL, sections);
    res
      .status(meta.status)
      .set('Cache-Control', 'no-cache')
      .type('html')
      .send(this.template().replace('<!--app-head-->', () => head)); // a function, so "$" in titles stays as typed
  }

  /** Read on first use: in development the web app may not be built yet. */
  private template() {
    const file = join(WEB_DIST, 'index.html');
    return (this.html ??= env.NODE_ENV !== 'production' && !existsSync(file) ? BARE_PAGE : readFileSync(file, 'utf8'));
  }
}
