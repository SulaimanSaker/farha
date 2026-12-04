# 0010. Language routes without a translation library

Status: Accepted
Date: 2026-12-04

## Context
Every page exists in English and Arabic, and the document direction depends on the
language.

## Options considered
- A translation library such as `next-intl`
- Next.js dynamic route `/[lang]` with typed dictionary files

## Decision
`/en` and `/ar` routes, one typed dictionary per language, and a small proxy that sends
other addresses to the visitor's preferred language.

## Consequences
- No extra dependency, and a missing translation is a type error.
- No built-in plural rules or message formatting. Counts, dates and prices need
  `Intl` and our own handling, especially for Arabic plurals.
- If that handling grows, a library may be worth adopting.
