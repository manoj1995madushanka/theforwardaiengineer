/**
 * The contract between the API and the web app.
 * Task T02 moves this file to packages/shared/src/contract.ts; from then on that copy is the only one.
 *
 * - The API validates every request body with these schemas. The admin forms use the same ones.
 * - Create (POST) and update (PUT) take the same full body. There is no PATCH: `.partial()` on a schema
 *   with defaults would silently reset every field the caller left out.
 * - Empty optional fields are sent as null, never as ''.
 * - Public pages import only types from this file. Importing a schema or helper puts Zod into the public bundle;
 *   the admin pages load it on their own.
 */
import { z } from 'zod';

/* ---------- Building blocks ---------- */

export const slug = z
  .string()
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and hyphens');

const line = (max: number) => z.string().trim().min(1, 'Required').max(max);
const markdown = (max: number) => z.string().trim().min(1).max(max).nullable().default(null);
const link = z.url({ protocol: /^https$/, error: 'Use a full https:// link' }).max(2000);
const tags = z.array(z.string().trim().toLowerCase().min(1).max(24)).max(6).default([]);
const image = z.uuid().nullable().default(null);
const sortOrder = z.number().int().min(0).max(9999).default(100);
const publishedAt = z.iso
  .datetime({ offset: true, error: 'Enter the whole date and time, or clear it' })
  .nullable()
  .default(null);

export const status = z.enum(['draft', 'published']).default('draft');
export const colour = z.enum(['blue', 'red', 'green', 'purple', 'brown', 'ink']);

/** Amazon's rules forbid hand-typed prices next to their links. See specs/1-product.md, S7. */
export const isAmazonLink = (url: string) => {
  if (!URL.canParse(url)) return false;
  // Shop hosts only: aws.amazon.com is a normal link.
  return /^((www\.|m\.)?amazon\.[a-z]{2,3}(\.[a-z]{2})?|amzn\.(to|eu|asia)|a\.co)$/.test(new URL(url).hostname);
};

/** Accepts watch, youtu.be, shorts, live and embed links. Returns null when there is no video id. */
export const youtubeIdFromUrl = (value: string): string | null => {
  if (!URL.canParse(value)) return null;
  const url = new URL(value);
  const host = url.hostname.replace(/^(www|m|music)\./, '');
  const [, first, second] = url.pathname.split('/');
  let id: string | null | undefined;
  if (host === 'youtu.be') id = first;
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com')
    id = first === 'watch' ? url.searchParams.get('v') : ['shorts', 'live', 'embed'].includes(first) ? second : null;
  return id && /^[\w-]{11}$/.test(id) ? id : null;
};

/* ---------- Request bodies ---------- */

export const loginInput = z.strictObject({ password: z.string().min(1).max(200) });

export const categoryInput = z.strictObject({
  slug,
  name: line(40),
  code: z.string().regex(/^[A-Z0-9]{1,3}$/, 'Use 1 to 3 capital letters or numbers'),
  colour,
  description: line(160),
  sortOrder,
});

export const itemInput = z
  .strictObject({
    slug,
    name: line(80),
    summary: line(140),
    categoryId: z.uuid(),
    url: link,
    relation: z.enum(['recommended', 'built']).default('recommended'),
    isAffiliate: z.boolean().default(false),
    priceLabel: line(40).nullable().default(null),
    snippet: line(2000).nullable().default(null),
    why: markdown(10_000),
    imageId: image,
    tags,
    isFeatured: z.boolean().default(false),
    sortOrder,
    status,
  })
  .refine((v) => !(v.priceLabel && isAmazonLink(v.url)), {
    path: ['priceLabel'],
    message: 'Leave the price empty for Amazon links',
  });

export const projectInput = z.strictObject({
  slug,
  title: line(120),
  summary: line(280),
  kind: z.enum(['work', 'personal']),
  org: line(80).nullable().default(null),
  stack: z.array(line(30)).max(10).default([]),
  body: markdown(50_000),
  repoUrl: link.nullable().default(null),
  liveUrl: link.nullable().default(null),
  imageId: image,
  isFeatured: z.boolean().default(false),
  sortOrder,
  status,
});

