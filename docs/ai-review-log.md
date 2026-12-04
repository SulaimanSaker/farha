# AI review log

Real problems found in AI-generated work, and how they were caught.
Add only things that happened.

| Date | What the AI got wrong | How it was caught | What changed to prevent it |
|---|---|---|---|
| 2026-12-04 | Pinned `@types/node` by editing `package.json` without updating the lockfile; the CI install would have failed | A clean `pnpm install --frozen-lockfile` before review | CI installs with `--frozen-lockfile` |
| 2026-12-04 | The edit hook skipped YAML files, which CI format-checks, and ignored a failure to run its tools | `code-reviewer` agent | Hook fixed; test added for YAML |
| 2026-12-04 | A fix for a review finding added the hook's test folders to `.gitignore`, which Prettier also reads, so the hook stopped formatting them | The hook tests failed | Line removed |
| 2026-12-04 | `GET /health` waited for ever if the database froze without closing its connection; stop and restart tests did not show it | `code-reviewer` agent, then a failing test | Query timeout added; test with a silent relay |
| 2026-12-04 | The development API listened on every network interface | `code-reviewer` agent | Listens on `127.0.0.1` unless `API_HOST` says otherwise |
