---
name: new-adr
description: Record an architecture decision as a new ADR in docs/adr.
---

# New ADR

1. Find the highest number in `docs/adr/` and use the next one, four digits.
2. Copy `docs/adr/_template.md` to `docs/adr/NNNN-short-title.md`.
3. Write the real context, the options that were considered and the consequences,
   including the downsides. Do not invent reasons after the fact.
4. Status is `Proposed` until the human approves it, then `Accepted`.
5. Add it to the index in `docs/adr/README.md`.
6. To change an accepted decision, write a new ADR and mark the old one
   `Superseded by NNNN`.
