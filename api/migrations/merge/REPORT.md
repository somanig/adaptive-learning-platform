# TASK-026 - Data merge module report

## Outcome and scope

Add-only merge for Phase 3: `practice_attempts` rows copy into `attempts`, and `parent` users become `guardian`, through add-only SQL and a backfill script whose default is a dry run. Only `api/migrations/merge/` was created. Outside it: root `package.json` (`test:merge` chained into `test:unit`), one CI step in `.github/workflows/cloud-ci.yml`, `docs/AGENT_TASKS.md` (TASK-026 moved in, Agent `freebuff`, Status `review`) and `docs/tasks/TASK-021-035.md` (TASK-026 removed). No existing `api/`, `medhora/`, `cloudflare/`, `src/`, `server/` file or existing test changed. Nothing was run against Turso. No merge and no deploy.

## Source files read

- `docs/AGENT_TASKS.md`, `docs/tasks/TASK-021-035.md`, `docs/AGENT_WORKFLOW.md`, `docs/CODING_RULES.md`, `docs/ARCHITECTURE.md` (sections 4.1, 5.3, 5.4, 5.5, 8, 13 Phase 3).
- `medhora/migrations/0001_users_and_profiles.sql` (real `users.role` values: `student`, `parent`, `guardian`, `reviewer`, `admin`), `medhora/migrations/0004_practice.sql` (real `practice_attempts` columns), `medhora/migrations/0005_medhora_profiles.sql` (`persona` uses `parent` too), `medhora/migrations/0003_curriculum.sql` (`curriculum.id` is the objective id used by `practice_attempts.curriculum_id`).
- `medhora/worker/index.ts` (practice answer insert and reads), `medhora/worker/guardian.ts` (`role === 'guardian' || role === 'parent'`).
- `api/practice/migrations/0001_practice.sql` (`attempts`, `sessions`, `misconception_events` columns and checks), `api/practice/attempts.ts`, `api/practice/ports.ts`, `api/practice/memory.ts`, `api/practice/README.md`.
- `api/identity/migrations/0001_identity.sql`, `api/identity/profileLookup.ts`, `api/identity/roleResolution.ts`, `api/guardian/migrations/0001_guardian.sql`, `api/guardian/roles.ts`, `api/guardian/errors.ts`, `api/guardian/REPORT.md`, `api/curriculum/REPORT.md`.
- `cloudflare/worker.ts`, `cloudflare/database.ts` (role guard names), `package.json`, `.github/workflows/cloud-ci.yml`, `scripts/classifyCiChange.mjs`, `scripts/checkRepoSafety.mjs`.

## Merge mapping (real columns only)

- `attempts.id` = `practice_attempts.id`; a row whose id is already in `attempts` is skipped.
- `attempts.learner_id` = `practice_attempts.uid`.
- `attempts.session_id` = `legacy-practice-session-` + old id. A matching `sessions` row is inserted first: `kind = 'practice'`, `objective_id = curriculum_id`, `started_at = ended_at = created_at`, `legacy_source = 'medhora_practice_attempts'`.
- `attempts.generated_item_id` = `legacy-` + old id, with `item_id = NULL`. This satisfies the `attempts` check that exactly one item id is present; old MEDHORA practice rows came from the generator and have no stored item id.
- `attempts.response` = `COALESCE(answer_text, '')` (skipped rows have no text); `correct` = 1 only for `correct`; `time_ms = 0`, `hints_used = 0`, `misconception_code = NULL`; `at = created_at`.
- New `legacy_*` columns keep `question_json`, `difficulty` and `curriculum_id` so no old data is lost.
- Role rename: `UPDATE users SET role = 'guardian' WHERE role = 'parent'`. Allowed roles before rename: `student`, `guardian`, `reviewer`, `admin`, `parent`. Any other value refuses the run before any write.

## Changed files and line counts

