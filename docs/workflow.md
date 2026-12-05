# AI-assisted engineering workflow

AI writes much of the code. A human decides what gets built and what gets merged.

## Steps

| Step | What happens | Checkpoint |
|---|---|---|
| 1. Plan | AI drafts a plan in `docs/plans/` | Human approves before any code |
| 2. Build | AI works on a small branch | Standards in `.claude/rules/` |
| 3. Verify | Lint, typecheck, tests, build | All must pass |
| 4. AI review | The `code-reviewer` agent checks the diff | Findings fixed or explained |
| 5. Human review | Human reads the pull request | Only the human merges |
| 6. Record | Update docs, ADRs and the review log | Part of the same pull request |

## Which checks, and when

| When | Run |
|---|---|
| While editing | `pnpm check`, and only the test files for what changed |
| Before a human review | Everything once: `check`, `test`, `build`, `test:smoke`, `test:e2e` |
| Docker images | Locally only when a Dockerfile or a package changes |
| On a pull request | CI runs everything, both images included |

One browser test file: `pnpm --filter @farha/web exec playwright test shop.spec.ts`
(after `pnpm build`). A browser test runs on a phone screen only when tagged `@phone`:
tag tests about screen size or touch.

## Working agreements

- The AI builds one step, then stops. Nothing is committed until the human has
  reviewed it and asked for the commit.
- The human opens and merges pull requests. When told a step is merged, the AI
  checks that it is on `main` before starting more work.
- After pushing, the AI gives the pull request title and text, ready to paste.
- Replies are short and in plain English.
- Items to try come with the complete local address, port included.
- For the "Human review" section, the AI offers unticked lines. It never states
  what the human checked.

## Roles

| The human | The AI |
|---|---|
| Sets goals and priorities | Drafts plans and states assumptions |
| Approves plans and ADRs | Writes code and tests |
| Reviews and merges | Runs checks and reports results honestly |
| Owns security and cost decisions | Raises risks and asks when unsure |

## Guidance and enforcement

Instructions and rules guide the AI but do not guarantee behavior. Anything that must
never happen needs a tool that blocks it.

| Control | Type | Status |
|---|---|---|
| `CLAUDE.md` and `.claude/rules/` | Guidance | In place |
| Reviewer agent and PR template | Review aid | In place |
| Hook that formats and lints edited files | Enforced locally | In place |
| Permission rules protecting `.env` files | Enforced locally | In place |
| CI: lint, format, typecheck, tests, build | Enforced on pull requests | In place |
| Branch protection on the main branch | Enforced on GitHub | When the repository is on GitHub |

Limits: the `.env` rules cover listed file names only and do not stop every way of
reading a file, such as a script run from the shell. Type errors are caught by
`pnpm typecheck` and CI, not by the hook.

## Definition of done

- Matches the approved plan, or the difference is explained
- Tests written and all checks pass
- Works in English and Arabic
- Reviewer findings handled
- Docs updated
- Human has read and understood the change

## Review log

Verify each review finding before fixing it.

When review catches an AI mistake, add it to `ai-review-log.md`. If it can happen
again, improve a rule, a test or a check, and link that change.
