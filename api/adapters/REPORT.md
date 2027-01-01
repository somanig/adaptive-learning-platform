# TASK-022 report

Agent: freebuff. Branch: `agent/freebuff/task-022-turso-adapters` from main. No merge, no deploy, no migration run on live Turso.

Built fresh from the TASK-022 block and current `main` code. The old PR #267 branch was not reused.

## Sources read

- `docs/tasks/TASK-021-035.md` (TASK-022 block), `docs/AGENT_CONTEXT.md`, `docs/ARCHITECTURE.md` sections 5.2 to 5.5
- `api/adapters/sqlClient.ts`, `api/adapters/turso/shared.ts`, `identity.ts`, `practice.ts`, `rows.ts`, `README.md`, `REPORT.md`
- `api/content/ports.ts`, `memory.ts`, `memoryQuestionBank.ts`, `reviewSignoff.ts`, `reviewRelease.ts`, `lib/repositoryQuery.ts`, `lib/questionBankPolicy.ts`, `lib/validator/publicQuestion.ts`, all content migrations
- `api/guardian/ports.ts`, `memory.ts`, `linking.ts`, `consent.ts`, `export.ts`, `deletion.ts`, guardian migration
- `api/admin/ports.ts`, `memory.ts`, `users.ts`, `reviewQueue.ts`, `reviewDecision.ts`, `releases.ts`, `releaseGate.ts`, `auditView.ts`
- `api/learning/ports.ts`, `memory.ts`, `evidence.ts`, `engine.ts`, learning migration
- `api/practice/ports.ts`, `practice.ts`, practice migrations, `api/shared/migrations/0001_shared.sql`
- Pilot and MEDHORA table names in `cloudflare/migrations/` and `medhora/migrations/`

## Files

| File | Change | Purpose | Lines | Tests covering it |
|---|---|---|---|---|
| `api/adapters/turso/content.ts` | added | `TursoContentStore` for items, reviews, events, releases, audits, generated items | 339 | `tests/content.test.ts` |
| `api/adapters/turso/contentQuestionBank.ts` | added | Question bank half of `ContentStore` | 358 | `tests/contentQuestionBank.test.ts` |
| `api/adapters/turso/guardian.ts` | added | `TursoGuardianStore` for links, consents, requests and export/delete boundary | 386 | `tests/guardian.test.ts` |
| `api/adapters/turso/admin.ts` | added | `TursoAdminStore` for users, topics, queue, decisions, releases, audit | 244 | `tests/admin.test.ts` |
| `api/adapters/turso/learning.ts` | added | `TursoAttemptsReader` and `TursoMasteryStore` | 155 | `tests/learning.test.ts` |
| `api/adapters/turso/libsqlClient.ts` | added | `SqlClient` wrapper over real `@libsql/client` | 41 | used by `tests/tursoTestDb.ts` |
| `api/adapters/turso/migrations/0001_domain_tables.sql` | added | Add-only tables for guardian and admin adapters; not run | 141 | applied in all TASK-022 tests |
| `api/adapters/turso/tests/tursoTestDb.ts` | added | Real libSQL test database harness and migration apply | 72 | used by all TASK-022 tests |
| `api/adapters/turso/tests/content.test.ts` | added | Content store SQL tests | 150 | itself |
| `api/adapters/turso/tests/contentQuestionBank.test.ts` | added | Bundle upsert, versioning, query pagination | 104 | itself |
| `api/adapters/turso/tests/guardian.test.ts` | added | Links, consent join, data requests, learner delete | 161 | itself |
| `api/adapters/turso/tests/admin.test.ts` | added | Users, topics, decisions, releases, audit | 143 | itself |
| `api/adapters/turso/tests/learning.test.ts` | added | Attempts reader join and mastery store | 145 | itself |
| `api/adapters/README.md` | changed | Documents new adapters, table names and test database | 51 | docs link check |
| `api/adapters/REPORT.md` | changed | This report | 70 | docs link check |

Total lines in the changed and new files: 2,560.

## Table-name clashes and choices

No port method shape was changed. Some port shapes have no matching table on main, and several pilot/module names have a different shape. The adapter migration uses clear new names instead of reusing them silently:

