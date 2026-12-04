# Architecture

Built so far (phase 1): the web app skeleton in both languages, the API with a health
check, and the catalog tables with sample data. The web app does not call the API yet.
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
