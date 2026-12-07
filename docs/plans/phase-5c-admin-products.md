# Plan: Step 5C, products in the dashboard

Status: Complete (2026-12-06): built and merged

Part of [phase 5](phase-5-admin.md). Branch: `feat/admin-products`. Done when: a product
you add can be bought.

## Goal

An admin can add a product, change it, show it in the shop or hide it, and add or remove
stock. A product made here, with stock, can be put in a gift box and paid for. A visitor
can look at the same pages as `DEMO` and cannot change anything.

## In scope

- `GET /admin/products` and `/admin/products/:slug`, for both roles
- `POST /admin/products`, `PATCH /admin/products/:slug`, show and hide, add a variant,
  change a variant, change stock: `ADMIN` only
- Pages: product list, add a product, and one product with its variants and stock, in
  English and Arabic, on phone and desktop, with a keyboard and without JavaScript
- "Products" in the menu
- A plain placeholder in the shop for a product with no picture

## Out of scope

Uploading pictures, editing tags, gift wraps, deleting a product or a variant, changing a
slug or an SKU, reordering variants, editing many products at once, a preview of a hidden
product, a history of who changed what (an audit log), figures (5D).

## Design

### Product list

`/[lang]/admin/products`: a small picture, name (in the language of the page), price,
shown or hidden, how many variants, and a mark when stock is low. 20 to a page, newest
first. The page number, the filter and the search are in the address, so Back and reload
work.

- **Filter:** All, Shown, Hidden.
- **Search:** by name or description in either language, with the same forgiving search as
  the shop. Products hold no personal data, so `DEMO` may search them.
- **Stock mark, with words:** "Sold out" when every variant has 0, "Running low" when any
  variant has 5 or fewer. The same limit of 5 as the shop and the overview in 5D.

### One product

`/[lang]/admin/products/[slug]`. The slug is the address and never changes, so the page
uses it instead of a database id (the phase plan said `:id`).

1. **Details:** names and descriptions in both languages, the price in AED, and the tags,
   chosen from the existing ones (checkboxes, grouped as in the shop).
2. **Shown or hidden:** the state in words, and one button, "Show in the shop" or "Hide
   from the shop".
3. **Variants:** each with SKU (fixed), names, color, and stock. Below them, "Add a
   variant".
4. **Stock, for each variant:** the number now, a number box, and two buttons, "Add" and
   "Remove". There is never a box that writes a new total. A note says that stock held for
   unpaid orders is already taken out.

Each of these is its own form that posts to the web server (ADR 0013), so every part works
without JavaScript.

### Add a product

`/[lang]/admin/products/new`: the details and **one first variant** (a product needs at
least one) with its starting stock. It is made **hidden**. The page then opens the product
and says "Added. It is hidden until you show it."

- **Slug:** made from the English name once: lower case, letters and digits, dashes
  between. If the English name has no letter or digit, it is refused. If the slug is
  taken, the answer is `PRODUCT_NAME_TAKEN` (409), and the page asks for a different
  English name. A slug is never changed, so a link to a product keeps working.
- **SKU:** typed by you, capitals, digits and dashes, 3 to 60 characters. Lower case is
  turned into capitals. Taken: `SKU_TAKEN` (409).
- **Price:** typed in AED (below).
- **Limits:** names up to 100 characters, descriptions up to 2000, at most 12 variants and
  20 tags, price from AED 0.01 to AED 1,000,000, stock up to 100,000 for each variant.

### Change a product

Names, descriptions, price and tags change with `PATCH`. The slug does not. The form
carries the product's `updatedAt` as `basedOn`. If the product changed since the page was
shown, the API locks the product, sees that, and answers `PRODUCT_CHANGED` (409). The page
shows the product as it is now, so a stale tab cannot overwrite a newer change. (A change
to tags alone also moves `updatedAt`, which the API does itself because a change of the tag
list does not.)

Orders keep the names and price they were made with. An open gift box takes the new price
the next time it is shown, and the checkout total check (`TOTAL_CHANGED`) already makes the
shopper confirm a changed total.

Search text is kept current by the product's own change hooks, so changes are saved
through the entity, never with a native update (phase 2).

### Show and hide

`POST /admin/products/:slug/show` and `/hide`. Both can be repeated safely. Hiding is the
only way to take a product away: nothing is deleted.

- A hidden product leaves the shop, search and its own page, which answer "not found" as
  they do now. A gift box that holds it shows the line as no longer sold (`NOT_SOLD`, built
  in phase 3), and checkout refuses it.
- **Orders already made are left alone.** An unpaid order keeps its stock and can still be
  paid, and a paid one is delivered as usual.

### Variants

