# Plan: Phase 5, login and admin dashboard

Status: Built (2026-12-06): steps 5A to 5C merged, 5D waiting for review

## Goal

Staff can log in, see how the shop is doing, move orders along and manage products.
Visitors can look around the same dashboard without changing anything or seeing who
ordered.

## In scope

- Staff login with two roles, `ADMIN` and `DEMO` (ADR 0006)
- Orders: list, details, next step, cancel
- Products: list, add, change, hide; stock
- Overview: sales, orders, top gifts and gifts running low
- English and Arabic, phone and desktop, with keyboard and without JavaScript

## Out of scope

Managing staff accounts in the dashboard, password reset, two-step login, uploading
pictures, editing gift wraps and tags, deleting products or variants, an audit log,
emails, live payments, deployment (phase 6) and Farfoor.

## Design

The pages follow the admin mockup: a menu with Overview, Orders and Products, the same
brand but calmer. The mockup is in English and shows dollars; the pages are in both
languages, as the project rules say, and show AED. They live under `/[lang]/admin`, are
kept out of search engines and are never cached.

### Logging in

- `ADMIN` logs in with email and password. You create the account with a command on your
  computer or the server, and type the password there. There is no default account.
- `DEMO` enters with one button, "Look around", with no password to publish.
- Passwords are stored as `scrypt` hashes (built into Node, no new package), with the
  settings OWASP advises, checked when this is built. At least 12 characters.
- A session is a random token in a cookie (`HttpOnly`, `SameSite=Strict`, `Secure` in
  production). The database keeps only its hash. It ends after 8 hours, or at logout.
- 5 login tries a minute for each visitor. A wrong email and a wrong password get the
  same answer and take the same time.

### Who may do what

One check in front of every `/admin` address: without a session, refuse; with `DEMO`,
refuse anything that is not reading. New addresses are covered without being listed, and
a test walks all of them.

`DEMO` gets masked data from the API itself, so the real values never reach the page:

| Field | `DEMO` sees |
|---|---|
| Sender's and recipient's names | First letter only |
| Email | First letter only |
| Address and card messages | Hidden |
| Order number, emirate, gifts, totals, statuses | As they are |

Orders are searched by number only, so a search cannot be used to guess hidden values.

### Orders

- The list shows number, date, customer, total, status and payment, 20 to a page, with a
  filter by status. Orders that need a person (a payment that does not match, a refund
  still to be sent) are marked.
- **Next step:** Placed → Packed → Shipped → Delivered. An unpaid order cannot be packed
  (decided in phase 4). The request says which status it saw, so two presses move one
  step.
- **Cancel:** for a placed or packed order, after a confirmation. The
  stock is returned once. If money came in, the whole payment is refunded. If a payment
  page is open, it is closed first, as ADR 0014 requires; if Stripe cannot be reached,
  nothing changes. This also settles a payment that does not match.
- The shopper's order and tracking pages show the new status. Their refund texts, which
  now say the payment came too late, are made neutral.

### Products

- Add and change: names and descriptions in both languages, price in AED, tags, and
  variants (names, color, SKU, stock). A product has at least one variant.
- The address (slug) is made from the English name once and never changes.
- A new product starts hidden. Products are hidden, never deleted.
- **Stock is changed by adding or removing a number**, never by writing a new total, so a
  checkout made meanwhile is not overwritten. It cannot go below zero.
- Prices are typed in AED and turned into fils without floating point. Orders keep the
  price they were made with.
- Pictures cannot be uploaded yet. A new product shows a plain placeholder.
- Search text is kept up to date, as phase 2 requires.
- Running the seed command again puts the sample products back, undoing changes made to
  them here.

### Overview

- The last 7 days in UAE time: sales, number of paid orders, average order, and daily
  sales as bars with a table of the same figures. No chart package.
- Top gifts by quantity sold, and variants with 5 or fewer left.
- Refunded and unpaid orders are not counted as sales.
- Invented sample orders with made-up names, written by a separate command, so that
  the demo is not empty.

### Data

