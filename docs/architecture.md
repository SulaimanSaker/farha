# Architecture

Built so far: the web app skeleton in both languages, the catalog tables with sample
data, the catalog API, and the home, shop and product pages (phase 2), and the gift box
and guest checkout, API and pages (phase 3), and payment and order tracking, API and pages
(phase 4), and staff login and the admin dashboard with its overview, order and product
pages (phase 5), and Farfoor's API, chat page and card messages (phase 7). Production is
planned, not built.

## Overview

```
Browser
  │ HTTPS
Caddy
  ├── Next.js (apps/web)
  └── NestJS (apps/api) ── PostgreSQL
            │
            ├── Stripe (test mode)
            └── OpenAI (Farfoor)
```

## Catalog API

| Endpoint | Returns |
|---|---|
| `GET /products` | A page of active products; filters, search and sorting |
| `GET /products/:slug` | One active product with variants, images and tags |
| `GET /tags` | Tags grouped by recipient, occasion and mood |

- `lang` is `en` (default) or `ar`. Money is in fils.
- Parameters of `GET /products`: `q`, `recipient`, `occasion`, `mood` (repeat to give
  several), `minPrice`, `maxPrice`, `sort` (`newest`, `price_asc`, `price_desc`), `page`,
  `pageSize` (12, at most 48).
- Errors carry a stable `code`: `VALIDATION_FAILED`, `PRODUCT_NOT_FOUND`,
  `INTERNAL_ERROR`, and the status name (`NOT_FOUND`, `BAD_REQUEST`) for the framework's
  own errors, such as an unknown address.
- `page` is at most 10,000 and a price filter at most 100,000,000 fils.
- Search needs every word and compares simplified text: `product.search_text` holds the names and
  descriptions in both languages. Creating or changing a product through the ORM
  updates it; bulk updates that skip the ORM's entities do not. Changing a name or
  description requires loading the whole product first, or the search text goes stale.

## Gift box API

| Endpoint | Does |
|---|---|
| `GET /gift-wraps` | The wraps that are sold, cheapest first |
| `GET /cart` | The box with current prices, totals and a `problem` for each line |
| `POST /cart/items` | `sku`, `quantity` (1), `wrap`, `message`; makes the box the first time |
| `PATCH /cart/items/:id` | `quantity` |
| `DELETE /cart/items/:id` | Removes a line |

- The box is named by a random token in the `x-cart-token` header. The database keeps only
  its SHA-256 hash. An unknown or expired token shows an empty box, and its lines answer
  404. A box lasts 30 days.
- No price is stored or accepted: totals are worked out from the database each time.
  (gift + wrap) × quantity.
- A line is one gift, wrap and card message. At most 10 of a line and 20 lines. A message
  is one line of at most 120 characters, without control characters.
- Changes lock the box, so simultaneous requests cannot pass a limit. They hold no stock.
- A line's `problem` is `NOT_SOLD`, `WRAP_NOT_SOLD`, `SOLD_OUT` or `NOT_ENOUGH_STOCK`.
- Error codes: `GIFT_NOT_FOUND`, `WRAP_NOT_FOUND`, `CART_ITEM_NOT_FOUND`, `SOLD_OUT`,
  `NOT_ENOUGH_STOCK`, `QUANTITY_LIMIT`, `CART_FULL`, `TOO_MANY_REQUESTS`.
- Changes are limited to 60 a minute per visitor and route, counted in memory. The
  visitor's address is taken from `X-Forwarded-For` only from `TRUSTED_PROXIES`.

## Checkout and orders API

| Endpoint | Does |
|---|---|
| `POST /checkout` | Turns the box into an order and holds its stock |
| `GET /orders/:number` | The order and its `payment` step, only for the box that made it |

- `POST /checkout` takes `senderName`, `senderEmail`, `recipientName`, `emirate`,
  `address` and `expectedTotalFils`, the total the shopper saw. It is only compared.
- One transaction locks the box, then its variants in id order, checks every line, takes
  the stock and copies names and prices into the order. A second submit gets the same
  order.
