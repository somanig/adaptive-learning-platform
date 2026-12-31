# TASK-022 report: Turso adapters for content, guardian, admin and learning

Agent: freebuff. Branch `agent/freebuff/task-022-turso-domain-adapters` from main. No merge, no deploy, no migration run, no live Turso access.

## Sources read

- `docs/AGENT_CONTEXT.md`, `docs/CODING_RULES.md`, `docs/tasks/TASK-021-035.md` (TASK-022 block), `docs/ARCHITECTURE.md` sections 5.2, 5.3, 5.4, 5.5
- Ports and stores: `api/content/ports.ts`, `api/content/memory.ts`, `api/content/memoryQuestionBank.ts`, `api/content/lib/repositoryQuery.ts`, `api/content/lib/questionBankPolicy.ts`, `api/content/lib/validator/publicQuestion.ts`, `api/content/types/questionBank.ts`, `api/content/types/domain.ts`; `api/guardian/ports.ts`, `api/guardian/memory.ts`, `api/guardian/deletion.ts`, `api/guardian/export.ts`; `api/admin/ports.ts`, `api/admin/memory.ts`, `api/admin/reviewQueue.ts`, `api/admin/reviewChecks.ts`, `api/admin/releases.ts`; `api/learning/ports.ts`, `api/learning/memory.ts`, `api/learning/engine.ts`
- Existing migrations: `api/content/migrations/0001_content.sql`, `0002`, `0003`; `api/guardian/migrations/0001_guardian.sql`; `api/identity/migrations/0001_identity.sql`; `api/learning/migrations/0001_learning.sql`; `medhora/migrations/0001_users_and_profiles.sql`, `0003_curriculum.sql`, `0004_practice.sql`, `0005_medhora_profiles.sql`, `0006_guardian.sql`; `cloudflare/migrations/0001_init.sql`, `0003_independent_reviewers.sql`, `0004` to `0006`, `0010`, `0011`
- What to port: `server/lib/questionBankRepository.ts`, `cloudflare/database.ts`, and the guardian and admin tables added by TASK-012
- TASK-021 files: `api/adapters/sqlClient.ts`, `api/adapters/turso/{rows,shared,identity,practice}.ts`, `api/adapters/turso/tests/fakeSqlClient.ts`

## Files

| File | Change | Purpose | Lines now | Tests covering it |
|---|---|---|---:|---|
| `api/adapters/turso/contentQuestionBank.ts` | added | `TursoQuestionBankStore` for the question bank half of `ContentStore` | 340 | `tests/content.test.ts` |
| `api/adapters/turso/content.ts` | added | `TursoContentStore` for items, reviews, events, releases, audits and generated items | 434 | `tests/content.test.ts` |
| `api/adapters/turso/guardian.ts` | added | `TursoGuardianStore` and `TursoAuditSink` for links, consents, requests and the learner boundary | 466 | `tests/guardian.test.ts` |
| `api/adapters/turso/admin.ts` | added | `TursoAdminStore` for users, topics, review queue, decisions, releases and audit | 299 | `tests/admin.test.ts` |
| `api/adapters/turso/learning.ts` | added | `TursoAttemptsReader` and `TursoMasteryStore` | 176 | `tests/learning.test.ts` |
| `api/adapters/turso/tests/content.test.ts` | added | Pagination cursor, unpublished lookup, sign-off and item writes, release lookup and withdrawal | 207 | itself |
| `api/adapters/turso/tests/guardian.test.ts` | added | Consent join, pending link and activation, learner boundary, delete with one audit line and no child data | 200 | itself |
| `api/adapters/turso/tests/admin.test.ts` | added | Users, queue and decision mapping, release commit and safe audit | 175 | itself |
| `api/adapters/turso/tests/learning.test.ts` | added | Mastery mapping, read-only attempts reader, mastery written only through the engine store | 192 | itself |
| `api/adapters/turso/README.md` | added | Adapter table, rules, guardian table choice, test command | — | — |
| `api/adapters/turso/REPORT.md` | added | This report | — | — |
| `api/adapters/README.md` | changed | Points to the TASK-022 adapters | — | — |
| `docs/AGENT_TASKS.md` | changed | Moved TASK-022 block with review status and agent report | — | — |
| `docs/tasks/TASK-021-035.md` | changed | Removed the moved TASK-022 block | — | — |

Total new code and tests: 2,289 lines. Largest file is 466 lines. No port method shape changed. No new package. No migration added or run.

## Rules and decisions

### `guardian_links` reconciliation

Two tables exist: `api/identity` (`guardian_id`, `child_id`, `linked_at`, active by presence) and `api/guardian`/`medhora` (`id`, `guardian_user_id`, `learner_id`, `link_code`, `status` pending/active/revoked, timestamps). The adapter uses the **`api/guardian` table** for `GuardianStore`. It is the only one that fits the port: the port needs pending links with a code, activation, revocation, and scoped link reads. The TASK-021 identity adapter still reads the `api/identity` table for role checks. **Gopal must confirm one table and the owner of the identity reader**; this task does not change the identity adapter or add a migration.

### Schema gaps and mappings (all noted for Gopal)

1. **Guardian learner boundary**: there is no unified `learners` table yet. `getLearnerProfile`, `listLearnerAttempts` and their deletes read `medhora_profiles`, `practice_attempts` and `users`. This crosses table ownership. A later migration should either add `learners` or route these reads through `api/identity` and `api/practice` stores.
2. **Admin tables**: `api/admin` has no migration. The adapter maps `AdminStore` to the pilot tables (`users`, `topics`, `questions`, `reviews`, `release_audit`) and shared `audit_log`. `users` has no `created_at`; the adapter reads it from `account_profiles` when present and uses `''` otherwise. `reviews` has no `id`; the adapter derives a stable id from `(question_id, dimension, uid)`. Queue flags and prompt/answer come from `public_json`, `private_json` and `review_json`. `AdminReleaseRecord.active` is derived from `topics.release_digest` matching the release digest. Admin decisions and content sign-offs remain two models, as noted in TASK-019.
3. **Content releases**: `releases` and `content_release_snapshots` are joined for lookup. Order is by `rowid` (insertion order) because the tables have no write sequence column. `ItemReview` has no id, so `content_review_signoffs.id` is `${itemId}:${reviewPass}`.
4. **Learning attempts**: `attempts` has no `outcome` or `mode` column (TASK-021 gap), so `AttemptsReader` omits `skipped`, `isInvalidFormat` and `isUnavailable`. `itemReleased` joins the content `items.status` and fails closed when the item is missing. This crosses module table ownership for a read port.
5. **Content question bank**: records are whole JSON payloads, so filters and pagination run in TypeScript over rows ordered by id. Move to SQL JSON filters later if the bank grows.

## Checks

- `npm run test:adapters`: 29 tests, 29 pass, 0 fail.
- `npx tsc --noEmit`: pass.
- `node scripts/checkRepoSafety.mjs`: pass.
- `node scripts/verifyDocsLinks.mjs --all-docs`: pass (101 files, no broken links).
- No migration run. Nothing deployed. PR open, not merged; CI is left to the integrator.

## Open items for Gopal

- Confirm the single `guardian_links` table (chosen: `api/guardian`) and retire or redirect the identity reader.
- Confirm the admin table mapping or approve a small add-only admin migration for `reviews.id` and `users.created_at`.
- Decide the unified `learners` table before wiring guardian export and delete to the new Worker.
