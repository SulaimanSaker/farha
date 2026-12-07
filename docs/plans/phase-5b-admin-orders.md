# Plan: Step 5B, orders in the dashboard

Status: Complete (2026-12-06): built and merged

Part of [phase 5](phase-5-admin.md). Branch: `feat/admin-orders`. Done when: you can
deliver one order and cancel another.

## Goal

An admin can see every order, move a paid order to Delivered, and cancel an order with
the money sent back. A visitor can look at the same pages as `DEMO` and sees no personal
data.

## In scope

- `GET /admin/orders` and `/admin/orders/:number`, with masking for `DEMO`
- `POST /admin/orders/:number/advance` and `/cancel`, `ADMIN` only
- Pages: order list and one order, in English and Arabic, on phone and desktop, with a
  keyboard and without JavaScript
- "Orders" in the menu
- The shopper's order page shows Packed, Shipped and Delivered; its refund texts become
  neutral

## Out of scope

Products and stock (5C), figures (5D), cancelling a shipped or delivered order, a manual
refund, a refund of part of a payment, sending emails, an audit log, searching by name or
email.

## Design

### Order list

`/[lang]/admin/orders`: number, date, customer, total, status, payment. 20 to a page, newest
first. The page number and the filter are in the address, so Back and reload work.

- **Filter:** All, Placed, Packed, Shipped, Delivered, Cancelled, and **Needs a person**.
  The last is not in the phase plan; without it a marked order on page 3 is easy to miss.
- **Search:** by order number only. A part of a number is enough, in any case. Never by
  name, email or address, so that the search cannot be used to guess what `DEMO` does not
  see.
- **Marked:** a payment that does not match the order, and a refund still to be sent. The
  mark has words, not only a color.
- An order older than 30 days has lost its names (phase 3). The list says "Details
  erased" there.

### One order

`/[lang]/admin/orders/[number]`: status and payment in words, the customer (sender,
email, recipient, emirate, address), each gift with its variant, wrap, card message and
price, and the total. Below: the actions.

### Next step