- Refusals change nothing: `CART_EMPTY`, `CART_NOT_AVAILABLE` (with `lines`: id and
  problem), `TOTAL_CHANGED` (with the new `totalFils`), `VALIDATION_FAILED`.
- At most 20 checkouts a minute per visitor.
- An ordered box is closed and kept 30 days from the order. Order numbers are `FR-` and
  ten random characters. Answers hold no names, emails or addresses. A wrong token or
  number is `ORDER_NOT_FOUND`.

## Tracking API

| Endpoint | Does |
|---|---|
| `POST /orders/track` | The order for a `number` and `email`, in `lang` |
| `GET /orders/latest` | The number of the order this box became |

- Tracking shows status, `payment` (`unpaid`, `paid`, `refunded`, `refunding`, `review`),
  gifts and total. No names, address or card messages, and no way to pay. `payable`
  says whether the browser that ordered still can.
- A wrong number, a wrong email, a badly written number and an erased order all answer
  `ORDER_NOT_FOUND`. Capitals, spaces in the number and unseen direction marks do not
  matter. The email is compared, never searched for.
- At most 10 tries a minute per visitor.

## Payment API

| Endpoint | Does |
|---|---|
| `POST /orders/:number/pay` | The Stripe page to go to, as `url`; only for the box that ordered |
| `POST /orders/:number/payment-check` | Asks Stripe, records the answer, returns the order as above |
| `POST /payments/webhook` | Stripe's messages; the signature is checked on the raw body |

- ADR 0014 holds the design. Neither order endpoint takes a body; both take `lang` and
  are limited to 20 a minute per visitor.
- `STRIPE_SECRET_KEY` (test keys only), `STRIPE_WEBHOOK_SECRET` and `WEB_URL`. Without
  the keys the shop runs, and these answer `PAYMENT_UNAVAILABLE`.
- Error codes: `ORDER_NOT_FOUND`, `ORDER_NOT_PAYABLE`, `PAYMENT_UNAVAILABLE`,
  `INVALID_SIGNATURE`, `VALIDATION_FAILED`, `TOO_MANY_REQUESTS`.
- The webhook acts on `checkout.session.completed` and `checkout.session.expired`.
- Reading an order says what can be done about paying, as `payment`: `ready`,
  `unavailable` (no Stripe keys), `refunding` (a late payment not yet sent back),
  `review` (a payment that did not match) or `none`.
- The `payment` table holds one row an order: Stripe's ids, the amount in fils and a
  state: `open`, `paid`, `closed`, `mismatch`, `refund_due` or `refunded`. No card
  details. `order.payment_status` is `unpaid`, `paid` or `refunded`.
- Everything asked of Stripe goes through one interface (`PaymentGateway`), so tests
  use a stand-in. Stripe's error messages are dropped there and never logged.
- To pass messages to a local API: `stripe listen --events
  checkout.session.completed,checkout.session.expired --forward-to
  localhost:3001/payments/webhook`.

## Staff login API

| Endpoint | Does |
|---|---|
| `POST /auth/login` | `email` and `password`; starts a session |
| `POST /auth/demo` | Starts a `DEMO` session, with no password |
| `POST /auth/logout` | Ends the session |
| `GET /auth/me` | `role` (`ADMIN` or `DEMO`) and `email`, null for `DEMO` |

- ADR 0015 holds the design. A new session's token comes back in the `x-staff-token`
  header, which later requests send. The database keeps only its hash, for 8 hours.
- One guard covers every route under `/admin`: no session is `NOT_LOGGED_IN`, and a
  `DEMO` write is `READ_ONLY`. It also puts the role on the request, which a controller
  reads with `@CurrentStaff()`; a request without one is refused, not treated as an admin's.
- At most 5 logins and 10 `DEMO` entries a minute per visitor.
- A wrong email and a wrong password both answer `LOGIN_FAILED`.
- `pnpm --filter @farha/api admin:create` makes an admin (12 to 128 characters). On a
  server: `node dist/database/cli.js create-admin`, in a terminal.

