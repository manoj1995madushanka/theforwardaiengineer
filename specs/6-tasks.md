# 6. Tasks

Do them in order, one per session. Each names the requirements it delivers (ids from [1-product.md](1-product.md)) and the sections to read.

**Definition of done**, for every task:

1. `npm run check` passes. From T04 on, `npm run e2e` passes too.
2. Each requirement id in the task has a test named after it, such as `it('S7: refuses a price on an Amazon link')`. Some requirements can only be checked by hand; the task says which.
3. If the work changed what a spec says, the spec is updated in the same commit.
4. The box below is ticked, and the commit message starts with the task id: `T08: Store pages`.

## Phase 0: Foundation

- [x] **T01 Repository and tooling**
  - Read: [2-architecture.md](2-architecture.md), "Repository layout" and "Development".
  - Run `git init`. Copy `.gitignore` from [reference/](reference/) **first**, so the CV PDF can never be committed. Then copy `.nvmrc`, `package.json`, `.oxlintrc.json`, `.prettierrc.json`, `.prettierignore`, `compose.yaml`, `Procfile`, `playwright.config.ts`, `.github/workflows/ci.yml`, and the `package.json` of each workspace. Run `npm install`.
  - Ask Manoj before creating the GitHub repository. A public one is suggested, because the footer says the site was built from a spec.
  - Done when: `git check-ignore -v "Manoj Madushanka.pdf"` names the rule; `docker compose up -d` starts PostgreSQL 18 on port 5433; `npm ls --depth=0` reports no problems.

- [x] **T02 Shared contract**
  - Read: [contract.ts](../packages/shared/src/contract.ts).
  - Move `specs/contract.ts` and `specs/contract.spec.ts` to `packages/shared/src/`. Copy `specs/content/profile.json` there. Copy `src/index.ts`, both tsconfig files and `vitest.config.ts` from `reference/packages/shared/`.
  - Update every link to `contract.ts` in `specs/` and `AGENTS.md` to the new path.
  - Done when: `npm run build -w @portfolio/shared && npm test -w @portfolio/shared` passes 7 tests; `grep -rn "](contract\.ts)" specs AGENTS.md` finds nothing.

- [x] **T03 API foundation**
  - Read: [2-architecture.md](2-architecture.md), "Server", "Settings", "Testing" and "Traps"; [3-data-and-api.md](3-data-and-api.md), "Tables" and "Errors".
  - Copy `reference/apps/api/` into `apps/api/`, and `specs/content/categories.json` and `projects.json` into `apps/api/src/db/seed/`. Create `apps/api/.env` from `.env.example`.
  - Generate the first migration, `Init`, for all six tables, and register it in `src/db/migrations/index.ts`.
  - Done when: `npm run build -w @portfolio/shared && npm run build -w @portfolio/api && npm run db:migrate && npm run db:seed` prints `Categories: 4 Projects: 6`; `npm test -w @portfolio/api` passes 10 tests, including "migrations match the entities" and MCP for both protocol generations. The web app isn't built yet: outside production, the API serves a bare page in its place.

- [x] **T04 Web foundation** (G1, G4, G5, G7)
  - Read: [4-design.md](4-design.md); [2-architecture.md](2-architecture.md), "Web app"; [design/mockup.html](design/mockup.html).
  - Copy `reference/apps/web/` and `reference/e2e/`. Write `src/index.css` with the tokens and fonts from 4-design.md.
  - Build the layout: header with the section tabs from `useSite()`, the theme button and the footer. Add the `Page` component, a 404 page, and simple Home and About pages from `profile`. Add `/admin` as a lazy route with the sign-in form, which calls `GET /api/auth/me` first.
  - Done when: `npm run check` and `npm run e2e` pass; the build output shows the main JS file under 150 KB gzipped; with nothing published, the header shows only About and Work (Work because the seed published the projects).

- [x] **T05 CI and first deploy**
  - Read: [5-deployment.md](5-deployment.md), sections 0 and 1. Manoj does section 0. The Heroku commands need his go-ahead.
  - Done when: the CI run on GitHub is green; `<herokuapp address>/api/health` returns `{"ok":true}`; its home page's first HTML contains `<title>Manoj Madushanka | Senior full-stack engineer</title>`; `heroku ps` shows the web dyno as Basic; `heroku pg:backups:schedules` lists 02:00 Asia/Colombo.

