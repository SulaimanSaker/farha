# 0006. Read-only demo login with masked data

Status: Accepted
Date: 2026-12-04

## Context
Visitors should see the admin dashboard. It lists orders, and a visitor may have typed
real details at checkout.

## Options considered
- No public access to the dashboard
- A shared admin login
- A read-only demo role with masked personal data

## Decision
A `DEMO` role that cannot change anything and sees masked names, emails and addresses.

## Consequences
- The dashboard can be shown safely.
- Permissions and masking must be enforced by the server and covered by tests.
- Every new admin endpoint must be checked for both.
