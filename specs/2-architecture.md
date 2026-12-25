# 2. Architecture

How the site is built. What it must do is in [1-product.md](1-product.md). Tables and endpoints are in [3-data-and-api.md](3-data-and-api.md).

## In short

One Heroku app runs one Node.js process. NestJS answers every request: the JSON API, the MCP endpoint, uploaded images, and the built React app with each page's head tags already written in. PostgreSQL holds all content, images included. The bill is $12 a month, inside the $13 monthly student credit.

```text
 Browsers ───────┐                          one Basic dyno ($7)
 Link previews ──┼── HTTPS ── Heroku router ── NestJS ─────────────────────────────┐
 AI assistants ──┘   (certificate from          │  /             React app + head tags │
                      Heroku ACM)               │  /api/*        JSON API              │
                                                │  /mcp          read-only MCP tools   │
                                                │  /media/:id    images (WebP)         │
                                                └───────────────┬──────────────────────┘
                                                                │ SQL, TLS
                                                      PostgreSQL 18, Essential-0 ($5)

 DNS: Cloudflare (free), domain registered at Namify.  Code: GitHub → CI → Heroku.
 YouTube thumbnails and players load in the browser, straight from YouTube.
```

## Decisions

| Decision | Why | Instead of |
| --- | --- | --- |
| One app, one process, one origin | Fits the credit. No CORS, and the session cookie is simple | A separate front-end host, Next.js |
| PostgreSQL on Heroku Essential-0 | A Heroku product, so the credit pays for it (third-party add-ons aren't covered). The data is relational | MongoDB, an outside database |
| TypeORM 1.1 | Nest's official module. It works like Hibernate and JPA, which Manoj already knows | Prisma (8.0 was still a release candidate, and `prisma` and `@prisma/client` were on different major versions), Drizzle (not yet 1.0) |
| Zod schemas in one shared file | The API and the admin forms use the same rules. Nest 12 validates them without extra packages | class-validator, `nestjs-zod` (supports only Nest 10 and 11) |
| React single-page app, head tags written by the server | Link previews read only the first HTML response. No server rendering to maintain | Server-side rendering, prerendering |
| Images in PostgreSQL, re-encoded as WebP | Heroku's disk is wiped on every restart. No second account or bill | S3, Cloudinary |
| Markdown rendered when read, cached in memory | The HTML can never be stale, and there is nothing to keep in sync | HTML stored when saved |
| One admin password and a signed cookie | One user, nothing to store on the server | A users table, OAuth, JWT |
| Full-body PUT, no PATCH | One schema for create and update | PATCH, see the header of [contract.ts](../packages/shared/src/contract.ts) |
| A read-only MCP server | Shows AI skills in practice, and the visitor's assistant does the thinking | An on-site chatbot, which needs an AI key and costs money per message |
| Settings in one typed `env.ts` | The app, migrations, seed and tests share one check that fails before anything starts | `@nestjs/config`, which needs the Nest container that the migration command doesn't have |

## Versions

Pinned exactly. The full lists are in the `package.json` files under [reference/](reference/). To add a package, add it here with a reason first.

| Area | Packages |
| --- | --- |
| Runtime | Node.js 26.x (Active LTS until 2029-04-30), npm 11, PostgreSQL 18 |
| Server | NestJS 12.7.4, TypeORM 1.1.4, pg 8.23.1, Zod 4.6.7, @nestjs/throttler 6.8.0, @nestjs/mcp 1.0.0 with @modelcontextprotocol/server 2.6.0, sharp 0.35.6, markdown-it 15.2.0, Shiki 4.7.0, compression 1.8.2 |
| Web | React 19.3.1, React Router 8.5.5, TanStack Query 5.108.9, Vite 8.4.5, Tailwind CSS 4.3.5, Fontsource 5.3.1 |
| Tooling | TypeScript 6.0.3, Vitest 5.1.2, Supertest 7.3.2, Playwright 1.66.1, @axe-core/playwright 4.14.1, oxlint 1.99.0, Prettier 3.10.3, concurrently 10.1.0 |

## Repository layout

```text
AGENTS.md                 rules for coding agents (CLAUDE.md points to it)
specs/                    what to build: the source of truth
Procfile                  Heroku: release runs migrations, web starts the server
compose.yaml              PostgreSQL 18 for development and tests, on port 5433
package.json              npm workspaces and the root commands
playwright.config.ts      browser tests; e2e/ holds them
.github/workflows/ci.yml  check and browser tests on every push
packages/shared/src/
  contract.ts             Zod schemas and response types, used by both apps
  profile.json            CV facts: Home, About, head tags, MCP
apps/api/
  src/
    main.ts setup.ts env.ts app.module.ts
    markdown.ts           Markdown to safe HTML; markdown.controller.ts serves the preview
    auth/                 password, session cookie, AdminGuard, admin:hash
    store/ projects/ posts/ videos/     one module per kind of content
    media/                image upload and serving
    mcp/                  tools for AI assistants
    site/                 sections, head tags, RSS, sitemap, robots, health
    db/                   data source, CrudService, migrations, seed
  test/                   API tests against a real database
apps/web/
  index.html  public/     theme.js, favicon.svg, og.png, the public CV
  src/
    main.tsx              routes
    api.ts                fetch helper and query hooks
    index.css             Tailwind and the design tokens
    components/           Layout, Page, Snippet, Prose, ItemCard, VideoPlayer, ...
    pages/                one file per public route
    admin/                loaded only under /admin
```

## Server

### Modules

| Module | Owns | Routes |
| --- | --- | --- |
| AuthModule | Password check, session cookie, `AdminGuard` | `/api/auth/*` |
| MediaModule | Image upload, serving, clean-up | `/api/admin/media`, `/media/:id` |
| StoreModule | Categories and items | `/api/categories`, `/api/items`, `/api/admin/categories`, `/api/admin/items` |
| ProjectsModule | Projects (Work) | `/api/projects`, `/api/admin/projects` |
| MarkdownModule | Markdown preview for every admin form | `/api/admin/markdown` |
| PostsModule | Posts | `/api/posts`, `/api/admin/posts` |
| VideosModule | Videos, YouTube lookup | `/api/videos`, `/api/admin/videos` |
| McpToolsModule | Tools served by `McpModule` | `/mcp` |
| SiteModule, imported last | Sections, head tags, RSS, sitemap, robots, health | `/api/site`, `/api/health`, `/rss.xml`, `/sitemap.xml`, `/robots.txt`, every other GET |

### One shape for every kind of content

Copy the store module ([reference/apps/api/src/store](reference/apps/api/src/store)):

- **Entity**: the columns in [3-data-and-api.md](3-data-and-api.md).
- **Service**: extends [`CrudService`](reference/apps/api/src/db/crud.service.ts), which gives the admin list, get, create, update and delete, and turns database conflicts into `"<field>: <reason>"` messages. The service adds its public queries.
- **Public queries return view types** (`ItemView`, `PostView`, ...) built by a `toView` function: it picks the fields, renders Markdown and builds image URLs. Entities are never sent to visitors.
- **Two controllers**: public at `api/<kind>`, admin at `api/admin/<kind>` with `@UseGuards(AdminGuard)`. Bodies use `@Body({ schema })`, ids `ParseUUIDPipe`, slugs `@Param('slug', { schema: slug })`.

### What happens on a request

1. **A page.** `GET /store/gadgets/usb-hub` → (production) redirect to the canonical host and https → security headers → not a static file → `SiteController`'s catch-all → `HeadService` returns the status, title and description → `index.html` goes out with those tags and `<meta name="sections">` → React starts, takes the navigation from that tag, and fetches `/api/items/usb-hub`.
2. **An admin save.** The form checks the same schema → `PUT /api/admin/items/:id` with the cookie → CSRF check → rate limit → `AdminGuard` → schema pipe → service → 200 with the stored record, or 400, 404 or 409 with `"<field>: <reason>"` messages that the form shows beside each field.
3. **An image.** Multipart upload → 5 MB limit → sharp: apply orientation, strip metadata, at most 1600 px wide, WebP quality 80, plus a copy 800 px wide → saved in `media` → `{ id, url, width, height, alt }`.
4. **An AI assistant.** `POST /mcp` → `McpModule` → a tool → the same public queries the pages use, so drafts never leak.

### Security

- **Admin sign-in**: one password, stored only as a scrypt hash in `ADMIN_PASSWORD_HASH`. The session cookie holds `<expiry>.<HMAC>` and lasts 7 days: HttpOnly, SameSite=Strict, Secure in production. Changing `SESSION_SECRET` signs out every session. Login allows 5 attempts a minute per IP address.
- **CSRF**: Nest's built-in check rejects state-changing requests that browsers mark as cross-site.
- **Headers**: `useSecurityHeaders` in [setup.ts](reference/apps/api/src/setup.ts). The content security policy allows scripts from this site only, images from this site and `i.ytimg.com`, and frames from `www.youtube-nocookie.com`.
- **Input**: every body is checked by a contract schema. Unknown fields are refused and links must be `https://`. Images are re-encoded, so an uploaded file never reaches a visitor as it was sent, and phone location data is removed.
- **Output**: Markdown is rendered with raw HTML switched off, head tags are escaped, and `<` in JSON-LD is escaped. React escapes everything else. `dangerouslySetInnerHTML` is used only for the server's `*Html` fields.
- **Rate limit**: 300 requests a minute per IP address. Heroku's router supplies the address (`trust proxy` is 1).
- **Secrets** live only in config vars and a git-ignored `.env`. They are never logged.
- **Visitors**: no cookies, no analytics, and only thumbnails load from YouTube until play is pressed.

### Caching

| What | How long |
| --- | --- |
| `/assets/*` (file names contain a hash) | One year, `immutable` |
| `/media/:id` and `/media/:id/small` (an id never gets new bytes) | One year, `immutable` |
| HTML pages | `no-cache`: always checked, so new content shows at once |
| API data in the browser | TanStack Query, `staleTime` 60 seconds. Admin lists and forms use 0, so they fetch the stored data again when opened. An open form takes in changes made elsewhere, except in fields already edited |
| Rendered Markdown | A map in memory, cleared at 500 entries |

### Settings

[env.ts](reference/apps/api/src/env.ts) loads `apps/api/.env` if it exists, checks everything with Zod, and stops with a readable list of problems. It is the only file that reads `process.env`.

| Name | Value | Set by |
| --- | --- | --- |
| `NODE_ENV` | `production` turns on the redirects and Secure cookies | Heroku, automatically |
| `PORT` | Port to listen on, default 3000 | Heroku, automatically |
| `DATABASE_URL` | PostgreSQL connection string | Heroku, with the add-on |
| `DATABASE_SSL` | `true` on Heroku | Manoj |
| `SITE_URL` | The canonical address: the herokuapp.com one first, then `https://theforwardaiengineer.tech` | Manoj |
| `SESSION_SECRET` | 32 characters or more: `openssl rand -base64 48` | Manoj |
| `ADMIN_PASSWORD_HASH` | Output of `npm run admin:hash -w @portfolio/api` | Manoj |

## Web app

- **Routes**: React Router's `createBrowserRouter` in `main.tsx`. Everything under `/admin` is a lazy-loaded chunk.
- **Data**: TanStack Query with one `get<T>(path)` helper. The query key is the API path.
- **Navigation**: the tabs come from `<meta name="sections">`, used as the query's `initialData`, so they are right on the first paint. `GET /api/site` is the fallback in development, where Vite serves the HTML.

  ```tsx
  const inHtml = document.querySelector<HTMLMetaElement>('meta[name=sections]')?.content;
  export const useSite = () =>
    useQuery({
      queryKey: ['/api/site'],
      queryFn: () => get<SiteView>('/api/site'),
      initialData: inHtml === undefined ? undefined : { sections: inHtml.split(' ').filter(Boolean) as Section[] },
    });
  ```

- **Pages**: every page renders inside `<Page title>`, which sets `document.title` in the server's format, `"<title> | Manoj Madushanka"` (Home omits `title` and gets `"Manoj Madushanka | Senior full-stack engineer"`), and after a client-side navigation moves focus to the page's `<H1>` so screen readers announce the new page. The page places `<H1>` itself, because Home's sits inside the yellow hero and About's inside a column.

  ```tsx
  const HeadingRef = createContext<RefObject<HTMLHeadingElement | null> | null>(null);
  export function Page({ title, children }: { title?: string; children: ReactNode }) {
    const h1 = useRef<HTMLHeadingElement>(null);
    const firstLoad = useLocation().key === 'default';
    useEffect(() => {
      document.title = title ? `${title} | ${profile.name}` : `${profile.name} | ${profile.role}`;
      if (!firstLoad) h1.current?.focus({ preventScroll: true });
    }, [title, firstLoad]);
    return (<main><HeadingRef.Provider value={h1}>{children}</HeadingRef.Provider></main>);
  }
  export const H1 = ({ children }: { children: ReactNode }) => (
    <h1 ref={useContext(HeadingRef)} tabIndex={-1}>{children}</h1>
  );
  ```

- **Bundle**: public pages import only types from `@portfolio/shared`, plus `profile`. Importing a schema adds Zod to every page (measured: 113 KB to 138 KB gzipped).
- **Server HTML** (`whyHtml`, `bodyHtml`) is shown by one `Prose` component, which also adds the Copy buttons to code blocks.
- **YouTube**: `VideoPlayer` shows the thumbnail from `i.ytimg.com` and a play button. Pressing play swaps in an iframe from `www.youtube-nocookie.com` with `autoplay=1`.
- **Admin forms**: one `EntityForm` component, driven by a list of fields, serves all five kinds of content:
  - It validates with the contract schema on submit, and shows each `"<field>: <reason>"` message under its field.
  - It fills the slug from the name until the slug is edited by hand.
  - It warns before leaving with unsaved changes, using React Router's `useBlocker` and `beforeunload`.
  - Its image field uploads, previews and requires a description.
  - Its Markdown field has Write and Preview tabs (`POST /api/admin/markdown`) and an "Insert image" button that uploads and inserts `![description](/media/<id>)`.
  - Its YouTube field takes a link and stores the video's id. It looks each new link up and fills in the title, unless another title was typed or saved: then it keeps that one and offers YouTube's beside it. A video that YouTube refuses can't be saved; when YouTube doesn't answer, it can, with a title typed by hand.
  - Before showing a form, `/admin` calls `GET /api/auth/me`. A 401 shows the sign-in form.

## Development

```sh
nvm install && nvm use            # Node 26, from .nvmrc
docker compose up -d              # PostgreSQL 18 on localhost:5433
npm install
cp apps/api/.env.example apps/api/.env   # then fill in the two empty values, as the comments say
npm run build && npm run db:migrate && npm run db:seed
npm run dev                       # http://localhost:5173; Vite forwards /api, /media and /mcp to Nest on :3000
```

To change the database: edit the entity, then run `npm run db:generate -w @portfolio/api -- src/db/migrations/<Name>`. Add the new class to `src/db/migrations/index.ts` and run `npm run build && npm run db:migrate`. A test fails if the entities and migrations disagree. Never edit a migration that has been deployed. Make every change additive: add the new column in one release, and remove the old one in a later release, because a rollback restores the code but not the database.

## Testing

| Command | What it runs | Time on the reference code |
| --- | --- | --- |
| `npm run check` | Lint and format check, build, typecheck, contract tests, API tests | About 30 seconds |
| `npm run e2e` | Playwright at 360 px and desktop width, with axe accessibility checks. `e2e/admin.spec.ts`, `e2e/store.spec.ts`, `e2e/blog.spec.ts` and `e2e/videos.spec.ts` run last, in that order, at desktop width, each as its own project: they publish content, which the other tests expect not to exist. The store, blog and videos tests check 360 px themselves | About 25 seconds |

- API tests use a real PostgreSQL database, `portfolio_test`, recreated on every run. [fresh-database.ts](reference/apps/api/test/fresh-database.ts) refuses any name that doesn't end in `_test` or `_e2e`, so a test can never wipe real data.
- Name each test after the requirement it proves, for example `it('S7: refuses a price on an Amazon link')`.
- MCP tools are tested with Nest's in-memory client, for both protocol generations ([mcp.spec.ts](reference/apps/api/test/mcp.spec.ts)).
- On your own machine, `PW_CHANNEL=chrome npm run e2e` uses your installed Chrome. CI downloads Chromium instead.

## Reference code

[specs/reference/](reference/) holds files that were run together on 2026-12-22 with the versions above. They were built, migrated and seeded, then tested with 7 contract tests, 10 API tests and 12 browser tests, and served in production mode behind a stand-in for Heroku's router. Copy them into place. Don't import from `specs/`.

Not run: the CI workflow (it needs GitHub), `compose.yaml` (Docker wasn't running), and the `Procfile` on Heroku itself.

## Traps

Each of these was hit or checked while testing the reference code.

1. Relative imports end in `.js`, even in `.ts` files. The project uses ES modules.
2. Use TypeScript 6.0.3. npm's `latest` is 7, which Nest CLI 12 doesn't support.
3. Nest's default `Referrer-Policy` is `no-referrer`. YouTube's player needs a referrer, so `setup.ts` sets `strict-origin-when-cross-origin`.
4. The content security policy blocks inline scripts. The saved theme is applied by `/theme.js`, a file.
5. Set `document.title`. Don't render React's `<title>`: the server has already written one, and browsers use the first.
6. `SiteModule` must be imported last, and routes such as `rss.xml` go above the catch-all in its controller. Otherwise the catch-all answers them.
7. Express accepts JSON bodies up to 100 KB. A long post with non-Latin text failed with 413, so `setup.ts` raises the limit to 1 MB.
8. PostgreSQL 18 reports a delete blocked by `ON DELETE RESTRICT` as code `23001`, not `23503`. Count the dependent rows first, as `CategoriesService.remove` does.
9. TypeORM's `save()` inserts when the id doesn't exist. `CrudService.update` checks first, so `PUT` to an unknown id returns 404.
10. TypeORM 1.x throws when `where` contains `null` or `undefined`. Use `IsNull()`, and don't pass optional values through unchecked.
11. `strictObject` refuses `id`, `createdAt` and `updatedAt`. Remove them before sending a stored record back, for example to publish it from the list.
12. `httpAdapter.setCookie` takes `maxAge` in seconds.
13. `@SignedCookies()` is a parameter decorator. A guard reads `req.headers.cookie` itself.
14. TypeORM's default uuid function needs an extension. `uuidExtension: 'pgcrypto'` with `installExtensions: false` uses PostgreSQL's built-in `gen_random_uuid()`.
15. The shared package needs `"sideEffects": false`, or importing `profile` pulls Zod into the public bundle.
16. API test files share one database. `createApp()` empties the tables, and Vitest runs the files one at a time.
17. `.env` must be loaded before `AppModule` is imported. `env.ts` does it at import time, and `npm run admin:hash` imports nothing that reads settings, so it works before `.env` exists.
18. In development, Nest restarts when the contract's types change. A change only to messages or rules needs `npm run dev` restarted.
19. oxlint skips only what `.gitignore` lists. Without that file it lints `node_modules` and fails.
20. The PostgreSQL 18 Docker image keeps its data in `/var/lib/postgresql`, not `/var/lib/postgresql/data`.
21. Multer's types need `"multer"` in the API's `tsconfig` `types`. Use `import sharp, { type OutputInfo } from 'sharp'`.
22. Generate migrations without `--esm`. The data source takes its list from `migrations/index.ts`, not a file pattern, so register each new class there. If you forget, the migrations test fails.
23. Heroku PostgreSQL needs TLS without certificate checks: `DATABASE_SSL=true` gives `{ rejectUnauthorized: false }`.
24. Without `/favicon.svg`, browsers log a 404 on every page, and the browser tests fail on console errors.
25. The migrations test prints pg's warning "Calling client.query() when the client is already executing a query is deprecated". It comes from TypeORM's schema comparison, not from this code. Stay on pg 8 until TypeORM supports pg 9.
26. Sign-in allows 5 attempts a minute per IP address, and that includes the browser tests. `e2e/admin.spec.ts` signs in once through the form and gives every test that session cookie; `e2e/store.spec.ts`, `e2e/blog.spec.ts` and `e2e/videos.spec.ts` each sign in once through the API to create their content.
27. The unsaved-changes question comes from `useBlocker`, through an effect, a moment after the click. A browser test must wait for it with `page.waitForEvent('dialog')`. A `page.once('dialog')` listener races the next step.

## When to change this design

| Sign | Change |
| --- | --- |
| The database nears its 1 GB limit, mostly because of images | Move images to object storage, keeping the `/media/:id` URLs |
| More than one dyno | Store rate-limit counters in PostgreSQL. The Markdown cache can stay per process |
| A list passes about 100 entries | Add pagination to that endpoint |
| Search results or AI crawlers need the page text | Have the server write the text of posts and projects into `#root`. React replaces it when it starts |
| Heroku's price or future changes | Move: see [5-deployment.md](5-deployment.md), "Leaving Heroku" |