## Phase 1: Store

- [x] **T06 Store API** (S1, S6, S7, D3, D8)
  - Read: [3-data-and-api.md](3-data-and-api.md), "Endpoints" and "Rules the database and services keep".
  - Add `GET /api/categories`. Add `/store` and `/store/:category` to `HeadService`, both 404 when empty.
  - Done when the API tests prove: empty categories are not listed (S1); `isAmazon` is true for `amzn.to` links and false for `aws.amazon.com` (S6); a price on an Amazon link is refused (S7); an item needs only name, summary, category and link (D3); deleting a category that has items returns 409 with the count (D8); drafts appear in no public endpoint and don't turn on a section.

- [x] **T07 Admin: shell, Markdown preview, store forms** (D1 to D5, D8)
  - Read: [2-architecture.md](2-architecture.md), "Admin forms"; [4-design.md](4-design.md), "Admin".
  - Add `MarkdownModule` with `POST /api/admin/markdown`. Build `EntityForm` and the admin layout with lists and forms for items and categories: publish and unpublish from the list, delete with confirmation, sign out.
  - Done when a browser test: signs in; adds an item with only the four required fields (D3); sees "Already used" beside the slug for a duplicate (D4); uploads a photo with a description and sees it previewed (D5); publishes the item and then sees the Store tab (G1); is told the count when deleting a category that has items (D8); is asked before leaving a form with unsaved changes (D4). Check by hand that `/admin` sends `noindex` (D1).

- [x] **T08 Store pages** (S1 to S7, G2, G3)
  - Read: [1-product.md](1-product.md), "Store"; [4-design.md](4-design.md), "Category filter", "Store card", "Code badge" and "Snippet".
  - Build `/store`, `/store/:category` and `/store/:category/:slug`. External links open in a new tab with `rel="noopener"`; affiliate links use `rel="sponsored noopener"`.
  - Done when browser tests, with items created through the API first, prove: grouping and order (S1); each filter is a link with its own URL (S2); the item page shows only its filled parts (S3); "Built by me" (S4); Copy copies the exact text and then reads "Copied" (S5); the affiliate label, `rel` and the commission note, plus Amazon's sentence exactly when an Amazon affiliate item is published (S6); an item in the wrong category redirects (301); `curl` of an item page shows its title in the first HTML (G2).

## Phase 2: Work, About, Home

- [x] **T09 Projects API and admin** (W1, D2)
  - Add `ProjectsModule` and the project form (kind, org, stack, Markdown body, links, image).
  - Done when API tests prove work comes before personal and drafts stay private (W1), and a browser test edits a seeded project (D2).

- [x] **T10 Work pages** (W1, W2)
  - Read: [4-design.md](4-design.md), "Project list".
  - Done when browser tests show `/work` listing the six seeded projects with work first, and `/work/offer-tracker` showing its headings and repository link (W2). An unknown project returns 404.

- [x] **T11 About page and CV** (A1, A2)
  - Read: [1-product.md](1-product.md), "Content rules"; the mockup's About page.
  - Build About from `profile`: experience as a vertical line, education, certifications, awards, skills, contact links. The CV buttons appear only when `profile.cv` is set.
  - Done when a browser test finds every employer and both degrees (A1). Manoj adds `apps/web/public/manoj-madushanka-cv.pdf`, with no phone number, and sets `"cv": "/manoj-madushanka-cv.pdf"`; he confirms the number is absent by opening the file (A2). `git grep -nE '\+94[ )-]*7[0-9]'` (any Sri Lankan mobile number) finds nothing.

- [x] **T12 Home page** (H1 to H3)
  - Read: [4-design.md](4-design.md), "Hero", "Career arrow" and "Store card".
  - Done when browser tests prove: the h1 is `profile.headline` (H1); the arrow lists the four employers and "Next: AI engineering" in order, oldest first above 820 px and newest first below (H2); at most four featured projects, three featured items, two posts and two videos, and an empty block is absent (H3).

## Phase 3: Blog and videos

