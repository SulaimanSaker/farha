# Plan: Phase 3, gift box and guest checkout

Status: Complete (2026-12-05): steps 3A to 3D built

## Goal

A visitor can add gifts to a gift box with wrapping and a card message, and place an
order as a guest. The stock is held for them. Paying comes in phase 4.

## In scope

- Gift box (the cart): add, change, remove; wrap and card message per gift
- Checkout form and order creation with a temporary stock hold (ADR 0009)
- Releasing holds that expire
- A confirmation page
- English and Arabic, phone and desktop, with and without JavaScript

## Out of scope

Stripe and order tracking (phase 4), emails, delivery fees, VAT, accounts, discount
codes, admin (phase 5), and Farfoor, including "Ask Farfoor to write it" from the mockup.

**After this phase an order cannot be paid.** It holds stock, then expires. The
confirmation page says that payment is not available yet.

## Design

### How the browser changes data

ADR 0011 left this open. The browser sends forms to the web app (Next.js server
actions), and the web server calls the API. The browser still never calls the API: no
CORS, the forms work without JavaScript, and Next.js checks that a form came from our own
site. Recorded as an ADR in step 3B.

### Whose gift box is it

- A random 256-bit token in a cookie (`HttpOnly`, `SameSite=Lax`, `Secure` in production),
  kept 30 days. The web server passes it to the API in a header, never in an address.
- The database stores only a hash of the token.
- A gift box and its order are visible only with that token.
- A task in the API deletes expired boxes, with their lines and card messages (3C).
  Deleting a box never deletes its order.

### Data

| Table | Holds |
|---|---|
| `cart` | Token hash, expiry, the order it became |
| `cart_item` | Cart, variant, quantity, wrap (optional), card message (optional) |
| `order` | Order number, sender name and email, recipient name, emirate and address, language, total, order status, payment status, hold expiry, when stock was released |
| `order_item` | Copies of names, variant, wrap, prices and message at the time of ordering; quantity |

- Money is whole fils. Prices are always read from the database, never from the browser.
- Wrap is charged for each unit, as in the mockup: (gift + wrap) × quantity.
- Adding the same variant, wrap and message again raises the quantity.
- At most 10 of one line and 20 lines. Card message at most 120 characters.
- Order numbers are random, so they cannot be guessed or counted.

### API

| Endpoint | Does |
|---|---|
| `GET /gift-wraps` | The wraps and their prices |
| `GET /cart` | The gift box with current prices and totals |
| `POST /cart/items` | Adds a gift; creates the box the first time |
| `PATCH`, `DELETE /cart/items/:id` | Changes quantity, or removes |
| `POST /checkout` | Creates the order from the box and holds the stock |
| `GET /orders/:number` | The order, only for the box that created it |

### Checkout, in one transaction

1. Lock the gift box, then its variants in a fixed order.
2. Check that each gift is still sold and in stock. If not, say which, and change nothing.
3. Compare the total with the one the shopper saw. If prices changed, show the new total
   and ask again. The server's price is the only one used.
4. Reduce stock, create the order and its items, and mark the box as ordered.

Sending the form twice returns the same order, not a second one.

### Stock hold

- Held for **35 minutes**. Stripe pages must stay open at least 30 minutes, so the hold
  has to outlast that in phase 4.
- A task in the API runs every minute, cancels unpaid orders past their hold and returns
  the stock. Each release happens exactly once, even if two tasks run at the same time.
- Adding to the gift box holds nothing.
- **Seeding:** when the database has orders, seeding leaves stock as it is, so it cannot
  break a hold.

### Pages

| Page | Content |
|---|---|
| Product page | Wrap choice, card message with a live preview, quantity, "Add to gift box" |
| Header | "Gift box" with the number of gifts |
| `/[lang]/gift-box` | Gifts, wrap, message, quantity, remove, total |
| `/[lang]/checkout` | Your name and email; recipient name, emirate and address; summary |
| `/[lang]/orders/[number]` | Order number, items, total, how long the stock is held |