/** A post is written here (body) or lives elsewhere (externalUrl). Never both. */
export const postInput = z
  .strictObject({
    slug,
    title: line(120),
    summary: line(240),
    body: markdown(100_000),
    externalUrl: link.nullable().default(null),
    imageId: image,
    tags,
    status,
    publishedAt,
  })
  .refine((v) => !(v.body && v.externalUrl), {
    path: ['externalUrl'],
    message: 'Write the post here or link to it, not both',
  })
  .refine((v) => v.status === 'draft' || v.body || v.externalUrl, {
    path: ['body'],
    message: 'Add the text or a link before publishing',
  });

export const videoInput = z.strictObject({
  youtubeId: z.string().regex(/^[\w-]{11}$/, 'Paste a link to a YouTube video'),
  title: line(120),
  note: line(280).nullable().default(null),
  tags,
  status,
  publishedAt,
});

export const videoLookupInput = z.strictObject({
  url: z.string().refine((v) => youtubeIdFromUrl(v) !== null, 'Paste a link to a YouTube video'),
});

export const markdownPreviewInput = z.strictObject({ markdown: z.string().max(100_000) });

/** The text field sent with an image upload (multipart/form-data, file field "file"). */
export const mediaInput = z.strictObject({ alt: line(200) });

export type LoginInput = z.output<typeof loginInput>;
export type CategoryInput = z.output<typeof categoryInput>;
export type ItemInput = z.output<typeof itemInput>;
export type ProjectInput = z.output<typeof projectInput>;
export type PostInput = z.output<typeof postInput>;
export type VideoInput = z.output<typeof videoInput>;
export type MediaInput = z.output<typeof mediaInput>;

/* ---------- Public responses. Dates are ISO strings. ---------- */

export type Colour = z.output<typeof colour>;
export type Section = 'work' | 'store' | 'blog' | 'videos';

/** Sections that have at least one published entry. The navigation shows only these, plus About. */
export interface SiteView {
  sections: Section[];
}

export interface ImageView {
  url: string; // "/media/<id>"
  width: number;
  height: number;
  alt: string;
}

export interface CategoryView {
  slug: string;
  name: string;
  code: string;
  colour: Colour;
  description: string;
  itemCount: number; // published items only
}

export interface ItemView {
  slug: string;
  name: string;
  summary: string;
  category: Pick<CategoryView, 'slug' | 'name' | 'code' | 'colour'>;
  url: string;
  relation: 'recommended' | 'built';
  isAffiliate: boolean;
  isAmazon: boolean; // isAmazonLink(url), worked out by the API so public pages need no Zod
  priceLabel: string | null;
  snippet: string | null;
  whyHtml: string | null;
  image: ImageView | null;
  tags: string[];
  isFeatured: boolean;
}

export interface ProjectSummary {
  slug: string;
  title: string;
  summary: string;
  kind: 'work' | 'personal';
  org: string | null;
  stack: string[];
  image: ImageView | null;
  isFeatured: boolean;
}

export interface ProjectView extends ProjectSummary {
  bodyHtml: string | null;
  repoUrl: string | null;
  liveUrl: string | null;
}

export interface PostSummary {
  slug: string;
  title: string;
  summary: string;
  externalUrl: string | null; // when set, the card links there and /blog/:slug is a 404
  image: ImageView | null;
  tags: string[];
  readingMinutes: number | null; // null for external posts
  publishedAt: string;
}

export interface PostView extends PostSummary {
  bodyHtml: string;
}

export interface VideoView {
  youtubeId: string;
  title: string;
  note: string | null;
  tags: string[];
  publishedAt: string;
}

/** What `POST /api/admin/videos/lookup` found on YouTube. */
export interface VideoLookup {
  youtubeId: string;
  title: string;
  thumbnailUrl: string;
}

/** What the admin lists and forms receive: the stored input plus server fields. */
export type Stored<T> = T & { id: string; createdAt: string; updatedAt: string };

/** Every error response. `message` is a list for validation errors, each "<field>: <reason>". */
export interface ApiError {
  statusCode: number;
  error?: string;
  message: string | string[];
}