## Dashboard orders API

| Endpoint | Role | Does |
|---|---|---|
| `GET /admin/orders?status&search&page` | both | 20 orders a page, newest first, and the total |
| `GET /admin/orders/:number` | both | One order with the customer and the gifts |
| `POST /admin/orders/:number/advance` `{ from }` | `ADMIN` | Placed → Packed → Shipped → Delivered |
| `POST /admin/orders/:number/cancel` | `ADMIN` | Cancels a placed or packed order |

- `status` is an order status or `attention`: a payment that does not match, or a refund
  still to be sent. `search` is a part of an order number and nothing else, so a search
  cannot guess a name, an email or an address.
- `DEMO` is masked in one place (`to-admin-order.ts`): names and email are the first
  letter and `•••`, address and card messages are empty, and `masked` is true. Any role
  but `ADMIN` is masked.
- Next step: the order is locked, and moves only if it is in the status `from`
  (`ORDER_CHANGED` otherwise). An unpaid order is `ORDER_NOT_PAID`.
- Cancel: an open payment page is closed first, with the code the hold task uses; if Stripe
  cannot be reached or will not close it, `PAYMENT_UNAVAILABLE` and nothing changes. Then,
  in one transaction, the order is locked and cancelled, the stock returned, and a payment
  that came in marked `refund_due`. The refund is asked for after the transaction; if it
  fails, the task that sends due refunds tries again. With no Stripe keys, an order with
  a payment is refused. A shipped or delivered order is `ORDER_CANNOT_CANCEL`.
- The answer to a cancel says in `payment` whether the refund went through (`refunded`)
  or is still due (`refunding`).

## Dashboard products API

| Endpoint | Role | Does |
|---|---|---|
| `GET /admin/products?status&search&page` | both | 20 products a page, newest first, hidden ones too, and the total |
| `GET /admin/products/:slug` | both | One product with both languages, tags, variants and their stock |
| `POST /admin/products` | `ADMIN` | Makes a product, hidden, with its first variant |
| `PATCH /admin/products/:slug` `{ ..., basedOn }` | `ADMIN` | Changes names, descriptions, price and tags |
| `POST /admin/products/:slug/show`, `/hide` | `ADMIN` | Shows the product in the shop, or hides it |
| `POST /admin/products/:slug/variants` | `ADMIN` | Adds a variant |
| `PATCH /admin/products/:slug/variants/:sku` | `ADMIN` | Changes a variant's names and color, never its stock |
| `POST /admin/products/:slug/variants/:sku/stock` `{ change }` | `ADMIN` | Adds a number to the stock, or takes one off |

- Addresses use the slug and the SKU, which never change. The slug is made once from the
  English name (`PRODUCT_NAME_TAKEN` if another product has it); the SKU is typed when the
  variant is made (`SKU_TAKEN`). `new` is not allowed as a slug: it is the add form's address. A product is made hidden and with one variant; variants are
  never removed, and a product has at most 12.
- Stock only moves by a number. The variant row is locked with the lock that checkout and
  cancelling take, the number is added, and a result below 0 (`STOCK_BELOW_ZERO`) or above
  100,000 (`STOCK_TOO_HIGH`) is refused with nothing changed. A change of the names never
  writes stock, so it cannot undo a sale.
- A change of the details carries the product's `updatedAt` as `basedOn`. The product is
  locked, and a form older than the last change gets `PRODUCT_CHANGED`. A change of the tags
  alone also moves `updatedAt`, which the API sets itself.
- Prices are whole fils, as everywhere. The web server turns the AED a person types into
  fils with text and integer arithmetic only.
- Changes go through the entities, so the search text is kept current by their hooks.
- Hiding takes a product out of the shop, search and its page, and shows a gift box that
  holds it as no longer sold. Orders already made are not touched.

## Dashboard overview API

| Endpoint | Role | Does |
|---|---|---|
| `GET /admin/stats?lang` | both | The last 7 days: sales by day, totals, best gifts, what is running low, and how many orders need a person |

