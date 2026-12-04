# 0007. One EC2 server with Docker Compose

Status: Accepted
Date: 2026-12-04

## Context
The portfolio needs an affordable AWS deployment that stays online.

## Options considered
- One EC2 server with Docker Compose
- Managed services: ECS Fargate, RDS and a load balancer

## Decision
One EC2 server running Next.js, NestJS and PostgreSQL with Docker Compose, Caddy for
HTTPS, S3 for backups and GitHub Actions for deployment.

## Consequences
- Lower cost and less setup. The costs discussed were estimates, not checked prices.
- One server is a single point of failure.
- We are responsible for updates, backups and testing that a restore works.
- Containers make a later move to RDS and ECS possible.
- The AWS region is not decided yet.
