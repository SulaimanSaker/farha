# Backend plan

Status: agreed direction. Each phase gets its own detailed plan and approval.

## Structure

One repository: `apps/web` (Next.js), `apps/api` (NestJS), Docker Compose for local
PostgreSQL.

## Database

| Table | Holds |
|---|---|
| `Product` | Name and description (English, Arabic), slug, price in fils, active or hidden |
| `ProductVariant` | Scent or color, stock |
| `ProductImage` | Image link, order, variant |
| `Tag` | Type (recipient, occasion, mood), bilingual name |
| `GiftWrap` | Bilingual name, extra price in fils |
| `Cart`, `CartItem` | Variant, quantity, wrap, card message |
| `Order` | Order number, sender, recipient and address, status, payment status, total, language, stock hold |
| `OrderItem` | Copy of the name and price at purchase time |
| `Payment` | Order, Stripe session and payment ids, amount, state |
| `User` | Staff only, role `ADMIN` or `DEMO` |
| `FarfoorUsage` | How many messages Farfoor got each day |

Products and tags are linked many-to-many.

## API

| Module | Main endpoints |
|---|---|
| Catalog | `GET /products` (search, recipient, occasion, mood, price), `GET /products/:slug`, `GET /tags` |
| Cart | `GET /cart`, `POST /cart/items`, `PATCH` and `DELETE /cart/items/:id` |
| Checkout | `POST /checkout`, `GET /orders/:number` |
| Payment | `POST /orders/:number/pay`, `POST /orders/:number/payment-check`, `POST /payments/webhook` |
| Order tracking | `POST /orders/track` (order number and email), `GET /orders/latest` |
| Auth | `POST /auth/login`, `POST /auth/logout`, `GET /auth/me` |
| Admin | `/admin/stats`, `/admin/products` (with variants and stock), `/admin/orders` |
| Farfoor | `POST /farfoor/messages`, `POST /farfoor/card-message` |

## Rules

- Guest carts use a random ID in a secure cookie.
- The server calculates prices. Money is AED in whole fils.
- Stock is checked and reduced in one transaction, as a temporary hold that is released
  if payment fails or expires (ADR 0009).
- Delivery fees and VAT are not in the first version. They will be added later.
- Order status: Placed → Packed → Shipped → Delivered, or Cancelled.
- Payment status is tracked separately from order status.
- The server rejects every change from `DEMO`.
- `DEMO` sees masked names, emails and addresses.
- Input validation everywhere; rate limits on login, checkout and order tracking.
- Product images are sample files in the project first; admin uploads come later.

## Phases

1. Setup, Docker, database, migrations, about 30 sample products, hooks and CI
2. Catalog API and shop pages in both languages
3. Cart and guest checkout (built)
4. Payment (Stripe test mode) and order tracking (built)
5. Login and admin dashboard (built)
6. Tests and polish (built)
7. Farfoor
8. Deployment

## Open questions

| Question | Needed by |
|---|---|
| AWS region | Phase 8 |
| How long are database backups kept? | Phase 8 |

Answered by the phase 3 plan: the stock hold lasts 35 minutes, and seeding leaves stock
alone once there are orders. Names, emails, addresses and card messages of orders are
erased after 30 days.

Answered by the phase 4 plan: an unpaid order cannot be moved to Packed, and a payment
that arrives for a cancelled order is refunded.
