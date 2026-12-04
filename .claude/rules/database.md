---
paths:
  - "apps/api/**/*.entity.ts"
  - "apps/api/**/migrations/**"
  - "apps/api/**/seeders/**"
  - "apps/api/src/database/seed/**"
  - "apps/api/**/*.repository.ts"
---

# Database standards (MikroORM, PostgreSQL)

- Every schema change is a migration. Never edit a migration that has been applied elsewhere.
- Money columns are integers in fils, with names ending in `Fils`.
- Store timestamps in UTC.
- Bilingual fields use `En` and `Ar` suffixes, for example `nameEn`, `nameAr`.
- Order items copy the product name and price at purchase time.
- Stock changes and order creation happen in one transaction that prevents overselling.
- Add constraints in the database too (unique, not null, stock not below zero).
- Add indexes for columns used to filter or look up.
- Avoid N+1 queries: load relations explicitly.
- Seed data is invented. Never use real people's details.
