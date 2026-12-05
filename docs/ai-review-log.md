# AI review log

Real problems found in AI-generated work, and how they were caught.
Add only things that happened.

| Date | What the AI got wrong | How it was caught | What changed to prevent it |
|---|---|---|---|
| 2026-12-04 | Pinned `@types/node` by editing `package.json` without updating the lockfile; the CI install would have failed | A clean `pnpm install --frozen-lockfile` before review | CI installs with `--frozen-lockfile` |
| 2026-12-04 | The edit hook skipped YAML files, which CI format-checks, and ignored a failure to run its tools | `code-reviewer` agent | Hook fixed; test added for YAML |
| 2026-12-04 | A fix for a review finding added the hook's test folders to `.gitignore`, which Prettier also reads, so the hook stopped formatting them | The hook tests failed | Line removed |
| 2026-12-04 | `GET /health` waited for ever if the database froze without closing its connection; stop and restart tests did not show it | `code-reviewer` agent, then a failing test | Query timeout added; test with a silent relay |
| 2026-12-04 | The development API listened on every network interface | `code-reviewer` agent | Listens on `127.0.0.1` unless `API_HOST` says otherwise |
| 2026-12-04 | The migration test compared entities with the snapshot file, not the migrated database, so it could miss a missing migration | Stray snapshot files led to reading the migrator's code | Tests ignore the snapshot; checked that an entity change without a migration now fails |
| 2026-12-04 | Re-seed test would have passed if re-seeding did nothing; gift wrap prices, tags and most Arabic fields were untested; CI never ran the database commands | `code-reviewer` agent | Tests and CI steps added |
| 2026-12-04 | Two Arabic mistranslations ("spiced" tea and a teddy bear's bow) and several awkward phrases | `code-reviewer` agent | Wording fixed; a human still reviews all Arabic |
| 2026-12-04 | Unknown addresses containing a dot showed an untranslated English 404 | `code-reviewer` agent, then a failing smoke test | Proxy matcher narrowed; smoke test added |
| 2026-12-04 | The new page icon linked to an address the proxy redirected to a 404 | Requesting the linked address after the build | Icon moved to the images folder; smoke test requests the linked icon |
| 2026-12-04 | Staged an `AGENTS.md` that `next dev` had generated, with instructions nobody had reviewed | Reading the list of staged files before committing | Generation turned off (`agentRules: false`) |
| 2026-12-04 | The API accepted unknown parameters named like object internals (`toString`, `constructor`), because the libraries drop them before checking | A test, then probing the built API | The validation pipe checks these names first; tests added |
| 2026-12-04 | Changing a product that was not loaded saved an empty search text | `code-reviewer` agent, then a failing test | The stored text is kept when the product text is not loaded |
| 2026-12-04 | Catalog tests would have passed without the sort tie-breaker, or without filling search text for existing rows | `code-reviewer` agent | Tests added; checked that they fail without the code |
| 2026-12-04 | The shop form replaced the whole page after a search, so keyboard users lost their place | A browser test, then probing which elements were replaced | The form builds the tidy address itself; focus tests added |
| 2026-12-04 | A new web `dev` script loaded `.env` in a way Next.js cannot pass on, so `pnpm dev:web` would not have started; all checks still passed | Running the development server before review | Script reverted. No automated check starts the development server |
| 2026-12-04 | The shop's search hint was too faint to read, and the header was too wide for 320px phones | `code-reviewer` agent, then a test at 320px | Placeholder color set; header resized; 320px tests added |
| 2026-12-04 | Browser tests could act before the page was ready and fail at random; the "Sold out" label was never tested | `code-reviewer` agent | Tests wait for the page; unit test added |
| 2026-12-05 | Product tests would have passed with broken related gifts or a missing "Sold out", and one could fail at random | `code-reviewer` agent | Unit and render tests added; the browser test waits for the page |
| 2026-12-05 | Choosing a variant announced nothing to screen readers, and "Try again" forgot the variant | `code-reviewer` agent | The status names the variant; the retry keeps it; tests added |
| 2026-12-05 | A missing Arabic mood hint passed every check, and an empty shop showed headings with nothing under them | `code-reviewer` agent | Hint keys typed; empty sections hidden; empty-shop test added |
| 2026-12-05 | Error page and 404 title tests would have passed with a dead "Try again" or no server title | `code-reviewer` agent | Tests check status, direction, retry and the sent title |
| 2026-12-05 | Adding a hidden product with a wrap that does not exist showed that the product existed | `code-reviewer` agent, then a failing test | The product is checked before the wrap; test added |
| 2026-12-05 | A request body that was too large got an error with no code | `code-reviewer` agent, then a failing test | The error filter codes every framework error; test added |
| 2026-12-05 | Gift box tests would have passed without the lock on changing a line, or without checking the wrap when raising it | `code-reviewer` agent | Tests added; checked that they fail without the code |
| 2026-12-05 | "next dev" printed card messages to the terminal, through Next.js's logging of server action arguments | `code-reviewer` agent, then reproducing it | That logging is turned off. No automated check starts the development server |
| 2026-12-05 | The test that nothing typed is logged would have passed with the message in the log | `code-reviewer` agent | The test reads the whole of each logged value and covers every failure |
| 2026-12-05 | Two lines of one gift had the same button names, and a withdrawn wrap could be replaced by no wrap without a choice | `code-reviewer` agent, then failing tests | Names say what differs; a wrap choice is required |
| 2026-12-05 | The test of two checkouts sent at once passed without the lock on the box, because each request first read the box and they never overlapped | Removing each safeguard to see a test fail | The requests are sent together; checked that it fails without the lock |
| 2026-12-05 | The database's own log kept names, emails and addresses of failed inserts; only the API's log had been cleaned and tested | `code-reviewer` agent, then reading the database log | PostgreSQL no longer logs statements or details; checked with a real constraint error. No automated test reads the database log |
| 2026-12-05 | Tests would have passed without the lock on gifts at release, and the card message part of the log test could not fail | `code-reviewer` agent | Tests added; checked that they fail without the code |
| 2026-12-05 | After a changed total, the new amount was far above the message that asked the shopper to check it; without JavaScript a refused checkout was out of sight | `code-reviewer` agent, then failing tests | The message holds the total; a notice at the top without JavaScript |
| 2026-12-05 | Checkout tests would have passed with the resend after a lost answer broken, a stranger shown an error instead of 404, or checkout offered for a box that cannot be ordered | `code-reviewer` agent | Tests added |
| 2026-12-05 | Payment tests would have passed without the lock when saving a payment page, or with a second refund asked for | Removing each safeguard to see a test fail | Tests added; the stand-in records every refund request |
| 2026-12-05 | A release already running could close a payment page made a moment before, and a page Stripe would not close was retried every minute without a word | `code-reviewer` agent | Only pages of orders still due are closed; the failure is logged; tests added |
| 2026-12-05 | No test paid while a hold was being released, or retried an owed refund from a repeated message or a payment check | `code-reviewer` agent | Tests added; checked that they fail without the code |
| 2026-12-05 | A stale order page told the shopper to try paying again in a minute when it never could, and the payment-check note contradicted a refund already known | `code-reviewer` agent | Own message for an order this browser lost; no note once the money is accounted for; tests added |
| 2026-12-05 | Nothing tested that the order page asks about a payment only on the way back from Stripe, and a browser test claimed to cover the back/forward cache, which it never reached | `code-reviewer` agent | Page tests added and seen to fail; browser test renamed |
| 2026-12-05 | Tracking told every unpaid order how to pay, even with payments off or the hold ended, and the order page suggested nobody elsewhere could see the order | `code-reviewer` agent | The API says whether it can still be paid; wording corrected; tests added |
| 2026-12-05 | A test claimed to cover spaces in an order number but only spaces around it, and a number copied with direction marks was "not found" | `code-reviewer` agent | Spaces and unseen marks removed; tests added and seen to fail |
