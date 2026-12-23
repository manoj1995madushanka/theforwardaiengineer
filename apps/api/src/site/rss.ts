import { profile } from '@portfolio/shared';

export interface FeedEntry {
  id: string;
  title: string;
  summary: string;
  url: string;
  publishedAt: Date;
}

export const BLOG_DESCRIPTION = 'Posts about building software and moving into AI.';

/** Escaped for XML. Control characters are dropped, because XML can't hold them even when escaped. */
const esc = (s: string) => s.replace(/[^\P{Cc}\t\n\r]/gu, '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** B4: RSS 2.0 (specs/3-data-and-api.md, "Feeds and crawlers"). Dates are in the format RSS asks for, in GMT. */
export const renderRss = (entries: FeedEntry[], origin: string) => `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${esc(profile.name)}</title>
    <link>${esc(origin)}/blog</link>
    <description>${esc(BLOG_DESCRIPTION)}</description>
    <language>en</language>
    <atom:link href="${esc(origin)}/rss.xml" rel="self" type="application/rss+xml"/>
${entries
  .map(
    (e) => `    <item>
      <title>${esc(e.title)}</title>
      <link>${esc(e.url)}</link>
      <description>${esc(e.summary)}</description>
      <pubDate>${e.publishedAt.toUTCString()}</pubDate>
      <guid isPermaLink="false">${e.id}</guid>
    </item>
`,
  )
  .join('')}  </channel>
</rss>
`;
