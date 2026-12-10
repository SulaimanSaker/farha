# 0017. Card messages are asked for twice at most, and are not moderated

Status: Accepted
Date: 2026-12-11

## Context
Step 7C adds card messages (`docs/plans/phase-7-farfoor.md`): Farfoor writes the greeting
on the card that comes with a gift. ADR 0016 bounds Farfoor's chat. Two of its rules do not
fit a card message as they stand:

- "Every turn is moderated before the model is asked." A card message has no turns. The
  request holds only slugs: the gift, and optionally a recipient tag and an occasion tag.
  The model gets the gift's name and a short description, written by staff, and the tag
  names.
- "No retries" is one of the cost bounds. The plan asks that a message that breaks the
  gift box's rule be asked for once more. The rule is one line of at most 120 characters.

ADR 0016 still holds for the chat. This one covers card messages only.

## Options considered
Moderation:
- Moderate the gift's text and the tag names before asking. They come from the database,
  not from visitors, so moderation would check the shop's own words at every request.
- Moderate the message the model writes. Moderation is free, but it costs a request and
  some time, and the shopper reads the message before using it.
- No moderation, because nothing a visitor typed is sent.

A message that does not fit:
- Answer `FARFOOR_UNAVAILABLE` at once.
- Ask once more with a note about the length, then answer `FARFOOR_UNAVAILABLE`.
- Cut the message to fit. It could end in the middle of a word, or be joined from two lines.

## Decision
- Card messages are not moderated. The API takes only slugs, and its request body refuses
  any other field, so no visitor's words reach the model.
- A message that the gift box would change or refuse is asked for once more, then the
  answer is `FARFOOR_UNAVAILABLE`. A card message is never cut or joined.
- One card message counts as one message in every limit of ADR 0016, both requests
  included. Both requests share the 25 seconds.
- A refusal from the model is `FARFOOR_UNAVAILABLE`, not `FARFOOR_CANNOT_HELP`, since the
  visitor asked for nothing that could be refused.

## Consequences
Good:
- A message is either usable as it is or not shown at all.
- No moderation request, and no shop text moderated again and again.

Bad:
- A card message can cost twice the output tokens of a chat call: at most 2 × 500.
- If a staff member wrote something unpleasant in a gift's name or description, it would
  reach the model unchecked. Only staff can change those.
- The message the model writes is not checked by moderation. The shopper reads it before
  pressing "Use it", and a note says it comes from AI.
