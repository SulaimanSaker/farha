# 0016. Farfoor only reads the catalog, and the server decides what it shows

Status: Accepted
Date: 2026-12-07

## Context
Farfoor suggests gifts using a language model (`gpt-6-luna`) that anyone visiting the shop
can write to. A model can invent products and prices, can be talked out of its
instructions, and costs money for each request. The plan is
`docs/plans/phase-7-farfoor.md`.

## Options considered
What the model can do:
- Tools that also add to the gift box or look up orders: more helpful, but a visitor's words
  could then change things or reach personal data
- One tool that searches the catalog
- No tool, with the whole catalog in every request: one request instead of two or three,
  but the cost grows with the catalog

Where the gifts shown come from:
- Show what the model writes
- Take only product slugs from the model, and build the rest from the database

Where the conversation lives:
- In the database: it survives a reload, and holds whatever visitors type
- In the page, sent with each message

## Decision
- The model has one tool, `search_gifts`, which reads shown gifts that are in stock. It
  has no tool that changes anything or reads anything about people.
- The model answers with a text and product slugs. The API shows only slugs that a search
  of the same message returned, and takes names, prices and pictures from the database.
  The text is plain text.
- Instructions keep the model to gifts. They are guidance: nothing that must hold depends
  on them.
- The page holds the conversation. The API stores and logs none of it, asks OpenAI with
  `store: false`, and treats every turn sent as untrusted.
- Every turn is moderated before the model is asked. If moderation fails, the model is not
  asked.
- Cost is bounded by: lengths of turns and replies, 2 searches and 500 output tokens a
  call, 25 seconds, no retries, 10 messages a minute and 30 a day for each visitor, and a
  daily total for the shop counted in the database before OpenAI is asked.
- All calls go through one interface, so tests never reach OpenAI.

## Consequences
Good:
- The worst a visitor can get from a manipulated model is a wrong or odd sentence in their
  own page. It cannot change the shop or show a gift or price that is not real.
- No conversations to protect, erase or show to staff.

Bad:
- The reply's text can still be wrong, off the subject, or name a price despite being told
  not to. Only reading real answers finds this.
- Forged earlier replies are accepted, since the page holds them.
- OpenAI still receives what visitors type, and by default keeps abuse monitoring logs for
  up to 30 days.
- Many addresses together can use up the daily total, and Farfoor is then unavailable until
  the next day.
- The visitor limits are kept in memory, so a restart resets them. Behind no proxy of ours,
  every visitor of the web app shares one allowance (`WEB_BEHIND_PROXY`).
- Staff cannot see what Farfoor was asked, so poor answers are not noticed from the data.