Changing language keeps the gift box. Empty, error and sold-out states are shown in both
languages. Problems in the form are shown next to the field.

### Personal data

- Collected: sender name and email, recipient name, emirate and address. No phone number.
- The checkout page says this is a demo and asks not to enter real details.
- Names, emails, addresses and card messages of orders older than 30 days are erased (3C).
- Personal data is never written to logs or put in an address.

### New dependency

| Package | For |
|---|---|
| `@nestjs/throttler` 6.8.0 (supports NestJS 12) | Rate limiting checkout and cart changes |

Requests reach the API from the web server, so the web server passes on the visitor's
address, and the API trusts it only from the web server.

## Risks and security

| Risk | Response |
|---|---|
| Two people buy the last item | Row locks in one transaction; a test that races them |
| Stock released twice, or never | Release marked in the same transaction; tests; a task, not a request, does it |
| Price or total changed in the browser | The server ignores them |
| Reading someone else's gift box or order | Token required; a wrong one answers like a missing order |
| Forged form from another site | Server action origin check; `SameSite` cookie |
| Bots holding all the stock | Rate limits, quantity limits, 35-minute expiry |
| Script in a card message | Shown as text only; length limit; control characters removed |
| Real personal details left in a demo | Notice, minimum fields, erasure after 30 days |
| Browser tests using up your local stock | Browser tests get their own database, made and seeded for each run |
| API down | The header shows no count; pages stay usable; forms say what failed and keep the input |

## Tests

- Totals, wrap pricing, quantity limits; client prices ignored
- Two checkouts racing for the last item: exactly one succeeds
- A double submit makes one order
- A hold is released once, only when expired, with stock restored exactly
- Another token cannot read or change a box or order
- Seeding with open orders leaves stock alone
- Browser: add with wrap and message, change, remove, check out, in both languages, with
  keyboard and without JavaScript
- Old personal data, card messages included, is erased; logs hold none
- Expired boxes are deleted with their lines; other boxes and every order stay

## Steps

One branch, AI review and human review per step. Nothing is committed before your review.

| Step | Branch | Builds | Done when |
|---|---|---|---|
| 3A | `feat/cart-api` | Gift box tables, wraps and cart endpoints, rate limits | API tests pass |
| 3B | `feat/gift-box` | Add from the product page, header count, gift box page, test database, ADR | You can fill a box in both languages |
| 3C | `feat/checkout-api` | Orders, stock hold, release task, seed protection, erasure, expired box cleanup | Race, release and cleanup tests pass |
| 3D | `feat/checkout-pages` | Checkout and confirmation pages | You can place an order in both languages |

The `cart` table's link to its order is added by 3C's migration, since orders arrive then.

## Settled while building 3A

- Adding or raising a line is refused when the gift is no longer sold, is sold out, or
  the box would ask for more of it than is in stock. Lowering is always allowed. Nothing
  is held, so checkout still checks again. The same applies to a wrap no longer sold.
- For 3B: `PATCH` can answer 404 `GIFT_NOT_FOUND` or `WRAP_NOT_FOUND` for a line that is
  still there. Only `CART_ITEM_NOT_FOUND` means the line is gone. Show a card message in
  its own `dir="auto"` element, since it may hold direction-changing characters.
- `PATCH` changes the quantity only. To change a wrap or message, remove the line and add
  it again.
- The API makes the token and returns it in the `x-cart-token` header when it makes a box.
  A token sent by a client is never adopted.
- A box expires 30 days after it was made. Changing it does not extend that. Expired
  boxes stay in the database until 3C's cleanup.
- Cart changes are limited to 60 a minute per visitor and route. `TRUSTED_PROXIES` says
  whose forwarded address is believed (default: this computer).
- For 3B: the web server must pass on only the visitor address it can vouch for, not
  whatever `X-Forwarded-For` a browser sent.
- For 3C: database error messages include query values, so what the API logs must be
  cleaned before orders hold personal details. Card messages are included.
