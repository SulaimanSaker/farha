---
name: new-feature
description: Start a new feature following the project workflow - plan, approval, build, verify, review.
---

# New feature

1. Read `docs/workflow.md`, the relevant plan and ADRs.
2. Copy `docs/plans/_template.md` to `docs/plans/<feature-name>.md` and fill it in.
3. **Stop and wait for the human to approve the plan.**
4. Build on a branch, in small steps, with tests.
5. Run lint, typecheck, tests and build. Report the real results.
6. Run the `code-reviewer` agent. Fix each finding or explain why not.
7. Update docs, and add an ADR if an important decision was made.
8. Prepare the pull request with `.github/pull_request_template.md`. Do not merge.