- **Add:** `POST /admin/products/:slug/variants`: SKU, names, color, starting stock. A
  product may have 12 at most. There is no way to remove one: set its stock to 0 and the
  shop shows it as sold out.
- **Change:** `PATCH /admin/products/:slug/variants/:sku`: names and color only. It never
  writes stock, so it cannot undo a sale made meanwhile.
- **Color:** a color picker and a "no color" box (the database holds `#RRGGBB` or nothing).
  The picker is a normal input, so it needs no JavaScript.

### Stock

`POST /admin/products/:slug/variants/:sku/stock` with `{ change }`, a whole number that is
not 0, from -100,000 to 100,000. The API locks the variant row (the same lock checkout
and cancel use, ADR 0009), adds the number, and answers the new stock.

- A change that would go below 0 answers `STOCK_BELOW_ZERO` (409) with the current stock,
  and nothing changes. The new total may not pass 100,000 (`STOCK_TOO_HIGH`, 409).
- A checkout made at the same moment is not lost: both wait for the lock, then one adds to
  the other's result. The database's own `stock >= 0` check stays as a last guard.
- The stock the dashboard shows is what can be bought now. Stock held by an unpaid order
  has already been taken out and comes back if the order is cancelled.

### Price in AED

The API takes `priceFils`, a whole number, as everywhere (ADR 0004). The web server turns
what was typed into fils with text and integer arithmetic only, never a floating-point
number. It accepts digits, in Western or Arabic-Indic form, with at most one dot or Arabic
decimal mark and at most two decimals. It refuses commas, signs, exponents, a third
decimal, 0, and more than AED 1,000,000, and says what to type: "Use digits and a dot, for
example 45 or 45.50." The form shows the saved price the same way, with Western digits and
left to right. The API checks the range again, so a client cannot send a price that the
page would not.

### Pictures

Pictures cannot be uploaded yet (phase plan). A product with no picture shows a plain
square in the shop's cards, on its page and in a gift box: a tint of the brand colors with
the first letter of its name, for decoration only (`aria-hidden`), so the name stays the
only text. The pages already skip a missing picture. They now fill the space.

### Data

No new table and no migration. Products, variants, tags and `product_tags` already hold
everything. The sample seed command puts the sample products back to their sample values,
which undoes changes made here to **those** products. Products you add are not touched.

### API

| Endpoint | Role | Answers |
|---|---|---|
| `GET /admin/products?status&search&page&lang` | both | `{ items, total, page, pageSize }` |
| `GET /admin/products/:slug` | both | The product: both languages, tags, variants with stock, `updatedAt` |
| `POST /admin/products` | `ADMIN` | The product, hidden |
| `PATCH /admin/products/:slug` `{ ..., basedOn }` | `ADMIN` | The product |
| `POST /admin/products/:slug/show`, `/hide` | `ADMIN` | The product |
| `POST /admin/products/:slug/variants` | `ADMIN` | The product |
| `PATCH /admin/products/:slug/variants/:sku` | `ADMIN` | The product |
| `POST /admin/products/:slug/variants/:sku/stock` `{ change }` | `ADMIN` | The product |

The phase plan listed `/admin/products/:id` and `/admin/variants`. Slugs and SKUs are
used instead because they never change. Inputs are checked by DTOs that reject unknown
fields, and the tag list is checked against the existing tags (`TAG_NOT_FOUND`). An unknown
slug or SKU answers `PRODUCT_NOT_FOUND` or `VARIANT_NOT_FOUND` (404). The 5A route-walk
test covers the new addresses without being changed. The tags the form offers come from
the public `GET /tags`.

### Web

New: the three pages, list and form components, the server actions, `api/admin-products.ts`
with the response types, and a price parser. Changed: the admin menu (Products), the
dictionaries, and the shop's card, product page and box line (the placeholder). All pages
use the existing `AdminShell`, `LoadError` and `noindex`. `DEMO` gets no buttons and a
note, as in 5B.

## Risks and security

| Risk | Response |
|---|---|
| `DEMO` adds, changes or hides something | The guard refuses; a test for each write |
| A stock change overwrites a sale | Stock moves by amounts under the variant lock; a test with a checkout at the same time |
| Stock below zero | Refused by the API; the database check stays |
| Two admins edit one product | `basedOn` and a lock; the older form is refused |
| A wrong price from a typing slip or a float | Integer-only parser, refused when unclear; a table of cases; the API checks the range |
| A price from the page trusted | The API checks the number and the range; shoppers still pay what the server calculates |
| Text with markup in a name or description | Shown as text by React, never as HTML |
| An SKU or slug that breaks links | Made once, never changed; a strict pattern |
| A hidden product still bought | Cart and checkout already refuse it; a test |
| A new product with no variant | One is required on creation; variants cannot be removed |
| Search text out of date | Changes go through the entity; a test finds a product by its new name |
| The seed command undoes a change | Written in the docs; it touches sample products only |