- [x] **T13 Posts API and editor** (B2, D7)
  - Add `PostsModule`: the publish-date rule, `readingMinutes`, and posts that link elsewhere. Add the post form, with Markdown body, external link, tags and date.
  - Done when API tests prove: a post can't have both a body and a link, and needs one of them to publish (B2); publishing sets the date; `GET /api/posts/:slug` is 404 for a linked post. A browser test previews a code block, highlighted exactly as it will be published (D7).

- [x] **T14 Blog pages and RSS** (B1 to B4)
  - Add `rss.xml` to `SiteController` above the catch-all, and the RSS link to `index.html`.
  - Done when browser tests prove: newest first, with reading time and tags (B1); a linked post opens the other site and names it (B2); code blocks have Copy buttons (B3). `curl -s localhost:3000/rss.xml | xmllint --noout -` passes, and the feed holds at most 20 posts (B4).

- [x] **T15 Videos API, lookup and admin** (D6)
  - Read: [3-data-and-api.md](3-data-and-api.md), "Video lookup".
  - Done when API tests, with YouTube's reply replaced by a stub, prove: a found video returns its title; a missing one returns 422; no answer within 5 seconds returns 502. A browser test pastes a link and sees the title filled in (D6).

- [ ] **T16 Videos page** (V1, V2)
  - Read: [4-design.md](4-design.md), "Video card".
  - Done when browser tests prove: newest first, with thumbnail, title and note (V1); no request goes to `youtube-nocookie.com` before play is pressed, and afterwards the player is on the page with `autoplay=1` (V2).

## Phase 4: Launch

- [ ] **T17 Head tags, structured data, sitemap, robots, social image** (G2)
  - Read: [3-data-and-api.md](3-data-and-api.md), "Head tags" and "Feeds and crawlers".
  - Complete `HeadService` for every row of the table. Add `sitemap.xml` and `robots.txt`. Make `/og.png`.
  - Done when an API test checks each row of the head-tag table (status, title, canonical link), the JSON-LD parses, and the sitemap lists only published pages. `og.png` is 1200×630.

- [ ] **T18 Quality pass** (G3 to G7)
  - Done when:
    - Lighthouse in mobile mode reports performance 90 or more and LCP 2.5 s or less on Home, Store and a post (G6). Record the numbers in the commit message.
    - The browser tests' accessibility check covers every route (G4).
    - A keyboard-only walk through every page and the admin works (G4, by hand).
    - With the API failing, each page shows its error text and "Try again" (G7).
    - The 404 page links to Home and Store (G3).

- [ ] **T19 Domain, HTTPS and launch**
  - Read: [5-deployment.md](5-deployment.md), sections 2 and 3. Manoj does the DNS steps.
  - Done when: the three redirect checks in section 2 print `301 https://theforwardaiengineer.tech/`; the certificate is valid; LinkedIn's Post Inspector shows the title, description and image; `heroku pg:backups` lists a backup.

## Phase 5: MCP

- [ ] **T20 MCP tools** (M1 to M3)
  - Read: [3-data-and-api.md](3-data-and-api.md), "MCP tools".
  - Done when tests prove: there are exactly six tools, all read-only (M1); drafts never appear in any tool's result (M2); both protocol generations work (M1). M3 needs no test: no AI key exists anywhere in the settings.

- [ ] **T21 Connect strip and store entry** (M4)
  - Add the MCP band to Home. Manoj adds the store item "This site's MCP server" (AI MCP, built by me, with the connect command as its snippet).
  - Optional, with Manoj's go-ahead: list the server in the MCP registry (`server.json` with a `remotes` entry, `mcp-publisher login github`, `mcp-publisher publish`). The registry was in preview on 2026-12-22.
  - Done when a browser test copies the command from Home (M4), and Manoj connects with `claude mcp add --transport http manoj https://theforwardaiengineer.tech/mcp` and gets an answer about his projects.

## Content only Manoj can add

These are not agent tasks, and the site works without them: empty sections stay hidden.

- [ ] Store items, with his own photos and his reasons. Amazon links need an approved Associates account; check that Sri Lanka is eligible before adding any.
- [ ] The first blog post, written here or linked from Medium or LinkedIn.
- [ ] The first video on YouTube.
- [x] The CV without the phone number (T11).
- [ ] Longer case studies for the work projects, within what his employers allow.
