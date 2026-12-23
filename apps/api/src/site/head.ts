const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export interface PageMeta {
  status: number;
  title: string;
  description: string;
  path: string;
  image?: string;
  jsonLd?: unknown;
  noindex?: boolean;
  redirect?: string; // send a 301 to this path instead of the page
}
export function renderHead(m: PageMeta, origin: string, sections: string[]) {
  const url = origin + m.path;
  return [
    `<title>${esc(m.title)}</title>`,
    `<meta name="sections" content="${sections.join(' ')}">`,
    `<meta name="description" content="${esc(m.description)}">`,
    `<link rel="canonical" href="${esc(url)}">`,
    m.noindex ? '<meta name="robots" content="noindex">' : '',
    `<meta property="og:title" content="${esc(m.title)}">`,
    `<meta property="og:description" content="${esc(m.description)}">`,
    `<meta property="og:url" content="${esc(url)}">`,
    `<meta property="og:image" content="${esc(origin + (m.image ?? '/og.png'))}">`,
    '<meta name="twitter:card" content="summary_large_image">',
    m.jsonLd ? `<script type="application/ld+json">${JSON.stringify(m.jsonLd).replace(/</g, '\\u003c')}</script>` : '',
  ]
    .filter(Boolean)
    .join('\n    ');
}
