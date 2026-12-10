# Plan: Phase 8, deployment

Status: Draft, on hold until Farfoor (phase 7) is built (2026-12-07)

Before approval, update this plan for what Farfoor adds (secrets, settings, running cost,
public limits) and check the region and prices again. From phase 7 so far: the secret
`OPENAI_API_KEY`, the setting `FARFOOR_DAILY_LIMIT`, a running cost on OpenAI estimated in
`phase-7-farfoor.md`, and visitor limits that need the proxy settings. Earlier plans that say "phase 6" about
deployment mean this plan.

Done when: the shop is online over HTTPS at your domain, a push you approve deploys it,
and a backup has been restored once.

## Goal

Farha is a portfolio piece. A visitor can open it, shop with the Stripe test card, and look
around the dashboard. It costs little, can be rebuilt from the repository, and does not lose
its data if the server is lost.

## In scope

- Security headers and link preview images
- Production containers: web, API, PostgreSQL and Caddy
- One AWS server (ADR 0007), described in a file, with a budget alert
- Deployment from GitHub Actions
- Daily database backups to S3, kept **14 days**, and a restore that has been tried
- Keeping the public demo usable

## Out of scope

Polish and the README (phase 6), live payments, emails, uploading pictures, password reset,
more than one server, a managed database or load balancer, a staging server, paid monitoring.

## Region

