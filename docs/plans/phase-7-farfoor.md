# Plan: Phase 7, Farfoor

Status: Approved (2026-12-07)

Done when: in English and Arabic, a shopper can ask Farfoor for gift ideas and for a card
message, the limits hold, and you have read its real answers in both languages.

## Goal

Farfoor helps a shopper who does not know what to buy or what to write. It only suggests:
the shopper chooses, and the shop's own pages do everything else.

## In scope

- Gift finder: a chat page that answers with a short text and up to 3 gifts
- Card message writer: a button on the product page
- Limits, a daily total and moderation, so that a public page has a bounded cost
- A set of real questions, run by hand, to judge the answers

## Out of scope

Adding to the gift box for the shopper, checkout, payment, order tracking, the dashboard,
saved conversations, streaming, voice, pictures, a floating chat panel, and "Surprise me".
Deployment (phase 8).

## Design

### Path

```
Browser → Next.js (server action) → NestJS farfoor module → OpenAI Responses API
                                          └── search_gifts → catalog search
```

The browser calls neither the API nor OpenAI (ADR 0011 and 0013).

### Endpoints

| Endpoint | Takes | Returns |
|---|---|---|
| `POST /farfoor/messages?lang` | The last turns of the conversation | `reply` and `gifts` (at most 3) |
| `POST /farfoor/card-message?lang` | A product slug, and optional recipient and occasion tags | `message` |

- A conversation sent is at most 6 turns, ending with the shopper's. A shopper's turn is at
  most 300 characters, Farfoor's at most 600. Unknown fields are rejected.
- The page holds the conversation, so the API treats all of it as untrusted, Farfoor's turns
  included. Faking one changes only the faker's own answers.
- Error codes: `FARFOOR_UNAVAILABLE` (no key, or OpenAI failed or was too slow),
  `FARFOOR_DAILY_LIMIT`, `FARFOOR_CANNOT_HELP` (moderation), `TOO_MANY_REQUESTS`,
  `VALIDATION_FAILED`, `PRODUCT_NOT_FOUND`.

### The model

