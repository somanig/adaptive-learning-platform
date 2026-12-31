# TASK-021 report

Agent: freebuff. Branch: `agent/freebuff/task-021-turso-core-adapters` from main. No merge, no deploy, no migration run, no live Turso access.

## Sources read

- `docs/tasks/TASK-021-035.md` (TASK-021 block), `docs/AGENT_TASKS.md`, `docs/CODING_RULES.md`
- `docs/ARCHITECTURE.md` sections 5.3, 5.4, 5.5
- `cloudflare/database.ts` and the prepared statement queries in `cloudflare/worker.ts`, `cloudflare/operations.ts`, `cloudflare/reviewRelease.ts`
- `cloudflare/migrations/0001_init.sql`, `0002_enrollment.sql`, `0004_guardian_children.sql`, `0005_guardian_consent.sql`, `0020_ops_monitoring.sql`
- `api/shared/`: `ports.ts`, `memory.ts`, `audit.ts`, `flags.ts`, `migrations/0001_shared.sql`, `tests/audit.test.ts`, `README.md`, `REPORT.md`
- `api/identity/`: `ports.ts`, `memory.ts`, `migrations/0001_identity.sql`, `profileLookup.ts`, `guardianAccess.ts`, `requestGuard.ts`, `README.md`, `REPORT.md`, `tests/identityStore.contract.test.ts`, `tests/guardianAccess.contract.test.ts`, `tests/memory.test.ts`
- `api/practice/`: `ports.ts`, `memory.ts`, `migrations/0001_practice.sql`, `attempts.ts`, `sessions.ts`, `README.md`, `REPORT.md`, `tests/memory.test.ts`, `tests/attempts.replay.test.ts`
- `package.json`, `.github/workflows/cloud-ci.yml`, `scripts/checkRepoSafety.mjs`

## Files

| File | Change | Purpose | Lines now | Tests covering it |
|---|---|---|---|---|
| `api/adapters/sqlClient.ts` | added | One small SQL client interface | 18 | all adapter tests via fake client |
| `api/adapters/turso/rows.ts` | added | Typed row readers | 42 | adapter tests |
| `api/adapters/turso/shared.ts` | added | `TursoSharedStore` for audit and flags | 64 | `tests/shared.test.ts` |
| `api/adapters/turso/identity.ts` | added | `TursoIdentityStore` for profiles and guardian links | 47 | `tests/identity.test.ts` |
| `api/adapters/turso/practice.ts` | added | `TursoPracticeStore` for sessions, attempts and misconception events | 164 | `tests/practice.test.ts` |
| `api/adapters/turso/tests/fakeSqlClient.ts` | added | Fake SQL client that records SQL and params | 66 | used by all adapter tests |
| `api/adapters/turso/tests/shared.test.ts` | added | Audit privacy, audit list limit, flags | 96 | itself |
| `api/adapters/turso/tests/identity.test.ts` | added | Read by id, disabled profile, scoped guardian link read | 92 | itself |
| `api/adapters/turso/tests/practice.test.ts` | added | Session insert and read, finish once, scoped reads, duplicate attempt once, attempt map, misconception events | 256 | itself |
| `api/adapters/README.md` | added | What the adapters own, rules, schema notes, test command | 33 | — |
| `api/adapters/REPORT.md` | added | This report | 57 | — |
| `package.json` | changed | Added `test:adapters` and chained it into `test:unit` | 73 | — |
| `.github/workflows/cloud-ci.yml` | changed | Runs `test:adapters` in the full check job | 349 | — |
| `docs/AGENT_TASKS.md` | changed | Moved TASK-021 block with review status and report | — | — |
| `docs/tasks/TASK-021-035.md` | changed | Removed the moved TASK-021 block | — | — |

## Result

- Ports were not changed: `SharedStore`, `IdentityStore` and `PracticeStore` already have every method the adapters need.
- Every query and write uses bound parameters. Tests assert the SQL text has no sample id in it and the parameter list is exact.
- Audit writes keep only the five audit columns. A test writes an audit event with answer, response, display name and age fields and checks that none of them appear in the SQL or the parameters.
- Stale schema gaps are documented in the README and below.

## Schema gaps found

1. `api/identity/migrations/0001_identity.sql` defines `profiles(id, role, created_at)` with no `enabled` column. The adapter reads `SELECT *` and maps `enabled` when a row has it. A later add-only migration is needed to store disabled profiles in Turso.
2. `api/identity/migrations/0001_identity.sql` defines `guardian_links` with no `status` column. A stored row is returned as an active link. Consents are owned by `api/guardian` and are not joined here; TASK-022 reconciles the two `guardian_links` tables.
3. `api/practice/migrations/0001_practice.sql` defines `attempts` with no `outcome` column. The adapter stores `correct` and derives `outcome`, so `skipped` cannot round-trip until an add-only migration adds an outcome column.

No exception to `docs/CODING_RULES.md` was needed. No new package was added.

## Checks

- `npm run test:adapters`: 15 tests pass, 0 fail.
- `npm run test:shared`, `test:practice`, `test:identity`, `test:guardian`, `test:content`: all pass.
- `npm run typecheck` (`tsc --noEmit`): passes. Locally I installed `eslint` with `--no-save --legacy-peer-deps` because the local npm install skipped a peer package that an existing root test imports. This does not change the repo.
- `node scripts/checkRepoSafety.mjs`: passes.
- Migration files were not run. Nothing was deployed.
