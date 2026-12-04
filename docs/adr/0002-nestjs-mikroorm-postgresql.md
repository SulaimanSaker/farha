# 0002. NestJS, MikroORM and PostgreSQL

Status: Accepted
Date: 2026-12-04

## Context
The store needs a backend for catalog, orders, payments and administration.

## Options considered
- Supabase as a hosted backend (first suggestion)
- NestJS with MikroORM and PostgreSQL

## Decision
NestJS with MikroORM and PostgreSQL, chosen by the project owner.

## Consequences
- The project shows backend design, not only use of a hosted service.
- Full control of data and business rules.
- More to build and run ourselves: authentication, migrations, backups, hosting.
