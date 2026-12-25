# 3. Data and API

How content is stored and served. Field rules (required fields, lengths, formats, defaults) are in [contract.ts](../packages/shared/src/contract.ts) and nowhere else.

## Tables

Every table has `id uuid` (default `gen_random_uuid()`), `created_at` and `updated_at` (`timestamptz`), except `media`, which has no `updated_at` because an image never changes after upload. Column names are snake_case versions of the contract's field names. Text columns are `text`, because the contract enforces lengths. Entity files are in [reference/apps/api/src](reference/apps/api/src).

| Table | Columns | Keys and indexes |
| --- | --- | --- |
| `categories` | slug, name, code, colour, description, sort_order | slug unique |
| `items` | slug, name, summary, category_id, url, relation, is_affiliate, price_label, snippet, why, image_id, tags `text[]`, is_featured, sort_order, status | slug unique; category_id → categories, `RESTRICT`, indexed; image_id → media, `RESTRICT` |
| `projects` | slug, title, summary, kind, org, stack `text[]`, body, repo_url, live_url, image_id, is_featured, sort_order, status | slug unique; image_id → media, `RESTRICT` |
| `posts` | slug, title, summary, body, external_url, image_id, tags `text[]`, status, published_at | slug unique; published_at indexed; image_id → media, `RESTRICT` |
| `videos` | youtube_id, title, note, tags `text[]`, status, published_at | youtube_id unique |
| `media` | bytes `bytea`, small `bytea` or null, width, height, alt | |

### Rules the database and services keep

- **Status.** Every public query filters on `status = 'published'`. Drafts are visible only through `/api/admin/*`.
- **Publish date.** Posts and videos saved as published with `publishedAt: null` get the current time. Unpublishing keeps the date. The date only sorts and labels an entry: one in the future doesn't hold it back. Projects and items have no date.
- **Order.**
  - Items: category `sort_order`, then item `sort_order`, then name.
  - Projects: work before personal, then `sort_order`, then title.
  - Posts and videos: newest `published_at` first.
  - Admin lists: last edited first.
- **Slugs** are unique within their table. A changed slug breaks old links: the admin form says so beside the field.
- **Images** are used as a cover (`image_id`) or inside Markdown as `/media/<id>`. `RESTRICT` stops a used cover from being deleted. Nothing deletes images except the clean-up that runs on each upload: it removes images that nothing has used for a day ([media.controller.ts](reference/apps/api/src/media/media.controller.ts)).
- **`media.bytes`** and **`media.small`** are never loaded with the other columns (`select: false`). Only the two `/media` routes read them. `small` is a copy 800 px wide, or null when the image isn't wider than that.

## Endpoints

Request bodies are the contract's `*Input` schemas. Responses are the contract's `*View` types. Paths are exact: there is no global prefix.

### Public

| Method and path | Returns | Notes |
| --- | --- | --- |
| `GET /api/health` | `{ ok: true }` | Doesn't touch the database |
| `GET /api/site` | `SiteView` | Sections with something published |
| `GET /api/categories` | `CategoryView[]` | Only categories with published items |
| `GET /api/items` | `ItemView[]` | All published items, in store order. The web app filters by category |
| `GET /api/items/:slug` | `ItemView` | 404 if missing or a draft |
| `GET /api/projects` | `ProjectSummary[]` | |
| `GET /api/projects/:slug` | `ProjectView` | |
| `GET /api/posts` | `PostSummary[]` | |
| `GET /api/posts/:slug` | `PostView` | 404 for drafts and for posts that link elsewhere |
| `GET /api/videos` | `VideoView[]` | |
| `GET /media/:id` | `image/webp` | Cached for a year |
| `GET /media/:id/small` | `image/webp` | At most 800 px wide, for phones and store cards. The full image when there is no smaller copy. Cached for a year |
| `GET /rss.xml`, `/sitemap.xml`, `/robots.txt` | XML or text | See below |
| `POST /mcp` | MCP | Served by `McpModule`. See "MCP tools" |

### Sign-in

| Method and path | Body | Returns |
| --- | --- | --- |
| `POST /api/auth/login` | `loginInput` | 204 and the cookie; 401 for a wrong password; 429 after 5 attempts in a minute |
| `POST /api/auth/logout` | | 204, cookie cleared |
| `GET /api/auth/me` | | 204 when signed in, 401 when not |

### Admin

All need the session cookie, or they return 401. `<kind>` is `categories`, `items`, `projects`, `posts` or `videos`. `Stored<Input>` means the input plus `id`, `createdAt` and `updatedAt`.

| Method and path | Body | Returns |
| --- | --- | --- |
| `GET /api/admin/<kind>` | | `Stored<Input>[]`, drafts included |
| `GET /api/admin/<kind>/:id` | | `Stored<Input>`, or 404 |
| `POST /api/admin/<kind>` | that kind's input | 201 and `Stored<Input>` |
| `PUT /api/admin/<kind>/:id` | that kind's input, complete | `Stored<Input>`, or 404 |
| `DELETE /api/admin/<kind>/:id` | | 204, or 404. A category with items: 409, "Move the 3 items in this category first" |
| `POST /api/admin/media` | multipart: `file`, and `alt` as in `mediaInput` | 201 and `{ id, url, width, height, alt }`; 413 over 5 MB; 422 if it isn't an image |
| `POST /api/admin/markdown` | `markdownPreviewInput` | `{ html }`, rendered exactly as published |
| `POST /api/admin/videos/lookup` | `videoLookupInput` | `{ youtubeId, title, thumbnailUrl }` |

