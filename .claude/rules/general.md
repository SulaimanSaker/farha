# General coding standards

- TypeScript in strict mode. No `any` unless a comment explains why.
- Small functions and files with one responsibility. Prefer clear names to comments.
- Comments explain why, not what.
- No dead code, commented-out code or unused dependencies.
- Ask before adding a dependency, and say what it is for.
- Keep each change focused. Do not refactor unrelated code in a feature branch.
- Handle errors where something useful can be done. Never swallow them silently.
- Never log secrets, passwords, card data or customer personal details.
- When a change handles personal data or secrets, read the real logs: API, web and
  database.
- For an outside library or service, check its current documentation, not memory.
- Commit messages: `type: short summary` (`feat`, `fix`, `docs`, `test`, `refactor`, `chore`).
- Branches: `type/short-name`, for example `feat/catalog-search`.
