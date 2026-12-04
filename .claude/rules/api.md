---
paths:
  - "apps/api/**"
---

# API standards (NestJS)

- One module per domain: catalog, cart, checkout, orders, payments, auth, admin.
- Controllers handle HTTP only. Business rules live in services.
- Validate every input with a DTO. Reject unknown fields.
- Never return database entities directly. Map them to response DTOs.
- Authorization is enforced on the server with guards. Hiding a button is not security.
- The `DEMO` role may not change anything, and sees masked names, emails and addresses.
- Prices, totals and stock are decided by the server.
- Verify the Stripe webhook signature, and make webhook handling safe to run twice.
- Rate limit login, checkout and order tracking.
- Errors have a stable code and HTTP status. Do not expose stack traces or SQL.
- Configuration comes from environment variables, validated at startup.
