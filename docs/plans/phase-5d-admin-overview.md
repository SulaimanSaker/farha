# Plan: Step 5D, the overview in the dashboard

Status: Complete (2026-12-06): built and merged

Part of [phase 5](phase-5-admin.md). Branch: `feat/admin-overview`. Done when: the
overview matches the orders. This is the last step of phase 5.

## Goal

The dashboard's first page tells an admin, or a visitor looking around, how the shop did in
the last 7 days: what was sold, how many orders, the best gifts, and which gifts are
running out. The numbers come from the same orders that the orders pages show. A separate
command fills a database with invented orders, so that the demo is not empty.

## In scope

- `GET /admin/stats`, for both roles
- The overview page `/[lang]/admin`, in English and Arabic, on phone and desktop, with a
  keyboard and without JavaScript: three figures, daily sales as bars with a table of the
  same numbers, top gifts, and gifts running low
- A command that writes invented sample orders, and one that removes them
- The end-of-phase documents: `CLAUDE.md`, `docs/architecture.md`, the backend plan and
  the phase plan

## Out of scope

A choice of dates, other periods, export, live updates, figures by customer or emirate,
profit and cost, a chart package, a sales figure for a day that has not ended being
corrected later, and emails.

## Design

### What counts as a sale

An order counts when its payment is `paid` and it is not cancelled. So these do not count:

- an unpaid order, or one whose payment page was never paid
- a cancelled order, also while its refund is still due (the order of a payment to be
  refunded keeps `paid` until the money is sent back)
- a refunded order
- a payment that does not match the order (it is not `paid` on the order)

A paid order counts at once, also before it is packed, shipped or delivered. Its sale is
the order's total in fils, wraps included.

### The days

The last 7 days in UAE time (`Asia/Dubai`, which has no summer time): today and the 6 days
before it, oldest first. A day starts at midnight in the UAE. The API works out the 7
dates and the moment the window starts from the clock, and groups the orders in SQL with
`created_at AT TIME ZONE 'Asia/Dubai'`, so that an order made at 23:30 in the UAE is
that day's, whatever the server's clock zone is. A day with no sales is in the answer
with 0, so the chart never has a gap.

An order counts on the day it was **placed**. The order stores no time of payment, and a
payment follows within the 35 minutes of the hold, so only an order placed just before
midnight and paid just after it is counted a day early. Storing the time would need a
migration and a fill for the orders already there (open question 1).

### Figures

- **Sales:** the sum of the totals, in fils, shown as AED.
- **Orders:** how many paid orders.
- **Average order:** sales divided by orders, rounded to a whole fils with integer
  arithmetic only (halves round up), or "—" with no orders. No floating point.

### Daily sales

Seven bars, each as high as that day's sales are to the best day's, with the date under it
(in the language of the page, in UAE time). Under the bars, a table of the same seven days:
date, orders, sales. The bars are for the eyes (`aria-hidden`), the table is the
accessible version and also gives the exact numbers. In Arabic the days run right to left
with the page. No chart package and no JavaScript.

### Top gifts

The 5 products with the most pieces sold in the same 7 days and the same orders. Each shows
its name in the language of the page, the pieces, and a link to its page in the dashboard.
A tie goes to the product with the lower name, so that the order is stable. The name comes
from the order's line, which kept the name from when it was bought.

### Running low

Variants of **shown** products with 5 or fewer left, the same limit as the shop's "few
left" and the products list, fewest first, at most 10, with how many there are in all. Each
shows product, variant, the number left and a link to the product. Hidden products are left
out: a product still being prepared would always be there with 0.

### Needs a person

A line under the figures, "N orders need a person", linking to the orders list with its
"Needs a person" filter, shown only when N is more than 0 (open question 2).

### No personal data

Nothing here holds a name, email, address or card message. Both roles get the same
answer, so there is nothing to mask. `GET` only, so the guard of ADR 0015 covers it
without a change.

### Sample orders

`pnpm --filter @farha/api db:seed-orders` writes about 40 invented orders spread over the
last 14 days, so that the demo has something on every day. It needs the sample catalog
(`db:seed`) and says so if it is not there.

- Names, emails and addresses are made up (`example.invalid` emails, no real person), as
  the database rules require. Products and prices are copied from the catalog, with a wrap
  on some.
- A mix of statuses: placed, packed, shipped and delivered, mostly paid, and a few
  cancelled and refunded. The dates use a fixed pseudo-random sequence, so two runs give
  the same shape.
- **Safe to leave in a real database.** The orders have numbers that start `FR-S4MP1E`, so
  they can be found again; no payment (so cancelling one never asks Stripe, and the minute
  task has no refund to retry); and no link to a variant (so cancelling one never gives
  stock back that was never taken). They are never unpaid and placed, so the task that
  releases holds leaves them alone. The task that erases personal data erases them after
  30 days like any order.
- Running it again deletes the earlier sample orders and writes new ones from today, so the
  last days are never empty. `pnpm --filter @farha/api db:remove-sample-orders` deletes them
  and nothing else. Neither command is part of `db:setup`.

### Data

No new table and no migration. The queries use `created_at`, which is indexed.

### API

