# Plan: Phase 2, catalog API and shop pages

Status: Approved (2026-12-04); steps 2A to 2C merged, 2D built and waiting for review

## Goal

A visitor can browse, filter, search and view the 30 gifts in English or Arabic, on a
phone or a desktop.

## In scope

- Catalog API: product list, product detail, tags
- Search that works for both languages
- Home, shop and product pages with real data
- Loading, empty, error and not-found states
- The known limits left from phase 1

## Out of scope

Cart, "Add to box", gift wrap and card message (phase 3), payment, admin, login,
deployment and Farfoor. No control is shown before it works.

## Design

### API

All prices are integers in fils. `lang` is `en` (default) or `ar`, and text fields come
back in that language.

| Endpoint | Parameters | Returns |
|---|---|---|
| `GET /products` | `lang`, `q`, `recipient`, `occasion`, `mood`, `minPrice`, `maxPrice`, `sort`, `page`, `pageSize` | Items, total, page, page size |
| `GET /products/:slug` | `lang` | One product with variants, images and tags |
| `GET /tags` | `lang` | Tags grouped by type |

- Filters of different types must all match. Several values of one type match any of them.
- `sort`: `newest` (default), `price_asc`, `price_desc`. A second sort key keeps pages
  stable.
- `pageSize`: default 12, at most 48. `q`: at most 80 characters.
- Unknown parameters and invalid values get a 400 with a stable error code.
- Inactive products are left out of lists and answer 404.
- Exact stock is not exposed. Each variant says `inStock` and `lowStock` (5 or fewer).
- Controllers handle HTTP, services hold the rules, responses are DTOs.

### Search

Arabic is often typed without exact letters. A normalized `searchText` column on
`Product` (new migration) holds both languages, with:

- Arabic vowel marks and elongation removed
- أ, إ and آ treated as ا; ى as ي; ة as ه
- English lowercased

The search words are normalized the same way, and every word must match. `%` and `_` are
treated as ordinary characters. The seed fills the column, and so must admin editing in
phase 5.

### Web and API connection

Pages are rendered on the server, which calls the API using `API_URL`. The browser does
not call the API in this phase, so no CORS setup is needed. Data is not cached, because
stock changes. Pages that need data are rendered per request, so builds do not need a
running API.

### Pages

| Page | Content |
|---|---|
| `/[lang]` | "Who are you gifting?" choices, occasions, newest gifts, moods |
| `/[lang]/shop` | Product grid, filters, search, sort, pages |
| `/[lang]/products/[slug]` | Image, name, price, variants, availability, description, related gifts |

- Filters, search, sort and page live in the address, so results can be shared, and the
  back button and language switch keep them.
- Filtering works with links and a form, so it does not depend on JavaScript.
- Prices are shown as AED with `Intl`, formatted for the language.
- Counts use correct Arabic plural forms.
- Choosing a variant changes the picture and background color. The illustration script
  draws one image per variant, linked through `ProductImage.variant`.
- "Newest gifts" replaces "Trending" from the mockup, since there are no sales yet.
- Each page has its own title and description, and links to its other-language version.

### New dependencies

| Package | For |
|---|---|
| `class-validator`, `class-transformer` | Validating API parameters the usual NestJS way |
| `@playwright/test` (development) | Browser tests of the main journeys in both languages |

## Risks and security

| Risk | Response |
|---|---|
| Search input used to attack the database | Parameterized queries; escaped wildcards; length limit |
| Large or abusive queries | Page size limit; strict validation |
| Slow queries as the catalog grows | Load relations without N+1; index `price_fils`. Text search over a column is enough for this size, not for a large catalog |
| The API is down | Pages show a translated error with a retry link |
| Internal details leaking | Response DTOs; no stock numbers, ids of hidden products or stack traces |
| Seeding overwrites the new column or images | Seed tests extended |
| Browser tests that fail at random | Few, focused journeys; no fixed waiting times |

## Tests

API, against a real database:
- Each filter alone and combined; sorting; page limits
- Arabic search with and without hamza, ta marbuta and vowel marks; English case
- Invalid and unknown parameters are rejected
- Inactive products are hidden; stock numbers never appear
- The number of database queries does not grow with the number of products

Web:
- Unit tests for building filter addresses, price formatting and plurals
- Browser tests: filter the shop, search in Arabic, open a product, change variant,
  switch language and keep the filters, keyboard use, and a phone-sized screen
- Empty, error and 404 states

