# 0014. Payment through one Stripe page per order, closed before stock is released

Status: Accepted
Date: 2026-12-05

## Context

Stock is held while an order waits for payment (ADR 0009), and payment is Stripe in test
mode (ADR 0005). The shopper pays away from our site, so the shop learns the result
late, twice, out of order or not at all. A hold must not end while the shopper can still
pay.

## Options considered

Where to pay:

- Stripe's form built into our pages: our design and Arabic, but more code, and Stripe's
  scripts on our pages.
- Stripe's own payment page (Checkout): no card details near us, little code. Its
  written list of languages has no Arabic, but a try on 2026-12-05 showed that it
  accepts `ar` and shows the page in Arabic, right to left.

How to learn the result:

- Only ask Stripe when the shopper comes back: a shopper who closes the tab pays for an
  order that is then cancelled.
- Only Stripe's messages (webhooks): the order page waits for a message that may be late.
- Both.

When a hold ends:

- Release it and refund whoever pays later: money moves for nothing, and often.
- Close the Stripe page first, and release only once Stripe confirms it.

## Decision

- Stripe Checkout, cards only, in the shopper's language. Wallets that pay by card,
  such as Apple Pay, can show on it. Stripe gets the order number, gift and wrap names,
  quantities and prices from the order's own copies.
- One page per order. A page's address is given out only after its id is saved, so a
  page we failed to save can never be paid. No database lock is held while Stripe is
  asked.
- The page is open 31 minutes. The hold then ends 5 minutes after the page does.
- Results come from signed webhooks, and from asking Stripe when the shopper returns.
  Both go through the same code: lock the order, then change it only from the state
  that is expected.
- Before releasing a hold, ask Stripe to close the page. Closed: cancel and return the
  stock. Paid: mark it paid. No answer: keep holding.
- A payment for a cancelled order is refunded in full, and retried until it goes
  through. The order is not brought back.
- A payment of another amount or currency marks nothing paid and releases nothing. A
  person has to look at it.
- Only test keys are accepted, and messages about real money are ignored.
- Tests put a stand-in in place of Stripe.

## Consequences

Good:

- No card details reach our servers, and the shopper cannot change an amount.
- Nobody can pay for stock that was given back, short of a failure on Stripe's side.
- A repeated or late message changes nothing.

Bad:

- Stock can stay held far longer than 71 minutes while Stripe cannot be reached, or if
  the Stripe keys are removed while pages are open.
- An order with a wrong amount stays held until someone changes it by hand. Nothing yet
  shows such orders; only a log line does.
- A refund that Stripe accepts and that fails days later is not noticed.
- Holds are released one after another, so a slow Stripe delays the other tasks.
- The page and the return address keep the language of the first press of "Pay now".
- Arabic is not in Stripe's written list, so it could stop working without notice.
- Stripe's page asks for an email address itself.
- The stand-in can differ from the real Stripe. A real test payment is made by hand.
