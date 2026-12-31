# api/adapters

Data adapters that implement module store ports over SQL. This folder holds the shared SQL client and, under `turso/`, the real Turso implementations for the shared, identity, practice, content, guardian, admin and learning modules. TASK-022 adapters are described in `turso/README.md` and `turso/REPORT.md`.

## What it owns

- `sqlClient.ts`: the small `SqlClient` interface with `query(sql, params)` and `execute(sql, params)`. Every value is a bound parameter; no value is put into the SQL text.
- `turso/shared.ts`: `TursoSharedStore` implements `SharedStore` over `audit_log` and `feature_flags` from `api/shared/migrations/0001_shared.sql`.
- `turso/identity.ts`: `TursoIdentityStore` implements `IdentityStore` over `profiles` and `guardian_links` from `api/identity/migrations/0001_identity.sql`.
- `turso/practice.ts`: `TursoPracticeStore` implements `PracticeStore` over `sessions`, `attempts` and `misconception_events` from `api/practice/migrations/0001_practice.sql`. It never reads or writes mastery; mastery belongs to the learning engine.
- `turso/rows.ts`: small row readers that check column types.
- `turso/tests/fakeSqlClient.ts`: fake SQL client for tests. It records every SQL text and parameter list and returns scripted rows.

## Rules

- Every query and write uses bound parameters.
- Learner reads are scoped by `learner_id` in SQL; guardian link reads are scoped by `guardian_id` when the caller gives one.
- Audit writes keep only `id`, `actor`, `action`, `target` and `at`. Answers and learner text never reach the audit table.
- No Firestore or Gemini imports. This folder does not connect to live Turso and does not run migrations.

## Schema notes

- `profiles` in `api/identity/migrations/0001_identity.sql` has no `enabled` column yet. The adapter maps an `enabled` column when one is present and leaves the field unset otherwise. A later add-only migration is needed to store disabled accounts in Turso.
- `guardian_links` in `api/identity` has no `status` column. A stored row is returned as an active link. Consents are owned by `api/guardian` and are not joined here.
- `attempts` in `api/practice/migrations/0001_practice.sql` has no `outcome` column. The adapter stores `correct` as 0 or 1 and reads `outcome` from the row when present, otherwise `correct` maps to `correct` or `incorrect`. A later add-only migration is needed to store `skipped` distinctly in Turso.

## Run the tests

```
npm run test:adapters
```

The root `test:unit` command chains this suite, and the CI workflow runs it in the full check job.