- A sale is an order that is paid and not cancelled (`sales-queries.ts`, one definition for
  every figure). Unpaid, cancelled (also while a refund is due) and refunded orders are not
  sales. An order counts on the day it was placed: it stores no time of payment.
- The 7 days are today and the 6 before it, from midnight in the UAE (`Asia/Dubai`, no summer
  time). The days are grouped in SQL with `AT TIME ZONE`, so the server's zone does not matter,
  and a day with no sales is in the answer as 0. The clock is passed in, so a test chooses the day.
- The average order is sales over orders in whole fils, halves up, with integers only.
- Best gifts: the 5 products with the most pieces in those orders, a tie going to the lower
  name. Running low: variants of shown products with 5 or fewer left, fewest first, at most 10,
  and the total.
- Nothing in it is about a customer, so both roles get the same answer.
- `db:seed-orders` writes about 40 invented orders over 14 days, in place of earlier ones, for
  the demo. They have numbers that start `FR-S4MP1E`, no payment, no variant, and are never
  unpaid and placed, so they never reach Stripe, give back stock that was not taken, or get
  released by the hold task. `db:remove-sample-orders` deletes the orders with that prefix and a made-up email, and no other.

## Farfoor API

| Endpoint | Does |
|---|---|
| `POST /farfoor/messages` `{ turns }` | A reply and up to 3 gifts, in `lang` |
| `POST /farfoor/card-message` `{ product, recipient?, occasion? }` | A card message for the gift, in `lang` |

- ADR 0016 holds the design. `turns` is the conversation, oldest first: at most 6, each
  `{ from: 'shopper' | 'farfoor', text }`, ending with the shopper's. A shopper's text is
  at most 300 characters and Farfoor's 600. The reply is one line of at most 600.
- Every turn is moderated, then `gpt-6-luna` may search the catalog twice. Only gifts that
  a search returned are shown, as the catalog's list shows them.
- A card message is asked for with slugs only: the gift, which must be shown, and its
  optional recipient and occasion tags. The model gets the gift's name, a short description
  and the tag names, and no tool. Nothing a visitor typed is sent, so nothing is moderated.
  The message must be one line of at most 120 characters, as the gift box keeps it: else it
  is asked for once more, then the answer is `FARFOOR_UNAVAILABLE`. An unknown gift is
  `PRODUCT_NOT_FOUND`. The gift and the tags are checked before the shop's daily total is
  counted; the visitor's limits count every request, as for the chat. ADR 0017.
- No conversation is stored or logged. `farfoor_usage` holds one count a day.
- A card message counts as a message in every limit below.
- At most 10 messages a minute and 30 in any 24 hours per visitor, counted in memory. A
  visitor who tries a 31st waits 24 hours from that try.
- At most `FARFOOR_DAILY_LIMIT` a day for the shop (300), counted before OpenAI is asked.
  This day starts at midnight in the UAE.
- `OPENAI_API_KEY`. Without it the shop runs and this answers `FARFOOR_UNAVAILABLE`.
- Error codes: `FARFOOR_UNAVAILABLE`, `FARFOOR_DAILY_LIMIT`, `FARFOOR_CANNOT_HELP`,
  `TOO_MANY_REQUESTS`, `VALIDATION_FAILED`.
- Everything asked of OpenAI goes through one interface (`ChatModel`), so tests use a
  stand-in. OpenAI's error messages are dropped there and never logged.
- `pnpm --filter @farha/api farfoor:evaluate` asks the real model a set of questions and
  writes the answers, times and tokens to a file to read. It costs a little.

## Tasks

The API runs five tasks every minute, each safe to run twice at once:

- Cancels placed, unpaid orders whose hold ran out, and returns their stock. The hold is
  35 minutes; with a payment page, until 5 minutes after the page closes, and Stripe is
  asked to close it first
- Sends refunds that are still due
- Erases names, email, address and card messages from orders older than 30 days
- Deletes expired gift boxes with their lines
- Deletes expired staff sessions

