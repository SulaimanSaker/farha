# 0015. Staff sessions kept in the database, checked in one place

Status: Accepted
Date: 2026-12-05

## Context
The dashboard needs a login with two roles (ADR 0006). The browser talks only to the web
server (ADR 0011 and 0013). A visitor may enter as `DEMO`, which must never change
anything, also through addresses added later.

## Options considered
Staying logged in:
- A signed token (such as a JWT) that the API checks without storing it: nothing to look
  up, but logging out does not end it, and it needs a signing secret
- A random session token, with its hash in the database
- A login library

Checking permissions:
- A guard or decorator named on each admin controller: one forgotten is an open address
- One guard for the whole application that acts on every `/admin` route

Hashing passwords:
- `scrypt`, built into Node
- Argon2id, which OWASP now prefers: built into Node only from 24.7, while the project
  allows any Node 24, or a package

## Decision
A session is a random 256-bit token. The web server keeps it in a cookie (`HttpOnly`,
`SameSite=Strict`, `Secure` in production, 8 hours) and sends it to the API in the
`x-staff-token` header. The database keeps only its SHA-256 hash, and logging out deletes
the row. The 8 hours are not extended by use.

One guard, registered for the whole application, acts on every route whose registered
path starts with `/admin`: it refuses without a session, and lets only `ADMIN` do
anything but read (`GET`, `HEAD`).

Passwords are `scrypt` hashes with N=2^15, r=8, p=3 and a salt each, one of the settings
OWASP gives. They need 32 MiB each, so that several logins at once fit a small server.
The settings are stored with each hash. A login for an unknown email is compared with a
hash that matches nothing, so that it takes as long.

Admin accounts are made only by a command, which asks for the password in a terminal.
The demo account has no password and is made when first used.

## Consequences
- Logging out and expiry end a session at once. No new secret or dependency.
- A new `/admin` route is protected without being listed. One that reads must be a `GET`,
  and a `GET` must never change anything.
- A route outside `/admin` is not covered, whatever it does.
- Each admin request costs a session lookup.
- `DEMO` masking is not part of the guard: each answer with personal data must do it.
- `SameSite=Strict`: a link to the dashboard from another site shows the login page until
  the visitor moves within the shop.
- There is no password reset, change or disabling. A forgotten password means a new
  account. A password that leaked stays good until its `staff_user` row is deleted in the
  database, which also ends its sessions.
- Moving to Argon2id later means telling old hashes from new ones at login.