- For phase 5: deleting a variant removes it from gift boxes without telling the shopper.
- For phase 6: in Docker the web server is not this computer. Without `TRUSTED_PROXIES`,
  all visitors would share one limit.

## Settled while building 3B

- The cart's `variantName` is null for a gift with one variant, so that the box names an
  option only where there was a choice.
- Quantity is a list from 1 to 10 with an "Update" button, not the mockup's plus and
  minus buttons, which would not work without JavaScript.
- The add button shows no total: only the server works out totals.
- A wrap or message is changed by removing the line and adding it again.
- With JavaScript off and the API down, the page shows its load error and what was typed
  stays only in the browser's history, not in the form.
- When the web server gets no answer to a change, it cannot know whether it happened, so
  it asks the shopper to check the box before trying again.
- `WEB_BEHIND_PROXY` says whether the web server may pass on a visitor's address.
- Below 640px the header shows the gift box as a picture with the number on it, and
  below 360px the brand in one script only.
- For 3D: keep `logging.serverFunctions` off, or "next dev" prints what forms hold.
- For 3D: the box page says checkout is not available yet. Replace that with the way to
  checkout.
- For phase 6: set `WEB_BEHIND_PROXY=true` behind Caddy, and keep the web server
  unreachable from outside it.

## Settled while building 3C

- Checkout closes the box. The next gift starts a new box with a new token, so a browser
  that stores it can no longer open the earlier order.
- `POST /checkout` takes the total the shopper saw as `expectedTotalFils`.
- The emirate is erased with the address.
- No answer holds names, emails or addresses.
- Checkout starts the box's 30 days again, so that its order can be read for as long as
  the order keeps its personal data, however old the box was. Other changes still do not
  extend a box.
- The local database does not log failed statements or error details, which hold values.
- Checkout is limited to 20 a minute per visitor.
- The tasks run on a timer inside the API, first one minute after it starts.
- Unplanned errors are logged without their messages.
- Once there is any order, also a cancelled one, seeding keeps the stock of existing
  variants.
- For 3D: show the `lines` of `CART_NOT_AVAILABLE` and the new total of `TOTAL_CHANGED`.
  The web server must not log what the checkout form holds. Save the cookie again at
  checkout, so that it lasts as long as the box does.
- For phase 6: production PostgreSQL needs the same logging settings as `compose.yaml`.
- For phase 4: a payment must lock the order row before marking it paid, and the open
  question of a payment that arrives after the release still needs an answer.

## Settled while building 3D

- The browser's own form checks are off, so that every message is in the page's language
  and next to its field. The API checks everything.
- The checkout fields ask the browser not to fill them in, since a demo should hold no
  real details.
- The gift box offers checkout only when every line can be ordered.
- The order page gives the end of the hold as a time of day, in UAE time.
- It also says that the order can be seen only in this browser, until a new gift is added.
- The browser tests run the web app as behind a proxy, so that each can be a visitor of
  its own to the rate limits.
- If a checkout gets no answer, sending the form again gives the order if it was made,
  unchanged. A shopper who leaves the page instead cannot find that order, and its stock
  stays held until the hold ends.
- Checkout compares the total only. A box changed in another tab to something with the
  same total is ordered as it now is.
- For phase 4: order tracking should also cover a checkout that got no answer.
- For phase 4: the order page is where paying starts. Order tracking by number and email
  would give access back after a new box.

At the end: update `CLAUDE.md`, `docs/architecture.md`, the backend plan and this plan.

## Needed from the human

- [x] Approve this plan and `@nestjs/throttler`
- [ ] Review Arabic text in each step

## Decided at approval

- The stock hold lasts 35 minutes.
- Checkout asks for no phone number.
- Names, emails and addresses are erased 30 days after the order. Phase 6 must also limit
  how long backups are kept, since they hold the same details.
- `@nestjs/throttler` may be added.
- Expired gift boxes are deleted in 3C (decided 2026-12-05, after 3A's review).
- Card messages copied to orders are erased with the names, emails and addresses, 30 days
  after the order (decided 2026-12-05). The rest of the order is kept.
