# Architecture

Built so far: the web app skeleton in both languages, the catalog tables with sample
data, the catalog API, and the home, shop and product pages (phase 2).
Stripe, the admin dashboard, Farfoor and production are planned, not built.

## Overview

```
Browser
  │ HTTPS
Caddy
  ├── Next.js (apps/web)
  └── NestJS (apps/api) ── PostgreSQL
            │
            └── Stripe (test mode)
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

## Home page

- Who the gift is for, occasions, the four newest gifts and moods, each a link into the
  shop or to a product.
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

## Product

- Gift store, with filtering by recipient, occasion, mood and price
- English and Arabic, with right-to-left layout
- Guest checkout; no shopper accounts in the first version
- Admin dashboard with a read-only demo login
- Farfoor chatbot (model `gpt-6-luna`), to be designed later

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