Unplanned errors are logged as their type, code and place in the code, never their
message, which can quote a shopper's details. For the same reason the database does not
log failed statements or error details (`compose.yaml`).

## Gift box pages

- The product page adds a variant with a wrap, a card message and a quantity.
  `/[lang]/gift-box` changes quantities and removes lines. The header shows the count.
- Forms are server actions: the browser posts to the web server, which calls the API
  (ADR 0013). They work without JavaScript. Every field is treated as untrusted.
- The box's token is in the `farha_box` cookie, which scripts cannot read.
- A failed change says why next to the form and keeps what was typed. With the API down
  the header shows no count.
- Prices and totals shown are the API's. The page sends none.
- Browser tests run on a database of their own, `<name>_e2e`, which
  `apps/api/test/start-e2e-api.mjs` makes and seeds for each run.

## Checkout pages

- `/[lang]/checkout` shows what is ordered and takes the sender's and recipient's
  details. The web server checks nothing itself: the API refuses fields, and the page says
  which, in its language. It says this is a demo and asks for no real details.
- Success goes to `/[lang]/orders/[number]`. Only the browser holding the box can open
  it, until a new gift starts another box. Anyone else gets the 404 page.
- Both work without JavaScript. What is typed is never logged or put in an address.

## Paying pages

- The order page shows "Pay now" only while the API says `ready`, with the test card to
  use. The press is a server action that asks the API for the page and redirects to it.
  No amount is sent, and only an `http` or `https` address is followed.
- Stripe sends the shopper back to the order page with `?payment=return` or
  `?payment=cancelled`. The page then has the API ask Stripe before showing the order,
  in case the webhook is late. If it cannot, the page shows the order and says so.
- These two requests wait up to 20 seconds for the API, others 5.
- Browser tests use a stand-in for Stripe with a payment page of its own
  (`apps/api/test/e2e-stripe.mjs`, port 3104). It exists only in test code.

## Tracking pages

- `/[lang]/track`, linked from the footer. The form is a server action, so neither value
  is ever in an address; it works without JavaScript. The result is not kept: changing
  the language or reloading clears it.
- An empty gift box, and checkout with an empty box, offer "View your last order" to a
  browser whose box became an order. This is the way back after a checkout that got no
  answer.

## Dashboard pages

- `/[lang]/admin/login` has the login form and "Look around". `/[lang]/admin/orders` lists
  orders, with a filter and a search in the address, and `/[lang]/admin/orders/[number]` shows one, with the next step and a
  cancel block that has to be opened first. `/[lang]/admin/products` lists products, with a
  filter and a search in the address; `/products/new` adds one; `/products/[slug]` has a form
  for the details, one to show or hide, and for each variant a form for its names and color
  and one to add or remove stock. All work without JavaScript, are never cached and ask
  search engines not to list them. The shop's footer links to the dashboard.
- `/[lang]/admin` is the overview: three figures, bars of the sales of each day with a table
  of the same numbers (the bars are for the eyes, the table is read aloud), the best sellers and
  what is running low, each linked to its product, and a line that leads to the orders that
  need a person. It works without JavaScript and needs no chart package.
- The product forms are server actions too. The price is read before the API is asked, in
  Western or Arabic digits, and a form that cannot be read is answered without a request.
  The details form starts again from what is saved whenever that changes, also after a
  refusal. The demo gets the facts as text and a note, with no forms.
- A product with no picture shows a plain tinted square with its first letter in the shop's
  cards, on its page and in a gift box.
- The order buttons are server actions. After each, the page shows the order as it now is,
  also when the API refused. The demo is not offered the buttons; the API refuses them anyway.
- The shopper's order page shows Packed, Shipped and Delivered, and the refund texts do not
  say a payment came late.
- The session's token is in the `farha_staff` cookie, which scripts cannot read.
- Each dashboard page checks the session itself: a layout is not run again between pages.
- The dashboard has a frame of its own. The shop's header and footer are in the
  `(shop)` route group, which does not show in addresses.