| Table | Holds |
|---|---|
| `staff_user` | Email, password hash, role |
| `staff_session` | Token hash, user, expiry |

Expired sessions are deleted by a task.

### API

| Endpoint | Does |
|---|---|
| `POST /auth/login`, `/auth/demo`, `/auth/logout` | Starts and ends a session |
| `GET /auth/me` | Who is logged in, and the role |
| `GET /admin/orders`, `/admin/orders/:number` | The list and one order |
| `POST /admin/orders/:number/advance`, `/cancel` | `ADMIN` only |
| `GET /admin/products`, `/admin/products/:slug` | The list and one product |
| `POST /admin/products`, `PATCH /admin/products/:slug`, `POST .../show` and `.../hide` | `ADMIN` only |
| `POST /admin/products/:slug/variants`, `PATCH .../variants/:sku`, `POST .../variants/:sku/stock` | `ADMIN` only |
| `GET /admin/stats` | The overview |

## Risks and security

| Risk | Response |
|---|---|
| Guessing the password | Long password, slow hash, 5 tries a minute, one answer |
| A stolen session | Cookie scripts cannot read, hashed in the database, 8 hours, logout |
| `DEMO` changing something | Refused by default for all `/admin` writes; tested on each |
| `DEMO` seeing personal data | Masked in the API; no search on it; tested |
| A form sent from another site | Next.js checks the origin; strict cookie |
| The password in the repository or logs | Typed by you into a command; never stored or logged as text |
| Two staff acting at once | Orders move only from the status seen; stock moves by amounts |
| Real details typed by a visitor | Masked for `DEMO`, erased after 30 days |
| One shared login limit | Until phase 6 sets `WEB_BEHIND_PROXY`, all visitors share it, so one person can block logging in |

## Tests

- No session, a wrong one and an expired one are refused on every `/admin` address
- `DEMO` is refused every write, and sees masked data in every answer
- Login: wrong email and wrong password answer alike; limited; logout ends the session
- Next step: an unpaid order is not packed; two presses move one step
- Cancel: stock returned exactly once; a paid order refunded once; an open page closed
  first; a payment arriving meanwhile is refunded
- Stock changes during a checkout lose nothing and never go below zero
- A price typed in AED becomes the exact number of fils
- Sales leave out unpaid and refunded orders
- Browser: each page in both languages, with keyboard and without JavaScript
- By hand: log in, move a paid test order to Delivered, cancel another and see the refund
  in Stripe

## Steps

One branch, AI review and human review per step. Nothing is committed before your review.

| Step | Branch | Builds | Done when |
|---|---|---|---|
| 5A | `feat/admin-login` | Accounts, sessions, roles, login page, empty dashboard, ADR | You can log in as admin and as demo |
| 5B | `feat/admin-orders` | Order list, details, next step, cancel, masking | You can deliver one order and cancel another |
| 5C | `feat/admin-products` | Product list, add, change, hide, stock | A product you add can be bought |
| 5D | `feat/admin-overview` | Figures, chart, lists, sample orders | The overview matches the orders |

At the end: update `CLAUDE.md`, `docs/architecture.md`, the backend plan and this plan.

## Needed from the human

- [x] Approve this plan
- [x] Answer the open questions
- [x] In 5A: create your admin account with the command, and keep the password to
      yourself
- [x] In 5B: a test payment to cancel, and the refund checked in your Stripe dashboard
- [x] Review Arabic text in each step

## Decided at approval

- `DEMO` enters with a "Look around" button. There is no demo password.
- An admin may cancel a placed or packed order. Money that came in is refunded in full.
- The demo gets invented sample orders, written by a separate command.

## Differences found while building

- Products and variants are addressed by their slug and SKU, which never change, instead of
  `:id` and `/admin/variants` (step 5C).
- The overview counts an order on the day it was placed, because an order stores no time of
  payment (step 5D). Sample orders come from two commands, `db:seed-orders` and
  `db:remove-sample-orders`, and are made so that they are safe in a real database.
- Each step's plan has its own list of differences.
