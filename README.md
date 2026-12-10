# Farha (فرحة)

A gift store in Arabic and English: find a gift, wrap it, add a card message, pay and track
it. It is a portfolio project, built with AI and reviewed by a person at every step.

It runs on your own computer. It is not online yet and takes **test payments only**. The
gifts are samples, and the orders you can fill the dashboard with are invented.

![The home page in English](docs/screenshots/home-en.png)

![The home page in Arabic, read from right to left](docs/screenshots/home-ar.png)

## What it does

**For shoppers**

- Browse by person, occasion, mood and price, with search in both languages
- Choose a variant and a gift wrap, write a card message, and collect gifts in a gift box
- Check out as a guest; the stock is held while you pay
- Pay on Stripe's page, then track the order with its number and your email

**For staff**

- A dashboard with the last 7 days of sales, best sellers and gifts running low
- Orders: move one along to Delivered, or cancel it and refund it
- Products and stock: add, edit, show and hide
- A demo login that can look at everything and change nothing, with personal details masked

**In progress:** Farfoor (فرفور), a gift-finding chatbot. Its chat page suggests gifts from
the shop, and it writes card messages on a gift's page. **Planned:** deployment to AWS.

![A gift's page](docs/screenshots/product-en.png)

![The dashboard, as a demo visitor sees it](docs/screenshots/dashboard-en.png)

## Rules the code keeps

| Rule | How |
|---|---|
| No overselling | Stock is taken when the order is placed, and released once if it is not paid for |
| The server sets every price | Charges come from the database's prices, never from the browser |
| Money is exact | AED stored as whole fils in integers, never floating point |
| A payment counts once | Stripe's messages are signature-checked and safe to receive twice |
| The demo cannot write | The server refuses every change from it, whatever the page shows |
| Personal details do not linger | Erased from orders after 30 days, and kept out of the logs |

## Architecture

```
Browser ── Next.js (apps/web) ── NestJS (apps/api) ── PostgreSQL
                                        │
                                        └── Stripe (test mode)
```

Pages are rendered on the server, and forms post to it; the browser never calls the API.
Stripe's messages are the one thing that reaches the API from outside.

| Where | What |
|---|---|
| [`apps/web`](apps/web) | Next.js, Tailwind CSS, both languages and directions |
| [`apps/api`](apps/api) | NestJS, MikroORM, migrations and sample data |
| [`docs/architecture.md`](docs/architecture.md) | Endpoints, pages and how they behave |
| [`docs/adr/`](docs/adr/README.md) | Why the main decisions were made |
| [`docs/plans/`](docs/plans) | The plan for each phase, written before its code |

## Run it

You need Node 24, pnpm 10 and Docker.

```sh
cp .env.example .env    # then set your own local values if you like
pnpm install
pnpm db:setup           # starts PostgreSQL, migrates it and writes the sample gifts
pnpm dev:api            # in one terminal, on port 3001
pnpm dev:web            # in another, on port 3000
```

Open <http://localhost:3000>. For the dashboard, press **Look around** at
<http://localhost:3000/en/admin/login>.

Optional:

```sh
pnpm --filter @farha/api db:seed-orders    # about 40 invented orders, for the dashboard
pnpm --filter @farha/api admin:create      # an account that can change things
```

### Test payments

Without Stripe keys the shop works and orders cannot be paid. To turn payment on:

1. Pass Stripe's messages to your computer with its command line tool, and leave it
   running. It prints a signing secret:

   ```sh
   stripe listen --events checkout.session.completed,checkout.session.expired --forward-to localhost:3001/payments/webhook
   ```

2. In `.env`, set **both** `STRIPE_SECRET_KEY`, your own **test** key, and
   `STRIPE_WEBHOOK_SECRET`, that signing secret. Remove the `#` before each. The API does
   not start with only one of them, or with a live key.
3. Stop `pnpm dev:api` and start it again, so that it reads them.
4. Pay with the test card `4242 4242 4242 4242`, any later date and any security code.

## Tests

| Command | Covers |
|---|---|
| `pnpm check` | Lint, format, types and unit tests |
| `pnpm test` | All tests but the browser ones; the API's use a real PostgreSQL database |
| `pnpm build && pnpm test:smoke` | The built web app |
| `pnpm test:e2e` | Shopping, paying and the dashboard in Chrome, with automated accessibility checks |

The browser tests need a build, the database and an installed Chrome. They use a database of
their own and a stand-in for Stripe. CI runs all of this on every pull request.

Automated accessibility checks find only some problems, so keyboard use, focus and
right-to-left layout have tests of their own too.

## How it is built with AI

AI writes much of the code. A person decides what is built and what is merged.

| Step | What happens |
|---|---|
| Plan | The AI drafts a plan; a person approves it before any code |
| Build | One small branch, following the written [standards](.claude/rules) |
| Verify | Lint, types, tests and build must pass |
| AI review | A separate [reviewer agent](.claude/agents/code-reviewer.md) reads the change |
| Human review | A person reads the pull request, and only a person merges |

Instructions guide an AI but do not guarantee what it does, so what must not happen is also
checked by tools: a hook that formats and lints each AI edit, rules that stop the AI's file
tools reading `.env` files, and CI.

The most useful page here may be the [AI review log](docs/ai-review-log.md): real mistakes
found in the AI's work, how each was caught, and what changed afterwards. Several are tests
that passed while the thing they guarded was broken.

The full process is in [`docs/workflow.md`](docs/workflow.md).
