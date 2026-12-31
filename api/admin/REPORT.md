# TASK-019 report: staff console port into api/admin

**Branch:** `agent/freebuff/task-019-admin-module` from `main` (`1b11e1c`).

## Source files read

`docs/AGENT_TASKS.md` (TASK-019), `docs/CODING_RULES.md`, `docs/ARCHITECTURE.md` (sections 4.1, 5.2, 5.3, 5.5, Phase 7), `medhora/worker/index.ts` (admin routes, `getEnabledRole`, `requireAdmin`, `getAdminSummary`, `listStudents`, `studentDetail`, `updateStudentProfile`), `medhora/src/pages/AdminPage.tsx`, `medhora/src/lib/api.ts`, `medhora/tests/admin.test.ts`, `medhora/tests/admin-page.test.tsx`, `medhora/migrations/0001_users_and_profiles.sql`, `medhora/migrations/0005_medhora_profiles.sql`, `cloudflare/worker.ts` (role guards, enrollment approve/deny, review queue and review decision routes, release and withdraw routes), `cloudflare/reviewRelease.ts` (`evaluateQuestionChecks`, `evaluateTopicReleaseGate`, `getReviewQueue`, `saveQuestionSignoff`, `releaseTopics`, `withdrawTopics`), `cloudflare/database.ts`, `cloudflare/migrations/0010_question_signoffs.sql`, `cloudflare/migrations/0011_release_audit.sql`, `tests/reviewRelease.test.ts`, `tests/reviewReleaseHelpers.ts`, `server/lib/questionBankRepository.ts`, `api/content/ports.ts`, `api/content/reviewQueue.ts`, `api/content/reviewRelease.ts`, `api/content/reviewSignoff.ts`, `api/content/migrations/*.sql`, `api/identity/ports.ts`, `api/identity/migrations/0001_identity.sql`, `api/shared/ports.ts`, `api/shared/audit.ts`, `api/shared/memory.ts`, `api/shared/migrations/0001_shared.sql`, `api/learning/README.md`, `api/learning/REPORT.md`, `package.json`, `tsconfig.json`.

## Ported behaviour and mapping choices

- Role checks from `cloudflare/worker.ts` `admin(user)` and `medhora/worker/index.ts` `getEnabledRole` / `requireAdmin` are in `roles.ts`. Only `admin` passes; disabled, missing and unknown roles are refused.
- User listing, enable toggle and role change are in `users.ts`. They port the medhora admin search and the cloudflare enrollment decision fields (`role`, `enabled`) and record an audit line per change.
- Review queue and checks are in `reviewQueue.ts` and `reviewChecks.ts`. They port `evaluateQuestionChecks`, the `/api/review-queue/:topic` view and dimension list (`curriculum`, `mathematics`, `hintSafety`). Staff see question text and answer here, as in the real reviewer queue.
- Review decisions are in `reviewDecision.ts`. They port `/api/review/:topic/:question` and the reviews table rules: dimension, `approve` or `changes_requested`, note required for changes, digest-bound, one effective decision per reviewer, second reviewer kept separately. One decision is stored for each reviewer and content digest, matching the pilot upsert on `(question_id, dimension, uid)`.
- Release gate and release/withdraw actions are in `releaseGate.ts` and `releases.ts`. They port the `/api/release` and `/api/release-batch` SQL gate: every question must pass checks, need two distinct approvals per dimension, and have no change request. A failed gate refuses the whole batch and writes no release or audit row. Release and withdrawal records carry `actorId` and `at`. Withdrawal requires a reason.
- Dashboard counts are in `dashboard.ts`. They port `getAdminSummary` fields: students, attempts, correct, incorrect, active days in the last 7 days, objectives practised and curriculum objectives. Learner activity comes from `AdminDashboardSource`, not from attempt tables.
- Audit reads are in `auditView.ts`. They port `api/shared/audit.ts` field rules and project only `id`, `actor`, `action`, `target`, `at`. Extra fields are dropped on write and read.
- The concrete in-memory store in `memory.ts` keeps the admin ports testable without SQL.

## Schema decision

No `api/admin/migrations/0001_admin.sql` is added. No admin-owned table is missing, and adding one would duplicate tables owned by other modules:

