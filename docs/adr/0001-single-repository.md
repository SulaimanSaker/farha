# 0001. Single repository for web and API

Status: Accepted
Date: 2026-12-04

## Context
One developer is building a web app and an API that change together.

## Options considered
- One repository with `apps/web` and `apps/api`
- Two separate repositories

## Decision
One repository.

## Consequences
- A feature can change web and API in one pull request.
- One place for docs, rules and CI, and easier for a reviewer to read.
- CI and builds must be set up so each app can be built on its own.
