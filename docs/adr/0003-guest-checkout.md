# 0003. Guest checkout without shopper accounts

Status: Accepted
Date: 2026-12-04

## Context
Portfolio visitors should be able to try buying quickly.

## Options considered
- Required accounts
- Optional accounts plus guest checkout
- Guest checkout only

## Decision
Guest checkout only in the first version.

## Consequences
- Less to build and no shopper passwords to protect.
- Order tracking uses order number and email, so it needs rate limiting.
- No order history or saved addresses until accounts are added.
