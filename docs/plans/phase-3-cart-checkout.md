# Plan: Phase 3, gift box and guest checkout

Status: Approved (2026-12-05); no step built yet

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
- Names, emails and addresses of orders older than 30 days are erased.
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
- Old personal data is erased; logs hold none

## Steps

One branch, AI review and human review per step. Nothing is committed before your review.

| Step | Branch | Builds | Done when |
|---|---|---|---|
| 3A | `feat/cart-api` | Gift box tables, wraps and cart endpoints, rate limits | API tests pass |
| 3B | `feat/gift-box` | Add from the product page, header count, gift box page, test database, ADR | You can fill a box in both languages |
| 3C | `feat/checkout-api` | Orders, stock hold, release task, seed protection, erasure | Race and release tests pass |
| 3D | `feat/checkout-pages` | Checkout and confirmation pages | You can place an order in both languages |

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
