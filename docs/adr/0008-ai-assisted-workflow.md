# 0008. AI-assisted workflow with human approval

Status: Accepted
Date: 2026-12-04

## Context
AI will write much of the code. It must stay consistent, reviewable and maintainable,
and the repository should show how.

## Options considered
- Informal prompting with review at the end
- Written instructions, checkpoints and human review

## Decision
Follow `docs/workflow.md`: approved plans, coding standards, automated checks, AI
review, human review and merge, and recorded decisions.

## Consequences
- Work is traceable and easier to review.
- Each feature takes more steps.
- Documents must be kept up to date or they mislead.
- Guidance alone does not enforce anything; hooks and CI are added in phase 1.
