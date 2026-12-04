# 0005. Stripe test mode

Status: Accepted
Date: 2026-12-04

## Context
The demo needs a believable payment step without taking real money.

## Options considered
- A simulated payment
- Stripe in test mode

## Decision
Stripe in test mode.

## Consequences
- Shows a real integration, including webhooks.
- Needs a Stripe account, secret keys and a public HTTPS webhook address.
- Visitors must be told which test card to use.
