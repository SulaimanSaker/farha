# Plan: Phase 1, foundation

Status: Done (approved 2026-12-04; steps 1A to 1D merged)

## Goal

A running, empty store: web app, API and database that start locally, about 30 sample
products in the database, and automated checks in place before any feature is built.

## In scope

- pnpm workspace with `apps/api` and `apps/web`
- Linting, formatting, type checking, tests, hooks and CI
- PostgreSQL with Docker Compose, and a Dockerfile per app
- NestJS skeleton with a health endpoint
- Catalog tables, first migration and seed data
- Next.js skeleton with the design tokens, English and Arabic

## Out of scope

Catalog endpoints, shop pages, cart, checkout, Stripe, login, admin, deployment and
Farfoor. Cart, order, payment and user tables are added by the phases that use them,
so each migration can be reviewed with the code that needs it.

## Design

### Tools

| Topic | Choice |
|---|---|
| Runtime | Node 24, pinned in `.nvmrc` and `package.json` |
| Packages | pnpm 10 workspaces |
| Language | TypeScript 6.0, strict mode (`typescript-eslint` does not support 7 yet) |
| Lint and format | ESLint, Prettier |
| API tests | The runner set up by the NestJS generator, against real PostgreSQL |
| Web tests | Vitest |
| Library versions | Current stable at setup, exact versions locked in the lockfile |

### Layout

```
apps/api/          NestJS
apps/web/          Next.js
scripts/           hook scripts
compose.yaml       local PostgreSQL
.env.example       variable names with dummy values
.github/workflows/ci.yml
.claude/settings.json
```

### Catalog tables

All have an id, `createdAt` and `updatedAt`.

| Entity | Fields | Constraints |
|---|---|---|
| `Product` | `slug`, `nameEn`, `nameAr`, `descriptionEn`, `descriptionAr`, `priceFils`, `isActive` | `slug` unique, `priceFils` above 0 |
| `ProductVariant` | `product`, `sku`, `nameEn`, `nameAr`, `colorHex` (optional), `stock` | `sku` unique, `stock` 0 or more |
| `ProductImage` | `product`, `variant` (optional), `path`, `altEn`, `altAr`, `position` | |
| `Tag` | `type` (recipient, occasion, mood), `slug`, `nameEn`, `nameAr` | `type` and `slug` unique together |
| `GiftWrap` | `slug`, `nameEn`, `nameAr`, `priceFils`, `isActive` | `slug` unique, `priceFils` 0 or more |

`Product` and `Tag` are many-to-many. Every product has at least one variant, so stock
is always on the variant.

### Seed data

- About 30 invented products, each with both languages, one or more variants, an image
  and tags
- Tags: Mom, Friend, Partner, Kid; Birthday, Eid, Wedding, New baby, Thank you,
  Graduation; Cozy night, Party time, Fresh start
- Sample prices from AED 25 to AED 350
- Gift wrap: Confetti paper AED 10, Ribbon box AED 25
- Images: our own simple illustrations, so there are no licensing problems
- Running the seed twice does not create duplicates

### API

- Configuration is validated at startup; a missing variable stops the app with a clear
  message
- `GET /health` reports whether the API can reach the database

### Web

- Routes `/en` and `/ar`, setting `lang` and `dir`
- Playful Pop colors and fonts defined once in the theme
- One placeholder page with the header and a language switch

## Risks and security

| Risk | Response |
|---|---|
| Library versions that do not work together | Prove the setup runs before adding to it |
| Secrets committed by mistake | `.gitignore`, `.env.example`, permission rules |
| Permission rules do not stop every way of reading a file | Keep no real secrets in the project beyond local development values |
| Hooks behave differently on Windows and CI | Hook scripts written in Node |
| Line endings differ between Windows and Linux | `.gitattributes` |
| Awkward or wrong Arabic text | Human review of all Arabic seed and interface text |
| Database reachable from the network | Bind PostgreSQL to `127.0.0.1` only |

## Tests

- Startup fails when a required variable is missing
- `GET /health` succeeds with the database and fails without it
- The migration applies to an empty database and can be reverted
- The database rejects negative stock and duplicate slugs
- Seeding twice gives the same row counts
- Every seeded product has both languages and at least one variant
- `/en` renders left to right and `/ar` right to left

## Steps

One branch and review per step, in this order. Checks come first so that later steps are
covered by them.

### 1A. Workspace and guardrails (`chore/workspace`)
- Workspace, TypeScript, ESLint, Prettier, `.gitattributes`, `.nvmrc`, `.env.example`
- `.claude/settings.json`: block reading and editing real `.env` files; format and lint
  files after edits
- CI: install, lint, format check, typecheck, test, build

Done when: all commands pass locally and in CI, and a deliberate lint error makes CI fail.

Verified (2026-12-04): CI passed on the pull request, and failed at `pnpm lint` on commit
`ceec297`, which added a deliberate error.

### Checks for every new app (1B and 1D)
The root commands skip an app that lacks a script, and a config file inside an app
replaces the root one. So each new app must:
- define `typecheck`, `test` and `build` scripts, including any end-to-end tests
- extend the root ESLint config, or have none of its own; no Prettier config of its own
- list generated files in `.prettierignore`

### 1B. API and database (`feat/api-skeleton`)
- NestJS app, validated configuration, health endpoint, Dockerfile
- Docker Compose PostgreSQL, MikroORM connection
- PostgreSQL service in CI
- CI builds the API Docker image (added at review; do the same for the web image in 1D)

Done when: the API starts against the local database and its tests pass.

### 1C. Catalog data (`feat/catalog-data`)
- Entities, first migration, seed data and illustrations

Done when: one command sets up a fresh database with the sample catalog, and the data
tests pass.

Notes from building it:
- The one command is `pnpm db:setup`.
- Entities use MikroORM's `defineEntity`. Migrations are listed in
  `migrations/index.ts`.
- The product-tag join table is its own entity, so it can be indexed by tag.
- Images are in `apps/web/public/images/products/`, ready for step 1D.
- Seeding again puts sample rows, including stock, back to their sample values.
- The database does not check that a product has a variant, or that an image's variant
  belongs to the same product. Admin editing (phase 5) must.

### 1D. Web skeleton (`feat/web-skeleton`)
- Next.js, Tailwind theme, fonts, `/en` and `/ar`, placeholder page, Dockerfile

Done when: both languages render correctly on desktop and phone widths, checked by the
human.

Notes from building it:
- Language routes and translations use Next.js itself, with no translation library
  (ADR 0010).
- The page shows no navigation or cart yet, because there is nowhere for them to lead.
- Language switching keeps the path. It does not yet keep a query string; phase 2 filters
  must.
- `pnpm test:smoke` checks the built app, and CI runs it and builds both images.
- Builds download the fonts from Google, so a network failure there fails the build.

Known limits, to handle in phase 2:
- A 404 page has the right status, but its HTML is empty until JavaScript runs.
- The 404 page keeps the home page's tab title.
- There is no translated error page yet.

### At the end
Add the real commands to `CLAUDE.md`, update its current state, update
`docs/architecture.md`, and add any new ADRs.

## Needed from the human

- [ ] Approve this plan
- [ ] Allow the first commit of the current documents on `main`
- [ ] Create a GitHub repository (CI and pull requests cannot be verified without it)
- [ ] Start Docker Desktop before step 1B
- [ ] Review the Arabic text

## Open questions

- Are the sample prices and the illustration approach acceptable?
- Should the GitHub repository be public from the start?