## Farfoor page

- `/[lang]/farfoor`, linked from the header and from a band at the end of the home page.
  The form is a server action, so it works without JavaScript and nothing typed is ever in
  an address.
- The form carries the whole conversation in a hidden field, and nothing else keeps it:
  reloading or changing the language starts again. The web server reads it back as anything
  at all, and starts again from one it cannot read. Faking it changes only the faker's own
  page, and the API checks the turns it is sent anyway.
- The first message can start with quick choices: who, from the recipient tags; occasion;
  and a budget of up to AED 50, 100 or 200. They become words of the message, in the page's
  language. Without the tags, only the budget is offered.
- The API is sent the last 6 turns. The page holds at most 10 messages from the shopper,
  then offers only "Start over".
- Replies are plain text. Gift cards are the shop's own, and a picture is shown only from
  the shop's own `/images/` path.
- The web server waits up to 30 seconds, longer than the API gives OpenAI.
- A notice says the answers come from AI, can be wrong and are sent to OpenAI, and asks for
  no real names or details. A new answer is read out to screen readers.
- The browser tests' API answers with a stand-in for OpenAI (`apps/api/test/e2e-chat-model.mjs`),
  given a made-up key.

## Home page

- Who the gift is for, occasions, the four newest gifts and moods, each a link into the
  shop or to a product, and the way to Farfoor.
- Unplanned failures show the translated `error.tsx`; unknown addresses the 404 page.

## Shop page

- `/[lang]/shop` is rendered on the server, which calls the API at `API_URL`. The browser
  does not call the API, so there is no CORS setup. Nothing is cached.
- Search, filters, order and page are in the address. Invalid values there are ignored.
- Tags are links and the rest is a GET form, so the page works without JavaScript. There
  is deliberately no `loading.tsx`: streamed content stays hidden without JavaScript.
- On phones a "Filters" button opens price, order and tags. Without JavaScript they are
  always shown.
- The web app has its own copy of the API's response types. The browser tests run both
  together.

## Product page

- `/[lang]/products/[slug]`, rendered on the server like the shop. Unknown, inactive and
  malformed slugs answer with the translated 404.
- `?variant=SKU` chooses the variant, as a link, so it works without JavaScript.
- Each variant has its own picture, linked by `ProductImage.variant`.
- "Ask Farfoor to write it" is under the card message box, with the gift's own recipient
  and occasion tags to choose from. Its suggestion is shown as plain text below, and goes
  into the card only when "Use it" is pressed. A note says the messages come from AI.
- The gift's form has one server action, `sendGiftForm`, which adds the gift or asks
  Farfoor by the button's `intent`. Two actions in one form cannot keep their states apart
  without JavaScript, and React takes the name of a button that has an action of its own.
  A hidden add button comes first, so that Enter in the form adds the gift.
- Without JavaScript the form comes back with what was chosen and typed, and "Use it" is a
  request of its own.

## Product

- Gift store, with filtering by recipient, occasion, mood and price
- English and Arabic, with right-to-left layout
- Guest checkout; no shopper accounts in the first version
- Admin dashboard with a read-only demo login
- Farfoor chatbot (model `gpt-6-luna`), which suggests gifts and writes card messages

## Production

- One AWS EC2 server running Docker Compose
- Caddy for HTTPS
- S3 for database backups, and product images later
- GitHub Actions for deployment
- A budget alert from the first day
- Region: Mumbai (`ap-south-1`) is proposed, Frankfurt is the alternative.
  The UAE region was reported as still impaired in mid-November 2026
  ([status write-up](https://outagedeck.com/incidents/aws-increased-error-rates-uae-2026-03-01)).
  Check the AWS status page before choosing.

## Design mockups

[Farha mockups](https://claude.ai/artifact/HdkCSKKUB26Y5mZv4r1cAF) (private to the owner):
home page in English and Arabic, product page and admin dashboard in English.

The mockups still show dollar prices; the product uses AED.
