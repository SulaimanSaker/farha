# Farha (فرحة)

A gift e-commerce store with a chatbot named Farfoor (فرفور). Portfolio project.
Arabic (right-to-left) and English. Playful Pop visual style.

## Current state

Phase 1 is complete (`docs/plans/phase-1-foundation.md`).
Phase 2 is complete (`docs/plans/phase-2-catalog.md`): catalog API and home, shop and
product pages.
Phase 3 is complete (`docs/plans/phase-3-cart-checkout.md`): gift box, guest checkout
with a stock hold, and the order page.
Phase 4 is complete (`docs/plans/phase-4-payment-tracking.md`): payment with Stripe in
test mode, and order tracking.
Phase 5 is complete (`docs/plans/phase-5-admin.md`): staff login and the admin dashboard,
with the overview, orders, products and stock, and a read-only demo.
Phase 6 is complete (`docs/plans/phase-6-polish.md`): accessibility checks, a title for each
dashboard page and the README.
Phase 7 is Farfoor (`docs/plans/phase-7-farfoor.md`, approved). Steps 7A, the API, and 7B,
the chat page, are done. Step 7C, card messages, is built and waiting for review; it has been
evaluated against the real model. Deployment comes last, as phase 8
(`docs/plans/phase-8-deployment.md`, draft). Check
the plan before writing code.
The human reviews each step before it is committed. Update this section when a step ends.

## Stack

- `apps/web`: Next.js, Tailwind CSS
- `apps/api`: NestJS, MikroORM
- PostgreSQL, run locally with Docker Compose
- Stripe in test mode
- Production: AWS, one EC2 server (see `docs/adr/0007-single-ec2-docker-compose.md`)
- Chatbot model: `gpt-6-luna`

## Commands

Node 24, pnpm 10 and Docker. First time: copy `.env.example` to `.env`.

| Command | Does |
|---|---|
| `pnpm install` | Install dependencies |
| `pnpm db:up` / `pnpm db:down` | Start or stop local PostgreSQL |
| `pnpm db:setup` | Start the database, migrate it and write the sample catalog |
| `pnpm --filter @farha/api admin:create` | Make an admin account; asks for the password in the terminal |
| `pnpm --filter @farha/api db:seed-orders` | Write about 40 invented orders over the last 14 days for the demo, in place of earlier ones; needs `db:seed` first |
| `pnpm --filter @farha/api db:remove-sample-orders` | Delete those invented orders and no others |
| `pnpm --filter @farha/api farfoor:evaluate` | Ask the real model a set of questions and card messages; needs `OPENAI_API_KEY` and `db:seed`, and costs a little |
| `pnpm --filter @farha/api db:create-migration` | Create a migration after an entity change, then add it to `migrations/index.ts` |
| `node scripts/make-product-illustrations.mjs` | Redraw the sample product images |
| `pnpm dev:api` | Run the API with reload, on port 3001 (`/health`, `/products`, `/tags`, `/gift-wraps`, `/cart`, `/checkout`, `/orders/:number`, `/orders/:number/pay`, `/orders/:number/payment-check`, `/orders/track`, `/orders/latest`, `/payments/webhook`, `/auth/login`, `/auth/demo`, `/auth/logout`, `/auth/me`, `/admin/orders`, `/admin/orders/:number`, `/admin/orders/:number/advance`, `/admin/orders/:number/cancel`, `/admin/products`, `/admin/products/:slug`, `/admin/products/:slug/show`, `/admin/products/:slug/hide`, `/admin/products/:slug/variants`, `/admin/products/:slug/variants/:sku`, `/admin/products/:slug/variants/:sku/stock`, `/admin/stats`, `/farfoor/messages`, `/farfoor/card-message`) |
| `pnpm dev:web` | Run the web app with reload, on port 3000 (catalog pages need `pnpm dev:api`) |
| `pnpm lint` | ESLint, warnings fail |
| `pnpm format` / `pnpm format:check` | Write or check Prettier formatting |
| `pnpm typecheck` | Type check |
| `pnpm check` | Quick check while editing: lint, format, types, unit tests |
| `pnpm test` | All tests but the browser ones (the database must be running) |
| `pnpm build` | Build the apps |
| `pnpm test:smoke` | Test the built web app (run `pnpm build` first) |
| `pnpm test:e2e` | Browser tests of web and API in installed Chrome (needs `pnpm build` and `pnpm db:up`; they use a database of their own) |

CI runs the same checks. A hook formats and lints each file after an AI edit.
Which to run when: `docs/workflow.md`.

## Rules that always apply

- Follow `docs/workflow.md`. Plan first, and wait for human approval before writing code.
- Do not commit, push or merge unless asked. Only the human merges.
- Farfoor does only what `docs/plans/phase-7-farfoor.md` says. Ask before giving it more.
- Money is AED, stored as whole fils in integers. Never use floating point for money.
- The server calculates every price and total. Never trust a price from the client.
- All user-facing text exists in English and Arabic.
- Never commit secrets. Add each new variable to `.env.example` with a dummy value.
- Do not claim that something works unless you ran it. Report failures and skipped steps.
- Record important decisions as ADRs (use the `new-adr` skill). Do not edit an accepted
  ADR's decision; write a new one that supersedes it.

## Where things are

- Coding standards: `.claude/rules/` (loaded automatically for matching files)
- Architecture: `docs/architecture.md`
- Plans: `docs/plans/`
- Decisions: `docs/adr/`
- AI mistakes and how they were caught: `docs/ai-review-log.md`
- Skills: `.claude/skills/`; reviewer agent: `.claude/agents/code-reviewer.md`
