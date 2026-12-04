# 0004. AED prices stored as whole fils

Status: Accepted
Date: 2026-12-04

## Context
The store sells in one currency. Floating point numbers cause rounding errors.

## Options considered
- Several currencies
- AED only, as a decimal or floating point value
- AED only, as an integer number of fils

## Decision
AED only. Store and calculate money as integer fils (100 fils = 1 AED).

## Consequences
- Exact totals and simple arithmetic.
- Values must be formatted for display.
- Adding currencies later needs a currency field and a migration.