| File | Change | Purpose | Lines now | Tests covering it |
|---|---|---|---:|---|
| `api/migrations/merge/0001_merge.sql` | added | Add-only merge columns, index and `merge_run_log` | 31 | Not run; SQL is not executed by tests |
| `api/migrations/merge/sqlClient.ts` | added | `SqlClient` interface | 9 | Type-check |
| `api/migrations/merge/constants.ts` | added | Real table, column and role names | 82 | All merge tests |
| `api/migrations/merge/errors.ts` | added | Safe structured `MergeError` | 22 | Error-case tests |
| `api/migrations/merge/checks.ts` | added | Schema, role allowlist and count checks | 65 | `backfill.test.ts`, `roles.test.ts` |
| `api/migrations/merge/runLogTypes.ts` | added | Log kind and status types | 3 | Type-check |
| `api/migrations/merge/runLog.ts` | added | Writes one count record on apply | 31 | `backfill.test.ts` |
| `api/migrations/merge/attempts.ts` | added | Batched attempt copy, skip and count check | 177 | `attempts.test.ts` |
| `api/migrations/merge/roles.ts` | added | Role allowlist and parent to guardian rename | 91 | `roles.test.ts` |
| `api/migrations/merge/backfill.ts` | added | One dry-run/apply run and report | 88 | `backfill.test.ts` |
| `api/migrations/merge/cli.ts` | added | `--apply` and batch size parsing, Turso adapter | 84 | `cli.test.ts` |
| `api/migrations/merge/index.ts` | added | Public exports | 6 | Type-check |
| `api/migrations/merge/tests/fakeSqlClient.ts` | added | Fake SQL client with write log and schema guard | 189 | Used by all merge tests |
| `api/migrations/merge/tests/attempts.test.ts` | added | Dry run, copy in batches, rerun, mismatch, bad row | 105 | Self |
| `api/migrations/merge/tests/roles.test.ts` | added | Dry run, rename, rerun, unknown role | 68 | Self |
| `api/migrations/merge/tests/backfill.test.ts` | added | End-to-end run, count match, unknown role, old table intact | 122 | Self |
| `api/migrations/merge/tests/cli.test.ts` | added | Default dry run, `--apply`, bad flags | 28 | Self |
| `api/migrations/merge/README.md` | added | Ownership, commands, safety rules, tests | 53 | Documentation review |
| `api/migrations/merge/REPORT.md` | added | This report | 69 | Documentation review |
| `package.json` | changed | Adds `test:merge` and chains it into `test:unit` | 74 | CI and local `npm run test:unit` |
| `.github/workflows/cloud-ci.yml` | changed | Adds `bun run test:merge` to the validate job | 349 | CI gate |
| `docs/AGENT_TASKS.md` | changed | TASK-026 active block with Agent `freebuff`, Status `review` | +20 | Documentation review |
| `docs/tasks/TASK-021-035.md` | changed | Removes TASK-026 | -11 | Documentation review |

Total in `api/migrations/merge/`: 1,323 lines across 19 files (including this report and the README). No code or test file is above 189 lines.

## Checks and results

- `npm run test:merge`: 20 tests passed, 0 failed.
- `npx tsc --noEmit`: passed (exit 0).
- `node scripts/checkRepoSafety.mjs`: passed on the committed branch diff.
- No migration or script was run against Turso. No deploy.

## Open items for Gopal

1. Legacy attempts become generated items named `legacy-<id>` and each gets one synthetic practice session. Confirm this mapping is acceptable for Phase 3, or decide if legacy rows need a different session or item strategy.
2. `medhora_profiles.persona = 'parent'` stays as is. It is an application profile field, not the `users.role` role name. Decide if a later task renames it.
3. `medhora/worker/guardian.ts` still accepts both `guardian` and `parent` in code. After the live rename, remove the `parent` branch in a later change.
4. The `guardian_links` overlap between `api/identity` and `api/guardian` is still open for TASK-022.
5. A live apply needs a backup, owner approval, and the deploy path (rule D2). This branch does neither.
