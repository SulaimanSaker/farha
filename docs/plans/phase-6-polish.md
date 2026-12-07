# Plan: Phase 6, tests and polish

Status: Approved (2026-12-07)

Done when: every page passes the accessibility checks in both languages, and the repository
explains itself to a reader.

## Goal

Farha is a portfolio piece. Before Farfoor is added, close the known gaps and make the
project easy to read. Everything runs on your computer and costs nothing.

Deployment was part of this phase. It now comes last, after Farfoor
(`phase-8-deployment.md`).

## In scope

- The orders list says "no orders on this page" past the last page, instead of "no orders
  yet"
- Page titles and descriptions checked in both languages
- An accessibility pass over every page in both languages, with automated checks in the
  browser tests, using the new development package `@axe-core/playwright`
- A README: what Farha is, screenshots, how to run it, the architecture, and how the AI
  workflow and its review log work
- A last read of the Arabic by you

## Out of scope

Farfoor (phase 7). Deployment, production containers, Caddy, security headers, backups, the
nightly demo refresh and link preview images (all phase 8).

## Risks

| Risk | Response |
|---|---|
| Automated checks miss accessibility problems | Also check keyboard use, focus order and right-to-left layout by hand |
| Farfoor makes the README and the checks out of date | Its plan includes updating both |

## Tests

- Every existing check stays green
- A test for the "no orders on this page" message, in both languages
- The automated accessibility checks run in the browser tests

## Steps

One branch, `chore/polish`, with AI review and your review. Nothing is committed before your
review.

## Decided

- Add `@axe-core/playwright`, to run automated accessibility checks in the browser tests
