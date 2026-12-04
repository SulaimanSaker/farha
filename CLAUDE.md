# Farha (فرحة)

A gift e-commerce store with a chatbot named Farfoor (فرفور). Portfolio project.
Arabic (right-to-left) and English. Playful Pop visual style.

## Current state

Planning only. There is no application code yet.
Next: `docs/plans/phase-1-foundation.md` (check its status before writing code).
Update this section when a phase ends.

## Stack

- `apps/web`: Next.js, Tailwind CSS
- `apps/api`: NestJS, MikroORM
- PostgreSQL, run locally with Docker Compose
- Stripe in test mode
- Production: AWS, one EC2 server (see `docs/adr/0007-single-ec2-docker-compose.md`)
- Chatbot model: `gpt-6-luna`

## Commands

None yet. Phase 1 adds install, dev, lint, typecheck, test and build commands here.

## Rules that always apply

- Follow `docs/workflow.md`. Plan first, and wait for human approval before writing code.
- Do not commit, push or merge unless asked. Only the human merges.
- Do not design or build the Farfoor agent until the owner gives instructions for it.
- Money is AED, stored as whole fils in integers. Never use floating point for money.
- The server calculates every price and total. Never trust a price from the client.
- All user-facing text exists in English and Arabic.
- Never commit secrets. Add each new variable to `.env.example` with a dummy value.
- Do not claim that something works unless you ran it. Report failures and skipped steps.
- Record important decisions as ADRs (use the `new-adr` skill). Do not edit an accepted
  ADR's decision; write a new one that supersedes it.

## Where things are

- Coding standards: `.claude/rules/` (loaded automatically for matching files)
- Architecture: `docs/architecture.md`
- Plans: `docs/plans/`
- Decisions: `docs/adr/`
- AI mistakes and how they were caught: `docs/ai-review-log.md`
- Skills: `.claude/skills/`; reviewer agent: `.claude/agents/code-reviewer.md`
