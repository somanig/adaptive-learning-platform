# Phase 1–2 completion evidence — 30 December 2026

Scope: governance, live service facts, recovery, migration 0003 and the governed deployment path from `docs/PRODUCTION_READINESS_MASTER_GATE_2026-12-30.md`.

**Decision:** NO-GO for real learner data and child onboarding remains in force. No reviewer decision, topic approval or topic release was created. Aggregate counts only were inspected.

## 1. Source protection

- Repository ruleset **Protect main** is active on `refs/heads/main`: blocks deletion and force-push, requires a pull request with conversation resolution, and requires the Cloud CI check `Typecheck, verification, browser smoke tests and production build`.
- Pull requests merged after exact-head Cloud CI passed:
  - #124 `a09cb34` — Phase 1–2 governance, deployment build identifier, manual deploy workflow, compact read-only inspection, owner guide, Bun 1.5.0 note. CI [#52691602543](https://github.com/somanig/adaptive-learning-platform/actions/runs/52691602543) passed; main CI [#52692685111](https://github.com/somanig/adaptive-learning-platform/actions/runs/52692685111) passed.
  - #125 `4ee5642` — controlled D1 restore drill and migration 0003 workflow. CI [#52694199693](https://github.com/somanig/adaptive-learning-platform/actions/runs/52694199693) passed; main CI [#52694720604](https://github.com/somanig/adaptive-learning-platform/actions/runs/52694720604) passed.
  - #126 `661e9be` — artifact upload permission and option fix. CI [#52695635574](https://github.com/somanig/adaptive-learning-platform/actions/runs/52695635574) passed; main CI [#52696094226](https://github.com/somanig/adaptive-learning-platform/actions/runs/52696094226) passed.
- The repository owner must still add required reviewers to the ruleset and a required approval to the `production` environment if one reviewer is wanted. The deploy run below shows the environment gate is active.

## 2. Restore drill (run 52694735751)

- Time Travel restore point was available and captured before the drill and before the migration. The bookmark is not stored in the repository.
- Live baseline aggregates: topics 23, questions 8,800, reviews 197, review_events 200, users 4, attempts 0, progress 0, enrollment_requests 2, enrollment_events 0, account_profiles 1, bootstrap_admin 1.
- Separate non-production database `adaptive-p6-pilot-restore-drill-*` (`e20ddb99-83d3-44d6-9bd8-1a21dadd5179`, APAC) was created, restored from the live export, and verified. Every aggregate count matched the live baseline.
- The drill database was deleted after verification. The export file was deleted in the runner. No data rows were printed or uploaded.
- Observed drill duration: about 45 seconds for export, create, import, verify and cleanup.
- Recovery notes: automatic Time Travel retention is 7 days on Workers Free (30 on Workers Paid). Restore owner: repository owner. Rollback decision: withdraw or redeploy the previous Worker version and, if data rollback is needed, use Time Travel restore in the Cloudflare dashboard/CLI. RPO is bounded by the Time Travel retention window. RTO was about one minute in this drill.
- Workflow run conclusion failed only at the artifact upload step because `if-no-files-found: warning` was invalid. The restore drill and migration step itself succeeded; the option is fixed in #126.

## 3. Migration 0003 applied

- Pending migration set before apply: only `0003_independent_reviewers.sql`.
- Applied successfully to live D1 after the verified drill.
- Reviews primary key changed from `(question_id, dimension)` to `(question_id, dimension, uid)`.
- Existing review rows preserved: 197 before and 197 after; aggregate text checksum 32,935 before and after.
- Audit and withdraw triggers present: `review_insert_audit`, `review_update_audit`, `review_insert_withdraw`, `review_update_withdraw`, `review_delete_withdraw`.
- `d1_migrations` now records `0001_init.sql`, `0002_enrollment.sql`, `0003_admin_profile.sql`, `0003_independent_reviewers.sql`. No pending migrations remain.
- Topic aggregate unchanged: 23 topics, 0 released topics, 8,800 declared questions.
- Reconciliation note remains: `0003_admin_profile.sql`, `account_profiles` and `enrollment_events` exist in the live database but have no matching file in `cloudflare/migrations/`.

## 4. Deployment

- Governed deploy workflow was dispatched on `main` commit `661e9be89bb79625426e3f73920f05600176e0aa`: [run #52696555151](https://github.com/somanig/adaptive-learning-platform/actions/runs/52696555151).
- The run is **waiting** for approval of the protected GitHub Environment `production`. No deployment has occurred yet and no synthetic smoke test has run against a new version.
- When approved, the workflow sets `DEPLOYMENT_BUILD_ID` to `661e9be...`, tags the Worker version `commit-661e9be...`, records the Worker version mapping and runs read-only smoke tests on `/api/config`, `/api/me` and `/api/topics`.

## 5. Still open

- Approve the waiting deploy run (owner).
- Confirm rate-limit namespace IDs `9026123001`, `9026123002`, `9026123003` are unique account-wide.
- P6 content review and release (0 topics released).
- Guardian, consent, privacy, monitoring, accessibility and remaining gates.
