# 0013. Forms post to the web server, which calls the API

Status: Proposed
Date: 2026-12-05

## Context
The gift box is the first thing a visitor changes. ADR 0011 keeps the browser away from
the API for reading, and left changes open. The box is named by a secret token, the API
limits how often one visitor may change it, and the pages should work without JavaScript.

## Options considered
- The browser calls the API: needs CORS, an API reachable from outside, protection
  against forged requests, and JavaScript for every change
- Next.js route handlers that forward each request to the API
- Next.js server actions: forms post to the web server, which calls the API

## Decision
Changes are forms that use server actions. The web server calls the API and keeps the
box's token in a cookie (`HttpOnly`, `SameSite=Lax`, `Secure` in production, 30 days),
sending it to the API in a header.

Because every request reaches the API from the web server, the web server passes on the
visitor's address, and only one it can vouch for: with `WEB_BEHIND_PROXY=true` it takes
the last entry of `X-Forwarded-For`; otherwise it passes nothing.

## Consequences
- No CORS, and the API address and the token stay away from scripts in the browser.
- Adding, changing and removing work without JavaScript.
- Next.js refuses a post whose `Origin` is another site, and the cookie is not sent with
  one.
- Every page reads the cookie for the count in the header, so no page is built in
  advance, and a visitor with a box costs an API call on each page.
- Without `WEB_BEHIND_PROXY`, all visitors share one rate limit. With it set while the
  web server is reachable directly, a visitor can pretend to be many.
- With JavaScript off, if the API fails the page shows its load error, and what was typed
  is only in the browser's history.
- The web app keeps another copy of the API's response types.