## Steps

One branch, AI review and human review per step. Nothing is committed before your review.

| Step | Branch | Builds | Done when |
|---|---|---|---|
| 2A | `feat/catalog-api` | Three endpoints, search column and migration | API tests pass |
| 2B | `feat/shop-page` | Shop page, filters, search, states, API connection, browser tests in CI | You can find a gift in both languages |
| 2C | `feat/product-page` | Product page, variant images | You can view and switch variants in both languages |
| 2D | `feat/home-page` | Home page, translated error page, 404 tab title, no-JavaScript 404 (fix or document) | The home page matches the approved mockup's style |

Notes from building 2A:
- Search also ignores hamza on و and ي (ؤ, ئ), not only on ا.
- The search column fills itself when a product is saved. After migrating an existing
  database, run `pnpm --filter @farha/api db:seed` to fill the rows already there.
- A product in a list says `inStock` only; `lowStock` is on its variants.
- A tag that does not exist, or a lowest price above the highest, gives an empty list
  rather than an error (accepted at review).
- Added at review: search ignores punctuation between words and the Arabic article ال on
  words with at least three letters after it, and treats the Persian and Urdu keyboard
  letters ی and ک as ي and ك. Other attached words, such as لل and وال, are not removed.

Notes from building 2B:
- The loading state is the followed link pulsing and the button saying "Searching…".
  A `loading.tsx` screen would hide the results from visitors without JavaScript.
- With JavaScript the form builds the tidy address itself. Letting the server redirect
  redrew the page and lost the keyboard focus.
- Browser tests use the Chrome already installed, so nothing is downloaded.
- Product cards are not links yet; 2C adds the product page.
- The header gained a "Shop" link, and the home page's "opening soon" note became a
  link to the shop.
- "Other language" links are relative until the site has a domain (phase 6).
- Price fields are text fields that also accept Arabic and Persian digits.
- Added at review: on phones, price, order and tags sit behind a "Filters" button that
  counts the chosen tags and prices. It uses the CSS `scripting` media query, so without
  JavaScript (or in a browser too old for the query) everything stays in view.

Known limits after 2B:
- A mistyped tag in a shared link shows no gifts; "Clear all" is the way out.
- Text typed while a search is still loading is replaced when the results arrive.
- The web container needs `API_URL` set at deployment (phase 6).
- CI does not keep the browser test traces when a test fails.
- No automated check starts the development servers, and screen readers are untested.

Notes from building 2C:
- A database seeded before this step needs `pnpm --filter @farha/api db:seed`: the
  picture files of products with several variants were renamed.
- The chosen variant is in the address (`?variant=SKU`). Without one, the first variant
  in stock is shown. Changing it replaces the history entry.
- A product with one variant shows no choice.
- "You may also like" shows up to four gifts sharing a mood, and is left out if it cannot
  load.
- Gift wrap, card message and "Add to box" from the mockup wait for phase 3. The mockup's
  extra view pictures are not built: there is one illustration per variant.

Known limits after 2C:
- If a variant is ever removed from the sample, seeding keeps it and its picture row,
  which would then point at a deleted file. Admin editing (phase 5) must handle images.
- A slow "You may also like" request delays the whole product page, by up to 5 seconds.
  Loading it separately would hide it without JavaScript.

Notes from building 2D:
- The home page choices are links straight to the filtered shop. The mockup's "choose,
  then show" step, "Surprise me", the Farfoor chat and the cart wait until they work.
- `error.tsx` shows a translated page for unplanned failures. A browser test reaches it
  with a second web app beside an API that answers nonsense.
- The 404 page now has its own tab title, set by the server and again in the browser,
  because Next.js redraws the page with the layout's title.
- Browser tests wait up to 10 seconds: under load, downloading a page's scripts passed
  the 5-second default about once in 200 runs.

Known limits after phase 2:
- Without JavaScript the 404 and error screens are empty (the status code is right).
  Next.js draws them in the browser; changing that means experimental features.
- The error page covers pages, not a failure in the shared layout.

At the end: update `CLAUDE.md`, `docs/architecture.md` and this plan, and record ADRs for
the web and API connection and for Arabic search.

## Needed from the human

- [x] Approve this plan and the new dependencies
- [ ] Review Arabic text and search results in each step

## Decided at approval

- Arabic pages use Western digits (25).
- Shoppers see "low stock" when 5 or fewer are left.
- The database rules also cover `apps/api/src/database/seed/**`.
