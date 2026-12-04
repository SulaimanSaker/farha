# 0009. Hold stock temporarily during payment

Status: Accepted
Date: 2026-12-04

## Context
Stock must not be oversold. Payment happens after the order is created, and it can fail
or be abandoned.

## Options considered
- Reduce stock only after payment succeeds: two buyers could pay for the last item.
- Reduce stock at checkout and never release it: abandoned payments lock stock away.
- Hold stock at checkout, then release it if payment does not succeed in time.

## Decision
Reduce stock in one transaction at checkout as a temporary hold. Keep it when payment
succeeds. Release it when payment fails or the hold expires.

The hold duration is set in the phase 3 plan (starting proposal: 30 minutes, to be
checked against Stripe's session expiry limits).

## Consequences
- No overselling, and abandoned payments do not lock stock for good.
- Needs an expiry mechanism, and release must happen only once.
- A payment can arrive after its hold expired. The phase 4 plan must say what happens.
- Stock can look sold out for a short time although nothing was bought.
