# 0011. Pages are rendered on the server, which calls the API

Status: Accepted
Date: 2026-12-05

## Context
The web app (Next.js) and the API (NestJS) are separate programs. Catalog pages need data
from the API, in two languages, and should work for search engines and on slow phones.
Stock changes, so shown availability should be current.

## Options considered
- The browser calls the API and draws the pages itself
- Next.js reads the database directly
- Next.js renders pages on the server and calls the API

## Decision
Server components call the API at `API_URL`. The browser does not call the API. Data is
not cached, and pages that need it are rendered for each visit. Filters, search and the
chosen variant live in the address, as links and GET forms.

## Consequences
- No CORS setup, and the API address stays out of the browser.
- One owner of the data rules: the web app has no database access.
- The pages work without JavaScript, except the 404 and error screens.
- Every visit costs one or more API calls and database queries. Caching may be needed with real
  traffic.
- A slow API makes the whole page slow. A `loading.tsx` screen is not used, because
  streamed content stays hidden without JavaScript.
- The web app keeps its own copy of the response types. The compiler does not catch a
  difference; browser tests running both apps catch it only in the fields they check.
- The cart (phase 3) changes data from the browser, and will need its own decision on
  how those requests reach the API.
