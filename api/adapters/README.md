# api/adapters

Data adapters that implement module store ports over SQL. This folder holds the shared SQL client, a small libSQL client wrapper and, under `turso/`, the real Turso implementations for the shared, identity, practice, content, guardian, admin and learning modules.

## What it owns

- `sqlClient.ts`: the small `SqlClient` interface with `query(sql, params)` and `execute(sql, params)`. Every value is a bound parameter; no value is put into the SQL text.
- `turso/libsqlClient.ts`: `LibsqlSqlClient` wraps a real `@libsql/client` connection (Turso or a local libSQL file) in `SqlClient`.
- `turso/shared.ts`: `TursoSharedStore` implements `SharedStore` over `audit_log` and `feature_flags`.
- `turso/identity.ts`: `TursoIdentityStore` implements `IdentityStore` over `profiles` and the identity `guardian_links`.
- `turso/practice.ts`: `TursoPracticeStore` implements `PracticeStore` over `sessions`, `attempts` and `misconception_events`.
- `turso/content.ts`: `TursoContentStore` implements `ContentStore` over the content tables: `items`, `content_review_signoffs`, `content_review_events`, `releases` with `content_release_snapshots`, `content_release_audit` and `generated_items`.
- `turso/contentQuestionBank.ts`: `TursoQuestionBankStore` handles the question bank methods of `ContentStore` over the `question_bank_*` tables.
- `turso/guardian.ts`: `TursoGuardianStore` implements `GuardianStore` over the adapter-owned guardian tables and the canonical `guardian_links` table.
- `turso/learnerRecords.ts`: `TursoLearnerRecords` implements `LearnerRecords` across the identity, practice and learning tables for guardian export and deletion.
- `turso/retention.ts`: `TursoRetentionStore` implements the guardian `RetentionStore` for the scheduled
  retention job over `attempts`, `sessions`, `misconception_events`, `mastery`, `mastery_applied_attempts`,
  `audit_log` and `restore_points`. Every statement is one fixed pair per data type and is capped by LIMIT.
- `turso/admin.ts`: `TursoAdminStore` implements `AdminStore` over `platform_users`, `admin_topics`, `admin_review_queue_items`, `admin_review_decisions` and `admin_releases`. Audit lines use the shared `audit_log` table.
- `turso/learning.ts`: `TursoAttemptsReader` reads attempts and sessions for the learning engine; `TursoMasteryStore` is the only writer of `mastery` and `mastery_applied_attempts`.
- `turso/rows.ts`: small row readers that check column types.
- `turso/migrations/0001_domain_tables.sql`: add-only migration for the guardian and admin adapter tables. Never run by the adapters.
- `turso/tests/fakeSqlClient.ts`: fake SQL client for the TASK-021 unit tests.
- `turso/tests/tursoTestDb.ts`: real database harness for the TASK-022 SQL tests.

## Rules

- Every query and write uses bound parameters.
- Learner reads are scoped by `learner_id` in SQL; guardian reads are scoped by `guardian_user_id`/`learner_id` where the port gives them.
- Audit writes keep only `id`, `actor`, `action`, `target` and `at`. Answers and learner text never reach the audit table.
- Mastery is written only through `MasteryStore`. The practice adapter never touches `mastery`.
- No Firestore, Firebase or Gemini imports. The adapters do not run migrations.

## Table names chosen for TASK-022

Pilot and module tables keep their names. The guardian and admin adapters use new prefixed names so they do not silently reuse a table with a different shape:

| Port | New table | Why |
|---|---|---|
| Guardian links | `guardian_links` (canonical, not prefixed) | TASK-046 removed the prefixed copy. The identity migration no longer defines a second shape, so one table serves the live Worker, the guardian module and the identity reader. |
| Consents | `guardian_consent_records` | `consents` already exists in `api/guardian` and the MEDHORA pilot. |
| Data requests | `guardian_data_requests` | `data_requests` already exists in `api/guardian` and the MEDHORA pilot. |
| Learner export boundary | `guardian_learner_profiles`, `guardian_learner_attempts`, `guardian_learner_accounts` | The port fields (persona, full name, answer text) do not match the identity or practice tables. Wiring these to identity and practice is a later task. |
| Admin users | `platform_users` | Pilot `users` and identity `profiles` have different shapes. |
| Admin topics | `admin_topics` | Pilot `topics` has a different shape. |
| Admin queue and decisions | `admin_review_queue_items`, `admin_review_decisions` | No existing table matches the staff console shapes. |
| Admin releases | `admin_releases` | Content `releases` and pilot `release_audit` have different shapes. |

## Run the tests

```
npm run test:adapters
```

The TASK-022 tests use a real libSQL database through `@libsql/client`, never a fake client. If `TURSO_TEST_BRANCH_URL` and `TURSO_TEST_BRANCH_TOKEN` are set, the harness connects to that Turso branch database and applies the migrations. If they are not set, it opens a real local libSQL database file in a temp folder.
