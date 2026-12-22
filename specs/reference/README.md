# Reference code

Files that were built and tested together on 2026-12-22 with the versions in [../2-architecture.md](../2-architecture.md). Each sits at the path it should have in the repository, so a task can say "copy `apps/api/src/env.ts`". Copy them; never import from `specs/`.

What was run: build, migration and seed against PostgreSQL 18; 7 contract tests, 10 API tests (including MCP for both protocol generations) and 12 browser tests; the production build behind a stand-in for Heroku's router.

Not run: `.github/workflows/ci.yml` (needs GitHub), `compose.yaml` (Docker wasn't running), `Procfile` (needs Heroku).

`e2e/pages.spec.ts` was run against a placeholder web app. Keep its checks, and adjust names to the real pages.
