# Architecture decision records

One file per important decision. Accepted decisions are not rewritten; a newer ADR
supersedes them.

| ADR | Decision | Status |
|---|---|---|
| [0001](0001-single-repository.md) | Single repository for web and API | Accepted |
| [0002](0002-nestjs-mikroorm-postgresql.md) | NestJS, MikroORM and PostgreSQL | Accepted |
| [0003](0003-guest-checkout.md) | Guest checkout without shopper accounts | Accepted |
| [0004](0004-aed-in-fils.md) | AED prices stored as whole fils | Accepted |
| [0005](0005-stripe-test-mode.md) | Stripe test mode | Accepted |
| [0006](0006-read-only-demo-login.md) | Read-only demo login with masked data | Accepted |
| [0007](0007-single-ec2-docker-compose.md) | One EC2 server with Docker Compose | Accepted |
| [0008](0008-ai-assisted-workflow.md) | AI-assisted workflow with human approval | Accepted |
| [0009](0009-temporary-stock-hold.md) | Hold stock temporarily during payment | Accepted |
| [0010](0010-language-routes-without-library.md) | Language routes without a translation library | Accepted |
| [0011](0011-server-rendered-pages-call-the-api.md) | Pages rendered on the server, which calls the API | Accepted |
| [0012](0012-forgiving-search-text-column.md) | Search a normalized text column | Accepted |
| [0013](0013-forms-post-to-the-web-server.md) | Forms post to the web server, which calls the API | Accepted |
| [0014](0014-payment-through-stripe-checkout.md) | One Stripe page per order, closed before stock is released | Accepted |
| [0015](0015-staff-sessions-and-one-admin-check.md) | Staff sessions in the database, one admin check | Accepted |
| [0016](0016-farfoor-reads-and-is-bounded.md) | Farfoor only reads the catalog, and the server decides what it shows | Accepted |
| [0017](0017-card-messages-ask-twice-without-moderation.md) | Card messages are asked for twice at most, and are not moderated | Accepted |
