# AGENTS.md

Rules for coding agents building theforwardaiengineer.tech, the portfolio of Manoj Madushanka. Claude Code reads this through `CLAUDE.md`.

## Start here

1. Read the specs in order: [specs/1-product.md](specs/1-product.md), [2-architecture.md](specs/2-architecture.md), [3-data-and-api.md](specs/3-data-and-api.md), [4-design.md](specs/4-design.md). Read [5-deployment.md](specs/5-deployment.md) only for T05 and T19.
2. Take the first unchecked task in [specs/6-tasks.md](specs/6-tasks.md). Do that task only.
3. Finish with its "Done when" checks and the definition of done at the top of the task list, then tick its box.

## Rules

- **The specs decide.** If the code needs to differ from a spec, change the spec first, in the same commit, and say why in the commit message. If a spec is unclear or seems wrong, stop and ask Manoj.
- **Facts about Manoj** come only from `specs/content/`, or after task T02 `packages/shared/src/profile.json` and `apps/api/src/db/seed/`, or from Manoj himself. Never invent results, numbers, employers, testimonials, store items, posts or videos. If a page needs words you don't have, leave the block out and ask.
- **Private data**: never write the phone number from his CV anywhere. Never commit `Manoj Madushanka.pdf`, a `.env` file or a secret. Tests use the fixed fake values already in their configs.
- **Packages**: use only those listed in "Versions" in [2-architecture.md](specs/2-architecture.md), pinned to the exact version. To add one, add it there first with a reason.
- **Reference code**: copy from [specs/reference/](specs/reference/) where a task says so. Never import from `specs/`.
- **Public pages** import only types from `@portfolio/shared`, plus `profile`. Anything else puts Zod in every visitor's download.
- **Ask Manoj first** before you create or push to the GitHub repository, run a `heroku` command that creates or changes anything, touch DNS, delete data, or do anything that costs money.

## Commands

| Command                                                                               | Does                                                         |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| `npm run dev`                                                                         | Shared package, API on :3000 and web on :5173, all reloading |
| `npm run check`                                                                       | Lint, format check, build, typecheck, contract and API tests |
| `npm run e2e`                                                                         | Browser tests; `PW_CHANNEL=chrome` uses the installed Chrome |
| `npm run format`                                                                      | Prettier on every file                                       |
| `npm run db:migrate`, `npm run db:seed`                                               | Apply migrations; fill empty categories and projects         |
| `npm run db:generate -w @portfolio/api -- src/db/migrations/<Name>`                   | New migration from changed entities                          |
| `read -rs PW && printf %s "$PW" \| npm run -s admin:hash -w @portfolio/api; unset PW` | Hash for `ADMIN_PASSWORD_HASH`, after `npm run build`        |

## Conventions

- TypeScript strict, ES modules. Relative imports end in `.js`.
- One module per kind of content, shaped like the store module ([2-architecture.md](specs/2-architecture.md), "One shape for every kind of content").
- Error messages about a field start with its name: `"slug: Already used"`.
- Visitor-facing text is short and plain, in Manoj's voice ("I built…"), in sentence case.
- Tests are named after the requirement they prove: `it('S7: refuses a price on an Amazon link')`.
- Commit messages start with the task id: `T08: Store pages`.
- Before debugging something odd, read "Traps" in [2-architecture.md](specs/2-architecture.md).

## Documentation

- NestJS: every page is also published as Markdown. The index is https://docs.nestjs.com/llms.txt. For someone who knows Spring Boot: https://docs.nestjs.com/migrating/spring-boot.md.
- TypeORM, React Router, TanStack Query, Tailwind CSS, Playwright: use the documentation for the versions in [2-architecture.md](specs/2-architecture.md), not older ones.