**Video lookup.** The server takes the id from the link with `youtubeIdFromUrl` and calls `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=<id>&format=json`, which needs no API key. It never fetches the URL the admin typed. The thumbnail is `https://i.ytimg.com/vi/<id>/hqdefault.jpg`. If YouTube refuses the video (it answers 400, 401, 403 or 404), the response is 422, "url: YouTube didn't find this video, or it can't be embedded". After 5 seconds without an answer, or if YouTube can't be reached or answers with anything else that holds no title, the response is 502, "url: YouTube didn't answer. Try again, or type the title yourself.": the video may be fine, so it can still be saved.

### Errors

Every error has the `ApiError` shape. Messages that belong to a field start with its name: `"<field>: <reason>"`. The admin form shows them under that field, and any other message at the top of the form.

| Status | When | `message` |
| --- | --- | --- |
| 400 | A body or parameter fails its schema | A list, such as `["slug: Use lowercase letters, numbers and hyphens"]` |
| 401 | No valid session, or a wrong password | `"password: Wrong password"` at sign-in |
| 403 | The CSRF check refused a cross-site request | Nest's text |
| 404 | No such record, or not published | Text |
| 409 | A unique value is taken, a referenced record is gone, or a category still has items | `"slug: Already used"`, `"categoryId: This no longer exists"` |
| 413, 422 | An upload is too large, or isn't an image | `"file: Not a readable image"` |
| 422, 502 | The video lookup failed | See "Video lookup" |
| 429 | Too many requests | Nest's text |

## Head tags

`HeadService` decides the status code and tags of every page before the HTML is sent ([head.service.ts](reference/apps/api/src/site/head.service.ts)). The title is `"<page> | Manoj Madushanka"`, except on Home. The `og:image` is always `/og.png`, 1200×630 PNG, so previews never depend on WebP support.

| Route | Title | Description | Status and extras |
| --- | --- | --- | --- |
| `/` | Manoj Madushanka \| Senior full-stack engineer | `profile.headline` | JSON-LD `Person`: name, jobTitle, url, sameAs (LinkedIn, GitHub, YouTube), Colombo, LK |
| `/work` | Work | "Features I led at work, and things I built on my own." | 404 if no project is published |
| `/work/:slug` | Project title | Project summary | 404 if missing |
| `/store` | Store | "Gadgets, MCP servers, AI skills and SaaS tools I use and recommend, plus a few I built." | 404 if no item is published |
| `/store/:category` | Category name | Category description | 404 if it has no published items |
| `/store/:category/:slug` | Item name | Item summary | 301 to the right category if the item moved; 404 if missing |
| `/blog` | Blog | "Posts about building software and moving into AI." | 404 if no post is published |
| `/blog/:slug` | Post title | Post summary | JSON-LD `BlogPosting`: headline, description, datePublished, dateModified, author. 404 for external posts |
| `/videos` | Videos | "Videos about building software and AI tools." | 404 if no video is published |
| `/about` | About | `profile.summary` | |
| `/admin` and below | Admin | "Sign in" | `noindex` |
| Anything else | Page not found | "This page does not exist." | 404, `noindex` |

## Feeds and crawlers

- **`/rss.xml`**: RSS 2.0 with the 20 newest published posts. A post written elsewhere links to its `externalUrl`. Each item has a title, link, summary as description, a `pubDate`, and the post's id as a `guid` that isn't a link. `index.html` links to it with `<link rel="alternate" type="application/rss+xml">`.
- **`/sitemap.xml`**: Home, About, each section page and store category page that has content, and every published project, item and post page. `lastmod` is `updated_at`, on entry pages only: Home and About have no such date, and a list page changes whenever its entries do. A post written elsewhere has no page here, so it isn't listed.
- **`/robots.txt`**: allows everything and names the sitemap. It doesn't mention `/admin`: a page blocked there can't show crawlers its `noindex`.

## MCP tools

Served at `/mcp` with the server name `theforwardaiengineer`. Every tool is marked `readOnlyHint: true` and reads published content only, through the same services the pages use. Descriptions are written for a model: say what the tool returns and when to use it.

| Tool | Input | Returns |
| --- | --- | --- |
| `get_profile` | | `profile.json` and the site address |
| `list_projects` | `kind?` | Slug, title, summary, kind, org, stack and page URL of each project |
| `get_project` | `slug` | The same, plus its repository and live links and its body as Markdown |
| `search_store` | `query?`, `category?` | Name, summary, category, link, relation, whether it's an affiliate link, and page URL |
| `list_posts` | `tag?` | Slug, title, summary, date, tags and URL of each post |
| `get_post` | `slug` | The same, plus the post's Markdown. For a post written elsewhere the body is null, and the URL is its external link |

- `list_projects` and `list_posts` return the slug because the `get_` tools take one, and the URL of a post written elsewhere doesn't contain it.
- `search_store` finds entries that contain every word of `query` in their name, summary, tags or category name. `category` is a category's name or slug. The tool's description asks the assistant to tell its user when a link is an affiliate link (S6).
- An unknown slug and a draft's slug get the same answer: a tool error, "No published post "<slug>"".

Connecting from Claude Code: `claude mcp add --transport http manoj https://theforwardaiengineer.tech/mcp`

## Seed data

`npm run db:seed` fills `categories` and `projects` from `apps/api/src/db/seed/*.json`, copied from [content/](content/). Each entry is checked against the contract, and a table is filled only when it is empty, so running it again never overwrites edits made in the admin. Store items, posts and videos are not seeded: Manoj adds real ones.

## Limits

- Lists are not paginated. Revisit at about 100 entries.
- 300 requests a minute per IP address; sign-in 5 a minute.
- JSON bodies up to 1 MB; uploads up to 5 MB and 40 megapixels.
