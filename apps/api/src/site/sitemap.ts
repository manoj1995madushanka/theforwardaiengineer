export interface SitemapPage {
  path: string;
  updatedAt?: Date | null; // only pages that show one entry have it
}

/** G2: specs/3-data-and-api.md, "Feeds and crawlers". Nothing to escape: paths are made of slugs, which are a-z, 0-9 and "-". */
export const renderSitemap = (pages: SitemapPage[], origin: string) => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages
  .map(({ path, updatedAt }) => {
    const lastmod = updatedAt ? `<lastmod>${updatedAt.toISOString()}</lastmod>` : '';
    return `  <url><loc>${origin}${path}</loc>${lastmod}</url>\n`;
  })
  .join('')}</urlset>
`;
