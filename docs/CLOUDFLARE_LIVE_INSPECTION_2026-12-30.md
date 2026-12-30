# Cloudflare live read-only inspection — 30 December 2026

**Read-only check.** No database write, migration, seed, deployment, restore or topic release was performed. The inspection did not query learner rows, attempts, progress or review decisions. Only configuration, version, migration metadata and aggregate topic counts are recorded.

## Evidence runs

- Existing inspection on `main` (commit `d7e7d47`): [run #52686612382](https://github.com/somanig/adaptive-learning-platform/actions/runs/52686612382), job success.
- Compact read-only inspection on the governance branch (commit `4c448cc`): [run #52690992178](https://github.com/somanig/adaptive-learning-platform/actions/runs/52690992178), job success.

## Observed facts

### D1 database

- Name: `adaptive-p6-pilot`; UUID `461b53d6-5c16-416f-befe-2c415d845cf7`.
- Created: 2026-12-29 15:45:07 UTC.
- Reported size: 51,605,504 bytes; region APAC; read replication disabled.
- Last-24-hour aggregate metrics at inspection: 1,714 read queries, 237 write queries, 139,848 rows read, 36,556 rows written.
- Table inventory: `_cf_KV`, `account_profiles`, `attempts`, `bootstrap_admin`, `d1_migrations`, `enrollment_events`, `enrollment_requests`, `progress`, `questions`, `review_events`, `reviews`, `sqlite_sequence`, `topics`, `users`. The platform reports 12 tables; the query also lists `_cf_KV`, `sqlite_sequence` and `d1_migrations`.

### Migration history

- Applied records in `d1_migrations`: `0001_init.sql`, `0002_enrollment.sql`, `0003_admin_profile.sql`.
- Workbook migrations to be applied: `0003_independent_reviewers.sql` — still **unapplied**.
- Note: `0003_admin_profile.sql` and the tables `account_profiles` and `enrollment_events` are recorded in the live database but have no matching file in `cloudflare/migrations/`. Reconcile this before applying any new migration.

### Aggregate topic state

- 23 topics, 0 released topics, 8,800 declared questions. This is a live D1 aggregate count, not evidence of approval or learner delivery.

### Worker deployment

- Worker: `adaptive-p6-pilot`; 7 deployments listed.
- Latest deployment: `52d90cac-2713-48ff-993f-c801e8b34fa7`.
- Latest version: `af0be4ec-75f3-49b1-9638-f75dd4eabc0e`, serving 100%.
- Deployed at: 2026-12-29 19:38:09 UTC.
- No tag or message annotation ties this version to a Git commit. Deployment-to-commit provenance remains **open** until the governed deploy workflow runs.

### D1 Time Travel

- `wrangler d1 time-travel info` succeeded for this database: Time Travel is **available**.
- The bookmark was not copied into this document or the compact log summary.
- Status: Time Travel availability VERIFIED; restore drill and recovery readiness still NOT VERIFIED.

## What was not done and why

- **Restore drill into a separate non-production database:** NOT RUN. This workspace has no Cloudflare credentials (`CLOUDFLARE_API_TOKEN` or Wrangler auth) and no Cloudflare account variables. Only the GitHub repository holds them as Actions secrets/variables.
- **Apply migration 0003:** NOT RUN. No restore drill is complete, and the unapplied migration must be reconciled with the extra live migration record first.
- **Deploy the reviewed Worker code:** NOT RUN. No credentials exist in this workspace, and the protected GitHub Environment `production` is not yet configured by the repository owner.
- **Synthetic smoke tests against a new deployment:** NOT RUN because no deployment occurred.

## Required configuration that was present in the GitHub repository

Secrets (names only): `CLOUDFLARE_API_TOKEN`, `FIREBASE_WEB_CONFIG`.
Variables (names only): `CF_ACCOUNT_ID`, `CF_D1_DATABASE_ID`, `CF_FREE_PLAN_CONFIRMED`, `FIREBASE_PROJECT_ID`.
These values are not available to local commands in this workspace. No value was invented or copied into the repository.

## Release decision

The platform remains **NO-GO** for real learner data and child onboarding.