| Endpoint | Role | Answers |
|---|---|---|
| `GET /admin/stats?lang` | both | `{ days, totals, topGifts, runningLow, needsPerson }` |

- `days`: 7 of `{ date: 'YYYY-MM-DD', orders, salesFils }`, oldest first.
- `totals`: `{ orders, salesFils, averageFils | null }` over those 7 days.
- `topGifts`: up to 5 of `{ slug, name, quantity }`.
- `runningLow`: `{ total, items: [{ slug, name, sku, variantName, stock }] }`, items at most 10.
- `needsPerson`: a count, with the same meaning as the orders list's filter.

The clock is passed in, so that a test can choose the day. The phase plan's `/admin/stats`
stays as it is.

### Web

New: the overview components (figures, bars and table, two lists), `api/admin-stats.ts`
with the response types, and the texts in both languages. Changed: the overview page, which
shows them instead of "There is nothing here yet", with `LoadError` when the API cannot be
asked. Dates are written with `Intl` in `Asia/Dubai`.

## Risks and security

| Risk | Response |
|---|---|
| A day is wrong near midnight | Dates grouped in SQL in UAE time; tests at 23:59, 00:00 and 00:01 |
| Refunded or unpaid orders are counted | One definition used by every figure; tests of each kind |
| Money in floating point | Sums and the average in integers; the percent of a bar is for drawing only |
| Sample orders in a real shop change stock or ask Stripe | No payment, no variant, never unpaid; tests that cancel one |
| Sample command run twice doubles the orders | Marked by number and replaced each run; a test |
| A slow page with many orders | A window of 7 days on an indexed column, and one answer for the page |
| Names of deleted or renamed products | Names come from the order's lines |
| Chart that only some can read | The table has every number; the bars are decoration |

## Tests

API, against real PostgreSQL:

- No session refused, `DEMO` allowed, a body or extra query refused, `lang` checked
- Window: today is the last day; 7 days; an order made at 23:59 and 00:01 UAE time goes to
  the right days; 7 days ago and tomorrow are left out; a day with no orders is 0
- Counted: paid and placed, packed, shipped and delivered. Not counted: unpaid, cancelled
  with the refund due, refunded, a payment that does not match
- Average: a round number, one that needs rounding up, one that needs rounding down, and
  none (no orders)
- Top gifts: by pieces, 5 at most, a tie settled by name, the order's own name, the
  language, orders that do not count are left out
- Running low: 5 or fewer, shown products only, fewest first, 10 at most with the total,
  6 left is not there, hidden products are not
- Needs a person: the same number as the orders list's filter
- Matches the orders: after the sample command, the days add up to what the orders list
  says for the same orders
- Sample command: writes the orders, with made-up names; twice does not double them; has no
  payment, no variant and never an unpaid placed order; the hold task, the refund task and
  cancelling one in the dashboard leave stock and Stripe alone; the remove command takes
  those and no others; without the catalog it says so
- Each safeguard above is removed once, and its test seen to fail

Unit: the 7 dates and the start of the window from a clock (before and after midnight,
year end), the average, the bar heights, the date labels in both languages.

Web: components for the figures, bars and table, and the lists, in both languages, with
empty states.

Browser: log in and see the overview with its figures, bars, table and lists; pay for an
order and see the sales and the count go up; follow the links to a product and to the
"needs a person" orders; both languages, keyboard, no JavaScript, a 320px screen, and `DEMO`.
These run after the other browser tests, like the product tests.

By hand (yours): run the sample command, open the overview as "Look around", and compare a
day with the orders list.

## Steps

1. API: the window, the figures and the endpoint; tests
2. API: the sample orders command and the remove command; tests
3. Web: the overview, texts in both languages; tests
4. Browser tests; every check; AI review; documents: `docs/architecture.md`, `CLAUDE.md`,
   the backend plan, this phase's plan, and the review log

Then I stop for your review. No new ADR is expected.

## Decided at approval

All three recommendations were approved.

1. **A sale counts on the day the order was placed.** Recommended, because it needs no
   migration and is wrong only for an order placed just before midnight and paid just after
   it. The other way is a new `paid_at` column, with a migration and a fill for old orders.
2. **Show "N orders need a person" with a link.** Recommended: it is one number from a
   query that already exists, and it saves looking through the list. It is not in the phase
   plan. The other way is to leave it out.
3. **Running low lists shown products only.** Recommended, because a product that is being
   prepared has stock 0 and would always be listed. The other way is to list every product.

## Differences found while building

- The remove command takes orders whose number starts `FR-S4MP1E` **and** whose email ends
  `@example.invalid`, so that a real order whose random number happened to start the same
  way is safe. Found by the AI review.
- The bars have only the day of the month under them on a narrow screen, and the weekday too
  from the `sm` width up. With seven names, Arabic labels ran into each other at 320px.
  The table has no minimum width, so that the sales column is not cut off. Both were found by
  looking at a screenshot, which the browser tests now guard.
- Gifts running low show the variant's name always, not only for a product with several
  variants.
- Nothing refuses to run the sample command on the production database. The plan accepts
  sample orders in a real shop, and the remove command takes them out again.
- A body sent with `GET /admin/stats` cannot be tested, because a `GET` has none. The tests
  check a wrong `lang` and extra query keys instead.