Placed → Packed → Shipped → Delivered. One button, named for the step it makes ("Mark as
packed"). Delivered has none.

- The request carries the status the page showed (`from`). The API locks the order, and
  moves it only if it is still in that status. Otherwise it answers `ORDER_CHANGED` (409),
  and the page shows the order as it is now. Two presses on the same page move one step.
- Placed → Packed needs `paymentStatus: paid`. An unpaid order answers `ORDER_NOT_PAID`
  (409), and the button is not shown.
- Cancelled orders do not move.

### Cancel

For a placed or packed order. In the page it is a `<details>` block that says what will
happen (stock returned, and "the whole payment of AED x will be refunded" when money came
in), with one button to confirm. It works with the keyboard and without JavaScript.

The API does this, in order:

1. **An open payment page is closed first** (ADR 0014), outside any transaction, with the
   same code the hold task uses. If Stripe cannot be reached, it answers
   `PAYMENT_UNAVAILABLE` (503) and nothing changes. If the page turns out to have been
   paid, the order is now a paid one, and goes on to step 2.
2. **One transaction:** lock the order, check again that it is placed or packed, return
   the stock with the existing `cancelOrder`, and set the order's payment to `refund_due`
   if it is `paid` or `mismatch`. A payment that is still `open` here (a page made in
   between) rolls the transaction back and answers `ORDER_CHANGED`.
3. **After it commits:** ask Stripe for the refund, with the existing `tryRefund`. If that
   fails, the order stays cancelled with the refund due, and the task that already
   retries refunds every minute sends it. The page says "Cancelled. The refund has not
   gone through yet and will be tried again."

This reuses the phase 4 refund path, so a refund is sent once whichever of the cancel
button, the webhook or the task gets there first. It also settles a payment that does
not match: its whole amount is refunded.

Cancelling an order that is already cancelled answers `ORDER_CHANGED`.

### Masking for `DEMO`

The API does it, in one function used by both endpoints, so that the real value is never
in the answer.

| Field | `DEMO` gets |
|---|---|
| Sender's name, recipient's name, email | The first letter and `•••` (same length for every value) |
| Address, card messages | Nothing (`null`), and `masked: true` on the response |
| Everything else | As it is |

The first letter is the first character as a reader sees it (`Intl.Segmenter`), so Arabic
and emoji are not cut in half. The page shows "Hidden in the demo" where the value is
`null`. The dashboard hides the action buttons for `DEMO` and says why. The API refuses
the writes anyway (5A).

### Guard change

The 5A guard finds the staff account but does not pass it on. It now puts the account's
role on the request, and a small `@Staff()` decorator reads it, so the controller needs no
second lookup. No change to what the guard allows.

### Shopper pages

- The order page shows the status once it is packed, shipped or delivered.
- The money line puts a refund before "We received your payment", or a cancelled and
  refunded order would say it was paid.
- The refund texts no longer say the payment came late: "This order was cancelled. Your
  payment will be refunded in full" and "...has been refunded in full, which can take a few
  days to show." The tracking page already shows the status, so it only gets the neutral
  refund text.
- Both texts in English and Arabic.

### Data

No new table, no migration. The status of an order only moves forward, so nothing
remembers when. Times of packing and shipping would be an audit log, which is out of
scope.

### API

| Endpoint | Role | Answers |
|---|---|---|
| `GET /admin/orders?status&search&page` | both | `{ items, total, page, pageSize }` |
| `GET /admin/orders/:number` | both | The order, as above |
| `POST /admin/orders/:number/advance` `{ from }` | `ADMIN` | The order |
| `POST /admin/orders/:number/cancel` | `ADMIN` | The order, and whether the refund went through |

Inputs are checked by DTOs that reject unknown fields. `page` is at least 1 and at most
a set limit. An unknown number answers `ORDER_NOT_FOUND` (404). The 5A route-walk test
covers the new addresses without being changed.

Pages post to the web server and call the API from there (ADR 0013), so the forms work
without JavaScript.

### Web

New: the two pages, a list and a detail component, server actions `advanceOrder` and
`cancelOrder`, and `api/admin-orders.ts` with the response types. Changed: the admin menu
(Orders), the dictionaries, and the shopper order page. Both pages use the existing
`AdminShell`, `LoadError` and `noindex`.

## Risks and security

| Risk | Response |
|---|---|
| `DEMO` sees names, emails or addresses | Masked in the API; a test searches the whole answer for the real values |
| `DEMO` moves or cancels an order | The guard refuses; a test for each write |
| Two admins act at once | Order locked; `from` checked; stock moves by amounts under the same lock as checkout |
| Stock returned twice | `stockReleasedAt` and the lock; a test of two cancels at once |
| Refund sent twice | One refund path with a state check; Stripe's refund also succeeds if repeated |
| Cancelling while the shopper pays | The page is closed first; a payment that wins the race is refunded |
| Stripe down while cancelling | Open page: nothing changes. Refund: cancelled, retried by the task |
| Search used to guess hidden data | Number only |
| A card message with markup | Shown as text by React, never as HTML |
| Personal data in logs | Nothing of an order's customer is logged; logs and the database log are read |

## Tests

API, against real PostgreSQL and the Stripe stand-in:

- List: pages of 20, newest first, each filter, search by part of a number, marked orders
- No session, a wrong one and an expired one refused on each new address (route walk)
- `DEMO`: every write refused and nothing changed; every answer masked, checked by
  looking for the real name, email, address and card message in the whole body, for the
  list and the order, in both languages
- Next step: each step in turn; unpaid not packed; a wrong `from` is refused; two presses
  at once move one step; cancelled and delivered orders do not move
- Cancel: unpaid without a page returns stock once; paid is refunded once and ends
  `refunded`; a placed and a packed order both work; shipped is refused; two cancels at
  once return stock once; an open page is closed before the order is changed; Stripe
  unreachable changes nothing; a page paid while it is being closed ends refunded; a
  payment that does not match is refunded; a failed refund stays due and the task sends it
- Each safeguard above is removed once, and its test seen to fail

Unit: the mask (Arabic, emoji, empty, one letter); which statuses may move.

Web: component tests of list, order and the actions; the shopper texts in both languages.

Browser: pay for an order through the stand-in, log in, find it by number, move it to
Delivered; cancel another and see it refunded. Both languages, keyboard, no JavaScript,
a 320px screen, and `DEMO` without buttons.

By hand (yours): a test payment cancelled from the dashboard, and the refund seen in
Stripe.

## Steps

1. API: guard passes the role; mask; list and order endpoints; tests
2. API: next step and cancel; tests, each safeguard seen to fail
3. Web: pages, actions, menu, dictionaries in both languages; tests
4. Shopper pages and texts
5. Browser tests; every check; AI review; `docs/architecture.md`, `CLAUDE.md`, review log

Then I stop for your review.

## Decided at approval

All four recommendations were approved:

1. Cancelling an order that has an open page or a payment is refused (503) when the API
   has no Stripe keys.
2. The "Needs a person" filter is added.
3. `DEMO` does not see the action buttons, and a note says why.
4. Masked names are the first letter and `•••`.

## Differences found while building

- The cancel answer has no field of its own for the refund: `payment` says `refunded` or
  `refunding`, and the page words it from that.
- If Stripe answers but will not close an open payment page, the cancel is refused with
  `PAYMENT_UNAVAILABLE` too, because someone may still be paying on it.
- The web server turns every 5xx answer into one `UNAVAILABLE`, so a refused cancel because
  Stripe was down shows the general "We could not finish that. Please look at the order and
  try again." The API's own code is tested.
- A search with anything but letters, digits and a dash (`%` and `_` too) answers no orders,
  instead of being used as a pattern.