- `users` (id, role, enabled): owned by `api/identity/` and already created by `medhora/migrations/0001_users_and_profiles.sql`.
- `item_reviews` (item_id, reviewer_id, decision, notes, at) and `releases` (objective_id or item set, released_by, at): owned by `api/content/` (`api/content/migrations/0001_content.sql` and `0003_content_review_release_audit.sql`).
- `audit_log` (actor, action, target, at): owned by `api/shared/` (`api/shared/migrations/0001_shared.sql`).

Overlap: the review queue decision model in this module follows the pilot dimension reviews, while `api/content/` stores per-item sign-offs. Merging both into one table needs an owner decision. No migration was run anywhere.

## Files added and changed

| File | Change | Purpose | Lines now | Tests covering it |
|---|---|---:|---|---|
| `api/admin/ports.ts` | added | `AdminStore`, `AuditReader`, `AdminDashboardSource` and record types | 147 | `adminAccess.test.ts`, `memory.ts` tests |
| `api/admin/clock.ts` | added | Id checks and deterministic time/id helpers | 22 | All tests via helpers |
| `api/admin/roles.ts` | added | Admin role guard and enabled role lookup | 44 | `adminAccess.test.ts` |
| `api/admin/auditView.ts` | added | Safe audit line creation and admin audit reads | 105 | `auditView.test.ts` |
| `api/admin/users.ts` | added | List users, toggle enabled, change role, read user | 144 | `adminUsers.test.ts`, `adminAccess.test.ts` |
| `api/admin/reviewChecks.ts` | added | Ported question review checks | 62 | `reviewQueue.test.ts`, `release.test.ts` |
| `api/admin/reviewQueue.ts` | added | Admin review queue view and summaries | 163 | `reviewQueue.test.ts`, `release.test.ts` |
| `api/admin/reviewDecision.ts` | added | Record and list digest-bound review decisions | 118 | `reviewDecision.test.ts` |
| `api/admin/releaseGate.ts` | added | Ported two-approval release gate | 163 | `release.test.ts` |
| `api/admin/releases.ts` | added | Create, withdraw and list releases with audit lines | 234 | `release.test.ts`, `adminAccess.test.ts` |
| `api/admin/dashboard.ts` | added | Admin dashboard counts | 55 | `dashboard.test.ts` |
| `api/admin/memory.ts` | added | In-memory `AdminStore` and dashboard source | 192 | All tests |
| `api/admin/index.ts` | added | Public exports | 12 | Typecheck |
| `api/admin/tests/helpers.ts` | added | Synthetic users, topics, queue items, actors and clock | 134 | Helper only |
| `api/admin/tests/adminAccess.test.ts` | added | Admin-only checks on every action | 92 | Self |
| `api/admin/tests/adminUsers.test.ts` | added | User listing, toggle and role change | 107 | Self |
| `api/admin/tests/reviewQueue.test.ts` | added | Review queue view and checks | 97 | Self |
| `api/admin/tests/reviewDecision.test.ts` | added | Review decision validation and saving | 149 | Self |
| `api/admin/tests/release.test.ts` | added | Gate, batch release, content change, withdrawal | 208 | Self |
| `api/admin/tests/dashboard.test.ts` | added | Dashboard counts from seeded rows | 79 | Self |
| `api/admin/tests/auditView.test.ts` | added | Audit view privacy and limits | 125 | Self |
| `api/admin/README.md` | added | Ownership, ports, admin rule and test command | 44 | Documentation |
| `api/admin/REPORT.md` | added | This report | 74 | Documentation |
| `package.json` | changed | Added `test:admin`; chained at end of `test:unit` | 2 lines changed | npm scripts |

Total: 2,570 lines across code, tests and docs. Largest file is 234 lines. No new package dependency. No SQL migration added.

## Checks

- `npx tsc --noEmit`: passed (exit 0).
- `npm run test:admin`: passed (28 tests, exit 0).
- `npm run test:unit`: passed (exit 0), including `test:admin` at the end.
- SQL migration: none added and none run, as required.
- Merge and deploy: not performed.

## Open items

1. A SQL/Turso adapter for `AdminStore`, `AuditReader` and `AdminDashboardSource` is separate integration work.
2. Wiring these actions to a Worker route layer is not part of this task; the module exposes plain functions.
3. The pilot dimension-review model and the `api/content/` per-item sign-off model overlap. One table design is needed before adapters.
4. `users` is read and written through `AdminStore`; the identity module must share the same user records in production.
