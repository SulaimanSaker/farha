# Plan: Phase 4, payment and order tracking

Status: Approved (2026-12-05); step 4A built. Checked against Stripe: making a page,
Arabic and the message for a closed page. A successful test payment is still to do.

## Goal

A shopper can pay for an order with a Stripe test card, and can find an order again with
its number and email.

## In scope

- Paying from the order page, on Stripe's own payment page, in test mode (ADR 0005)
- Learning from Stripe whether the payment happened, and keeping the stock if it did
- A way back to an order: by number and email, and after a checkout that got no answer
- English and Arabic, phone and desktop, with and without JavaScript

## Out of scope

Live payments, emails, delivery fees, VAT, discount codes, refunds asked for by a person,
moving an order to Packed or later (phase 5), the admin dashboard, the production
webhook address (phase 6) and Farfoor.

## Design

### Paying

1. The order page shows "Pay now" while the order is unpaid and its stock is held.
2. The API creates a Stripe Checkout Session from the order's own copies of names and
   prices, in AED. The browser sends no amount.
3. The browser goes to Stripe, and comes back to the order page after paying or giving up.
4. Stripe tells the API through a webhook. The API also asks Stripe when the shopper
   comes back, in case the webhook is late.

- **One session per order.** Pressing "Pay now" again reopens the same one.
- **The hold.** Stripe keeps a session open for at least 30 minutes. Creating it moves the
  end of the hold to 5 minutes after the session closes. This happens once per order, so
  stock is held at most about 71 minutes.
- Cards only, so that a payment is known at once.
- Stripe gets the order number, gift names, wraps, quantities and prices. It gets no
  names, addresses, emails or card messages from us.
- The order page says which test card to use.

### When Stripe answers

| What happened | Result |
|---|---|
| Paid | Payment status `paid`; the stock is kept; order status stays `placed` |
| Session closed unpaid | Order `cancelled`, stock returned |
| The same message again | Nothing changes |
| Paid, but the order was already cancelled | Refunded automatically, payment status `refunded` |
| Amount or currency not the order's | Not marked paid; logged for a person to look at |

Every change locks the order row first.

### Releasing a hold

Today the task cancels an unpaid order when its hold ends. For an order with a session it
first asks Stripe to close the session:

- Stripe closes it: cancel and return the stock. Nobody can pay it afterwards.
- Stripe says it was paid: mark it paid.
- Stripe cannot be reached: keep holding, and try again next minute.

### Finding an order again

- `/[lang]/track`: order number and email. Shows status, payment, gifts and total. No
  card messages or addresses. Linked from the footer.
- The form is posted, so neither value is ever in an address.
- A wrong number and a wrong email answer the same way.
- After 30 days the email is erased, so tracking stops working. The page says so.
- Tracking only shows an order. Paying stays in the browser that placed it.
- After a checkout that got no answer, the checkout and gift box pages offer "View your
  last order" to that browser.

### Data

| Change | Holds |
|---|---|
| New `payment` table | Order, Stripe session and payment ids, amount in fils, state, times |
| `order.payment_status` | Adds `refunded` |

No card details ever reach our servers.

### API

| Endpoint | Does |
|---|---|
| `POST /orders/:number/pay` | The Stripe page to go to; only for the box that ordered |
| `POST /orders/:number/payment-check` | Asks Stripe and records the answer |
| `POST /payments/webhook` | Stripe's messages; the signature is checked |
| `POST /orders/track` | The order for a number and email |
| `GET /orders/latest` | The number of this box's order |

### Settings

| Variable | For |
|---|---|
| `STRIPE_SECRET_KEY` | A test key. The API refuses to start with any other kind |
| `STRIPE_WEBHOOK_SECRET` | Checking that a message is from Stripe |
| `WEB_URL` | Where Stripe sends the shopper back |

Without the Stripe keys the app runs, and the order page says payment is not available.
CI needs no keys.

### New dependency

| Package | For |
|---|---|
| `stripe` 23.2.0 (API only; no dependencies of its own; Node 20 or later) | Sessions, refunds and checking webhook signatures |

The Stripe command line tool is also needed on your computer, to pass webhooks to the
local API. It is not part of the project.

### Arabic on Stripe's page

Arabic may not be available there. The list of languages in Stripe's
[Checkout Session API](https://docs.stripe.com/api/checkout/sessions/create) and its
[supported languages article](https://support.stripe.com/questions/supported-languages-for-stripe-checkout-and-payment-links)
have no Arabic, while another
[table of Stripe's](https://docs.stripe.com/js/appendix/supported_locales) marks it.
Step 4A tries it with the test account, before the pages are built. If Arabic is not
there, Stripe's page stays in English and the order page says so before leaving.

Tried on 2026-12-05: Stripe accepts `ar` and shows the page in Arabic. The page now
follows the shopper's language, so the order page needs no warning.

## Risks and security

| Risk | Response |
|---|---|
| A fake "paid" message | Signature checked on the raw body; the amount is compared |
| A message sent twice, or out of order | Order row locked; each change only from the state it expects |
| Paying after the stock was given back | Session closed first; a late payment is refunded |
| Real money | Only test keys accepted; live messages are ignored |
| Changed price in the browser | Amounts come from the order |
| Guessing orders on the tracking page | Random numbers, email must match, 10 tries a minute |
| Holding stock by pressing "Pay now" | One session, so one extension |
| Keys leaking | Only in `.env`; never logged, never sent to the browser |
| Stripe down | Orders still work; "Pay now" says to try later; holds are kept |
| Personal data in logs | Errors from Stripe are logged without their messages |

## Tests

- No automated test calls Stripe. The API tests use a stand-in, and sign webhook messages
  with a test secret.
- A repeated webhook changes nothing; a bad signature is refused
- Paid keeps the stock; closed returns it once; late payment is refunded once
- Release and payment racing each other: one wins, stock is right
- Wrong amount or currency is not marked paid
- Another box cannot pay or check an order
- Tracking: wrong number and wrong email answer alike; limited; no personal data back
- Browser: pay, give up, and track, in both languages, with keyboard and without
  JavaScript, with a stand-in for Stripe that exists only in test code
- By hand, once per step: a real test payment with your keys

## Steps

One branch, AI review and human review per step. Nothing is committed before your review.

| Step | Branch | Builds | Done when |
|---|---|---|---|
| 4A | `feat/payments-api` | Payment table, pay and webhook endpoints, release changes, refunds, ADR | API tests pass; one real test payment works |
| 4B | `feat/payment-pages` | "Pay now", coming back from Stripe, payment states | You can pay in both languages |
| 4C | `feat/order-tracking` | Tracking API and page, "View your last order" | You can find an order in both languages |

4A records the payment design (webhooks, one session, closing before release, refunds)
as an ADR for your approval. At the end: update `CLAUDE.md`, `docs/architecture.md`, the
backend plan and this plan.

## Needed from the human

- [x] Approve this plan and the `stripe` package
- [x] Answer the open questions
- [ ] Before 4A is finished: a Stripe account in test mode; put its test key and webhook
      secret in `.env` yourself. Never paste them into a chat
- [ ] Install the Stripe command line tool and sign it in to that account
- [ ] Review Arabic text in each step

## Decided at approval

- If Stripe's page has no Arabic, it is accepted in English, and the order page says so
  before leaving. Stripe's form is not built into our pages.
- An unpaid order cannot be moved to Packed.
- A payment for a cancelled order is refunded. The order is not brought back.
- Stock may be held for at most about 71 minutes while an order is being paid.
- Tracking by number and email shows an order; it does not allow paying.
- The `stripe` package may be added.