## Tests

API, against real PostgreSQL:

- List: pages of 20, newest first, each filter, search in both languages, stock marks
- No session, a wrong one and an expired one refused on each new address (route walk)
- `DEMO`: every write refused and nothing changed; reading works
- Add: made hidden, with a variant, tags and search text; the slug made from the English
  name; a taken name, a taken SKU, a name with no letters and each limit refused; client
  fields such as `isActive` or `id` are rejected
- Change: new name, description, price and tags saved; the slug stays; a stale `basedOn`
  refused; a tag-only change moves `updatedAt`; the search finds the new name and not the old
- Show and hide: both repeatable; a hidden product leaves the list, search and its page; a
  gift box that holds it shows the line as not sold and checkout refuses it; an unpaid
  order for it can still be paid
- Variants: add and change; names and color change but stock does not; 12 at most; an
  unknown color is refused
- Stock: add and remove; below zero refused with nothing changed; over the top refused;
  two removes at once from 5 take 3 and 3 and only one succeeds; a stock change and a
  checkout at once lose nothing
- A product added here with stock can be put in a box, checked out and paid
- Each safeguard above is removed once, and its test seen to fail

Unit: the price parser (45, 45.50, 19.99, 0.29, 0.1, Arabic-Indic digits, the Arabic mark,
a comma, a third decimal, 0, a sign, an exponent, too big, empty, spaces); the slug maker
(accents, Arabic only, symbols, long names); which products count as low or sold out.

Web: components for the list, the product and the add form; the placeholder in the three
places; texts in both languages.

Browser: log in, add a product, see it hidden in the shop, show it, find it by search in
both languages, put it in a box and pay for it through the stand-in, and see its stock go
down in the dashboard; add and remove stock; hide it and see it gone, with the old gift box
line as no longer sold. Both languages, keyboard, no JavaScript, a 320px screen, and `DEMO`
without buttons.

By hand (yours): add a product in the dashboard and buy it with the test card.

## Steps

1. API: list and read; types; tests
2. API: add, change, show and hide, slug and search text; tests
3. API: variants and stock; tests, each safeguard seen to fail
4. Web: price parser, pages, actions, menu, dictionaries in both languages, placeholder;
   tests
5. Browser tests; every check; AI review; `docs/architecture.md`, `CLAUDE.md`, review log

Then I stop for your review. No new ADR is expected: stock by amounts follows ADR 0009 and
the permission check follows ADR 0015.

## Decided at approval

All three recommendations were approved.

1. **An SKU is fixed once made, like the slug.** A gift box and the shop's product page
   find a variant by its SKU, so changing it could break a box someone is filling.
   Recommended: fixed. The other way is to allow changes and update boxes at the same time.
2. **A stale form is refused (`basedOn`).** Recommended, because it is small and stops a
   forgotten tab from undoing a newer price. The other way is that the last save wins.
3. **Hiding a product leaves orders already made alone.** Recommended: an unpaid order may
   still be paid, because the shopper already has the stock held. The other way is to
   cancel those orders, which would be a surprise.

## Differences found while building

- An error answer from the API can carry the stock there is (`STOCK_BELOW_ZERO`), but the
  web server keeps only the error code. The page says "There is not that much in stock to
  remove" and shows the stock from the page it loads again.
- The first variant of a new product is checked inside the API as one field, `variant`, so
  the form cannot mark which of its fields was wrong. The form checks the starting stock
  itself, and the inputs limit length, which covers most mistakes.
- A page past the last one, in a list that has products, says "There are no products on
  this page." instead of "There are no products yet." Found by the browser test. The
  order list still says "no orders yet" there; that is older code and was left alone.
- The demo's read-only page shows names, descriptions, price, variants and stock as text. It
  does not list the tags.
- The address `new` is refused for a product (`PRODUCT_NAME_TAKEN`), because `/admin/products/new`
  is the add form and a product with that address could never be opened. Found by the AI
  review.
- The "No color" box says that it overrides the picker, because a picked color was lost
  silently when the box stayed ticked. Found by the AI review.
- The browser tests of products run after all the others (two extra projects in
  `playwright.config.ts`), because a shown product changes the number of gifts that the shop
  tests count. Found when the whole run failed in 7 shop tests.
- `Read` and its fetch moved from `api/admin-orders.ts` to `api/admin-read.ts`, so that
  both lists use one copy.