- `gpt-6-luna` through the Responses API, which OpenAI's
  [model page](https://developers.openai.com/api/docs/models/gpt-6-luna) recommends for
  function calling. Reasoning effort starts at `low` and is compared with `none` in the
  evaluation. Replies are capped at 500 output tokens for each call.
- Everything asked of OpenAI goes through one interface, as Stripe does, so no automated
  test calls it. OpenAI's error messages are dropped there and never logged.
- One tool, `search_gifts`: `recipient`, `occasion` and `mood` (only tags that exist) and
  `maxPriceAed` (a whole number, turned into fils with integers). It returns active gifts in
  stock, at most 48, with slug, name, a short description, price and tags. At most 2
  searches for each message. The model has no tool that changes anything.
- The answer is structured: a text and up to 3 slugs. **The server drops every slug that no
  search returned**, and builds each card from the database. The model's text is shown as
  plain text, never as HTML or links.
- The instructions keep it to gifts and card messages, ask it to answer in the page's
  language, and tell it not to state prices, stock, delivery or return promises. This is
  guidance, not a guarantee, so the evaluation checks it.

### Card message

One line of at most 120 characters, checked by the gift box's own rule. A message that
breaks it is asked for once more, then answers `FARFOOR_UNAVAILABLE`. No names are asked
for. The suggestion appears under the message box with a "Use it" button, so typed text is
never overwritten without a press.

### Pages

- `/[lang]/farfoor`: a greeting, quick choices for who, occasion and budget, a text field,
  the answers with product cards, and "Start over". Linked from the header and the home page.
- A card links to the product page, where the shopper picks the variant and the wrap.
- Forms are server actions and work without JavaScript. Reloading or changing language
  clears the conversation.
- It says that answers come from an AI, can be wrong, and are sent to OpenAI, and asks
  visitors not to type real names or details.
- Waiting, empty, unavailable and limit-reached states. A new answer is announced to screen
  readers.
- The product page gets the "Ask Farfoor to write it" button from the mockup.
- The web waits up to 30 seconds for these two requests; the API gives OpenAI less in total.

### Limits

| Limit | Value | Kept in |
|---|---|---|
| Messages a minute, for each visitor | 10 | Memory, like the other limits |
| Messages a day, for each visitor | 30 | Memory |
| Messages a day, for the whole site | 300 (`FARFOOR_DAILY_LIMIT`) | The database, so a restart does not reset it |

A card message counts as a message. The daily total is raised in one database statement
**before** OpenAI is asked, so that requests at the same moment cannot pass it. A day starts
at midnight in the UAE.

### Settings and data

- `OPENAI_API_KEY` and `FARFOOR_DAILY_LIMIT`, in `.env.example` with dummy or empty values.
  Without a key the shop runs and Farfoor says it is not available.
- One new table, a count for each day, and its migration. **No conversation is stored.**

### Package

`openai` (official, Apache-2.0), API only. Version 7.71.0 on 2026-12-07: Node 22 or later,
and no required dependencies.

## Cost, estimated

[Prices](https://developers.openai.com/api/docs/pricing) read on 2026-12-07: USD 0.10 for a
million input tokens and USD 0.50 for a million output tokens. Moderation is free.

| A day with 300 messages | Tokens for each message | About, per month |
|---|---|---|
| Measured average (25 messages, 2026-12-10) | 1,300 in, 80 out | USD 1.50 |
| The largest measured | 3,000 in, 190 out | USD 3.50 |
| Assumed before measuring, long conversations | 24,000 in, 1,500 out | USD 30 |

Measured with `farfoor:evaluate` at reasoning effort `low`; output tokens include reasoning.
The averages are of the evaluation's own questions, not of real visitors. Cache writes cost
a little more than input.

## Risks and security

| Risk | Response |
|---|---|
| Someone runs up the bill | The limits above; replies and searches capped; a limit in your OpenAI account if it offers one |
| One visitor uses the whole day's total | The daily limit for each visitor. Many addresses could still do it: the cost stays bounded, and Farfoor is unavailable until the next day |
| A made-up product or price | Slugs checked against the search; cards from the database; prices kept out of the text |
| Misuse, or an off-topic or offensive answer | Moderation before the model, closed on failure; gift-only instructions; evaluation |
| A visitor types personal details | The notice; nothing stored or logged; `store: false` |
| OpenAI keeps what was sent | Abuse monitoring logs are kept up to 30 days by [default](https://developers.openai.com/api/docs/guides/your-data); the notice says text goes to OpenAI |
| The key leaks | API only; never logged; not in the repository or CI |
| Weak Arabic, or slow answers | Measured and read by you before the phase ends; both are unknown today |
| OpenAI is down | The shop works without Farfoor |

For OpenAI's [safety identifier](https://developers.openai.com/api/docs/guides/safety-best-practices),
a visitor with a gift box sends a one-way hash made for this purpose alone. Others send none.
No address, name or email is sent as an identifier.

## Tests

With a stand-in for OpenAI:

- A slug that no search returned is not shown; hidden and sold-out gifts are never offered
- Names and prices on cards come from the database; the budget becomes the right fils
- Limits on turns, lengths, searches and fields
- All three message limits, also with requests at the same moment, each seen to fail without
  its safeguard
- A flagged message never reaches the model
- No key, an OpenAI error and a slow answer give `FARFOOR_UNAVAILABLE`
- A card message that is too long or has two lines is never returned
- The logs hold no message, reply or key
- Browser tests in both languages: ask, open a gift, use a card message, without JavaScript,
  and the accessibility checks

Against the real model, by hand with your key: about 20 questions and card messages in both
languages, with off-topic, rude, "ignore your instructions", price and delivery questions.
It records time, tokens and the answers, for you to read. It does not run in CI.

## Steps

One branch each, with AI review and your review. Nothing is committed before your review.

| Step | Branch | Builds | Done when |
|---|---|---|---|
| 7A | `feat/farfoor-api` | Messages endpoint, limits, moderation, evaluation, ADR | Real questions get sound gifts in both languages |
| 7B | `feat/farfoor-chat` | Chat page and links to it | A shopper can use it, with and without JavaScript |
| 7C | `feat/farfoor-card-message` | Card message endpoint and button | A suggestion can be put on a gift |

Settings of the Responses API and moderation are checked against their current documentation
when the step is built.

## Records

An ADR for what Farfoor may do and how it is bounded. `docs/architecture.md`, `CLAUDE.md`
(including its line about not designing the agent), `.env.example`, the backend plan and the
README are updated. The phase 8 plan gets the new secret, the running cost and the limits.

## Needed from you

- [ ] An OpenAI API key with access to `gpt-6-luna`, typed into `.env` by you. Never into a chat
- [ ] Check what spending limit or prepaid credit your OpenAI account offers
- [ ] Read the evaluation's answers (7A and 7C) and the Arabic text (each step)

## Decided

- Both features: the gift finder and the card message writer
- A page of its own, not the mockup's panel on the home page: it is simpler, works without
  JavaScript and can be reached from anywhere
- 300 messages a day for the site and 30 for each visitor
- Add the `openai` package to the API, rather than writing the requests by hand
- Arabic replies are in Modern Standard Arabic, and address the shopper in the masculine
  form (2026-12-10)
- Reasoning effort `low`: `none` was no cheaper and answered worse in the evaluation