I suggested the UAE region (`me-central-1`). **That was a mistake**: the project's own
architecture note already records it as impaired after conflict damage earlier in 2026, and
I did not read it before answering. I found no notice that it has recovered
([write-up](https://www.techzine.eu/news/infrastructure/144322/aws-cant-recover-all-data-from-data-centers-hit-in-middle-east/),
[status mirror](https://awsdown.com/incidents/evt-AWS_MULTIPLE_SERVICES_OPERATIONAL_ISSUE_5E6B8_EF2498889B5)).
Bahrain is reported to be worse. This plan uses **Mumbai (`ap-south-1`)**, which the
architecture note already proposes and is close to the UAE. Look at the AWS Health Dashboard
before creating anything.

## Cost, estimated

| Item | About, per month |
|---|---|
| EC2 `t4g.small` (2 GB, ARM), Mumbai | USD 8 |
| One public IPv4 address (USD 0.005 an hour) | USD 4 |
| 20 GB disk | USD 2 |
| Backups and container images | under USD 1 |
| **Total** | **about USD 15**, plus a domain name, about USD 15 a year |

The address price is from [AWS's page](https://aws.amazon.com/vpc/pricing/). The server price
is from third-party price lists, and the disk price is my estimate: check both in the AWS
calculator. A new AWS account gets up to USD 200 in credits
([Free Tier](https://aws.amazon.com/free)). Its free plan ends after 6 months, so a site that
stays online must move to the paid plan before then.

## Design

### Containers

A production compose file runs four containers. Only Caddy is reachable from outside, on
ports 80 and 443.

| Container | Reached by | Notes |
|---|---|---|
| Caddy | The internet | HTTPS certificates by itself; adds security headers |
| Web | Caddy | `WEB_BEHIND_PROXY=true`, so each visitor has their own rate limit |
| API | Web, and Caddy for one path | `TRUSTED_PROXIES` is the containers' network |
| PostgreSQL | API | A volume; the same log settings as locally, so no personal data is logged |

Caddy sends `/payments/webhook` to the API, because Stripe calls it. **Everything else goes
to the web app.** No other API address, admin ones included, is reachable from the internet.
Containers restart on their own, have health checks, and keep a limited amount of log.

### Secrets

The database password and the two Stripe test values are kept in AWS Systems Manager
Parameter Store, encrypted. The server reads them when it deploys. They are never in the
repository, in an image, or in GitHub. **You type them in yourself.** The API already
refuses a Stripe key that is not a test key.

### The server

Described in one CloudFormation file, so that it can be made again: the server, a fixed
address, a firewall that opens 80 and 443 only, a disk that is encrypted, the two storage
places (images and backups), and roles that allow only what is needed. There is **no SSH**:
you get a shell through AWS Session Manager. Security updates install on their own. A budget
alert is the first thing created.

### Deployment

After a merge to `main` and green CI, a GitHub Actions job waits for **your approval**, then:

1. Builds the two images for ARM and puts them in Amazon ECR. GitHub signs in to AWS with a
   short-lived token (OIDC), so no AWS key is stored in GitHub, and only this repository's
   `main` branch may use it.
2. Tells the server, through Systems Manager, to back up the database, pull the images,
   run the migrations and restart.
3. Checks the health address and the home page. If they fail, the previous images are
   started again.

A migration is not undone by this. A migration that could not run with the previous code
needs its own plan.

### First start, by hand, once

Migrate, write the sample catalog (`db:seed`), create your admin account (the command asks
for the password in the terminal), and write the sample orders (`seed-orders`). The
deployment never runs `db:seed`: running it again puts the sample products back and undoes
changes made to them. The notes say how to run each command on the server, and that
`remove-sample-orders` takes the sample orders out.

### Backups

Once a day, `pg_dump` is written to a private, encrypted S3 bucket, and a rule deletes
files after 14 days. A restore script makes a database from a backup. It is **tried once**
before the phase ends, and the steps are written down. A failed backup is visible: the job
records when it last succeeded, and the deployment checks it.

Backups hold names, emails and addresses. The app erases them from orders after 30 days, so
a detail can stay in a backup for up to 44 days. The documents say so.

### Keeping the demo usable

Anyone can pay with the test card, so visitors can sell everything out, and sample orders
leave the overview's 7 days after a week. A nightly job rewrites the sample orders and puts
a sample variant that has run low back to its starting stock. It touches only sample
products (open question 2).

### Headers and previews

- Security headers: HSTS, no content sniffing, referrer policy, no framing
- A preview image for links, and full "other language" addresses now that there is a domain

### Records

A new ADR for the region, the server size and how deployment signs in. ADR 0007 is not
edited. `docs/architecture.md`, `CLAUDE.md`, `.env.example` and the backend plan are updated.

## Risks and security

| Risk | Response |
|---|---|
| A surprise bill | Budget alert first; one small server; storage rules delete old files |
| The one server is lost | Server from a file, data from a backup; some downtime is accepted |
| A secret leaks | Parameter Store only; nothing in GitHub or images; logs read after the first deploy |
| Someone reaches the API or database directly | Only Caddy has open ports; a check from outside after deploy |
| Guessing the admin password | Long password; 5 tries a minute for each visitor, which needs the proxy settings; tested live |
| A faked visitor address gets past the limit | Caddy writes the address; the web takes the last entry only; tested against the running stack |
| A deploy breaks the shop | Health check and return to the previous images; approval before each deploy |
| A migration loses data | Backup before every deploy |
| A visitor types real details | The demo notice; masked for `DEMO`; erased after 30 days |
| Visitors empty the shop | Rate limits and the nightly refresh |
| The region has trouble | Backups let the server be made again in another region; written down |

## Tests

- Every existing check stays green
- The production compose file runs on your computer, and the browser tests pass against it
- From outside the server: only 80 and 443 answer; `/admin/orders` on the API is not
  reachable; HTTP is redirected to HTTPS; the headers are present
- The visitor limit: two visitors do not share it, and a faked `X-Forwarded-For` does not
  get past it
- A Stripe test payment on the live site, confirmed by the webhook
- A deploy that fails its health check goes back to the previous version
- A backup restored into an empty database, with the orders counted
- The server's logs read after a payment and a login: no secrets, no personal data

## Steps

One branch each, with AI review and your review. Nothing is committed before your review.

| Step | Branch | Builds | Done when |
|---|---|---|---|
| 8A | `feat/production-containers` | Production compose, Caddy, settings, headers, previews | The whole stack runs on your computer |
| 8B | `feat/deployment` | AWS file, secrets, backup script, deploy job, ADR | The shop is online, a payment works and a deploy backs up first |
| 8C | `feat/backups` | Daily backups, restore, nightly refresh, notes | A backup has been restored |

Step 8A needs nothing from AWS and costs nothing. Prices and every AWS, GitHub, Caddy and
Stripe setting are checked against their current documentation when the step is built.

## Needed from you

- [ ] Approve this plan and answer the questions
- [ ] An AWS account, with two-step login on the main user (before 8B)
- [ ] A domain name, and access to change its DNS records (before 8B)
- [ ] The repository settings for the approval step (8B; I give the exact steps)
- [ ] A webhook endpoint in your Stripe test dashboard (8B)
- [ ] Type the secrets into AWS, and your admin password into the server. Never into a chat
- [ ] Run what creates or deletes AWS resources, or tell me each time before I do

## Decided

- Region: Mumbai (`ap-south-1`)
- Server: `t4g.small` (ARM)

## Open questions

Each has a recommendation, which is what the plan above does.

1. **Domain name.** None yet. HTTPS and the Stripe webhook need one before 8B.
   Recommended: buy a cheap one at any registrar.
2. **A nightly demo refresh?** Recommended, or the public demo slowly empties.
3. **Deploy after your approval, not on every merge?** Recommended, so that a merge does not
   change the live site by surprise.