- ~~`guardian_family_links` instead of `guardian_links`~~ — superseded by TASK-046. The identity migration no longer defines its own `guardian_links`, so the guardian adapter and the identity reader both use the one canonical table.
- `guardian_consent_records` instead of `consents` (guardian module and MEDHORA pilot use that name).
- `guardian_data_requests` instead of `data_requests` (guardian module and MEDHORA pilot use that name).
- `guardian_learner_profiles`, `guardian_learner_attempts`, `guardian_learner_accounts` for the guardian export/delete boundary. The port fields (`persona`, `fullName`, `answerText`) do not match identity or practice tables. Connecting these to real identity and practice data is left for a later task.
- `platform_users`, `admin_topics`, `admin_review_queue_items`, `admin_review_decisions`, `admin_releases` for the admin store. Admin has no migration on main, and pilot `users` and `topics` have other shapes.
- Content and learning use the existing content, practice and learning migrations without new tables. Audit lines in the admin adapter use the shared `audit_log`, which has the same five columns.

## Checks

- `npm run test:adapters`: 28 pass, 0 fail (5 new real-database test files, 10 tests; existing TASK-021 fake-client tests still pass).
- `npx tsc --noEmit`: no errors in changed files. One known error remains: `tests/questionBankMigration.test.ts` imports `eslint`, which is not in `package.json` (noted in `docs/AGENT_CONTEXT.md`).
- `node scripts/checkRepoSafety.mjs`: passes on the changed files.
- `node scripts/verifyDocsLinks.mjs --all-docs`: passes.
- Not run: full `npm run test:unit`, deploy, any live migration.

## Real database tests

The TASK-022 tests use `@libsql/client`, the same client as production, and apply the module migrations plus `api/adapters/turso/migrations/0001_domain_tables.sql`. They never use the fake SQL client.

This sandbox has no Turso branch credentials in the environment (`TURSO_TEST_BRANCH_URL` and `TURSO_TEST_BRANCH_TOKEN` are unset), so the run above used a real local libSQL database file in a temp folder. When those two variables are set, the same harness connects to that Turso branch database and applies the same migrations. To run against a Turso branch, set those two secrets and run `npm run test:adapters`.

## Open items

1. Turso branch run: the tests passed against the real local libSQL engine, not against a remote Turso branch, because no branch credentials were present here. Set `TURSO_TEST_BRANCH_URL` and `TURSO_TEST_BRANCH_TOKEN` in CI or locally and rerun `npm run test:adapters` to confirm on a real branch.
2. Guardian export/delete boundary tables are adapter-owned for now. If identity and practice tables should be the source, a later task should map `GuardianStore` reads and deletes onto them through module ports.
3. The content adapter commits multi-step writes (`commitReviewBatch`, `commitReleaseBatch`, `commitWithdrawalBatch`) with sequential statements because `SqlClient` has no transaction method yet. An error partway can leave part of a batch saved. This matches TASK-021's interface; adding a transaction method is a separate change.
4. `sqlClient.ts` was not changed, so no new test wiring was needed beyond `test:adapters` picking up the new test files by glob.

## TASK-046 - one canonical link table

`guardian_family_links` is gone. `TursoGuardianStore` and `TursoIdentityStore` both read the canonical `guardian_links` table from `api/guardian/migrations/0001_guardian.sql`, which matches the live Turso table and `docs/ARCHITECTURE.md` section 5.3. The identity reader now filters on `status = 'active'`, so a pending or revoked link never grants access.

`api/adapters/turso/learnerRecords.ts` adds `TursoLearnerRecords`, which implements the guardian module's `LearnerRecords` port over `profiles`, `sessions`, `attempts`, `misconception_events`, `mastery` and `mastery_applied_attempts`. This is adapter wiring: the guardian module never reads those tables itself. Every read and delete is scoped by learner id with bound parameters.

`api/adapters/turso/tests/tursoTestDb.ts` now applies the identity and guardian migrations before the domain tables, so a future table-name or column collision fails `npm run test:adapters` instead of reaching production.
