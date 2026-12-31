# TASK-014 implementation report

**Branch:** `agent/gpt6/task-014-content-module`  
**Base:** rebased on `main` at `8bd0db3` (includes shared, practice, identity and guardian scripts)  
**Status:** READY FOR REVIEW — full prototype port with tests passing locally.

## Work completed

- Ported the full `server/lib/questionBankStaticFallback.ts` behaviour into `api/content/staticFallback.ts`, including the server corpus, P6 generated public/private banks, worked examples and deterministic evaluation.
- Ported `server/lib/questionBankRepository.ts` into `api/content/questionBankRepository.ts` plus `memoryQuestionBank.ts`, `lib/repositoryQuery.ts` and the extended `ContentStore` in `ports.ts`. Firestore access and Firebase dependencies are gone; the repository uses `ContentStore` and falls back to static data when no store is configured.
- Ported `server/lib/questionBankValidator.ts` into small files under `api/content/lib/validator/` with a small barrel `lib/questionBankValidator.ts`.
- Ported the audit data/rules used by the validator into `lib/auditDecisions.ts` and `lib/questionBankAudit.ts`, and the L0-L3 leak guard into `lib/hintAnswerLeak.ts`.
- Ported migration data preparation and the store-backed migration runner into `lib/questionBankMigrationPrepare.ts`, `lib/questionBankMigration.ts` and `questionBankMigration.ts`.
- Copied the data needed by the ported code into `api/content/data/` and byte-identical prototype data copies into `api/content/vendor/data/`. The `api/content/src/` files are small internal re-export shims so the copied vendor data resolves its relative type/data imports inside `api/content/`, not from repository-root `src/` or `server/`. No file in `api/content/` depends on `src/`, `server/` or `cloudflare/`, and there is no Firebase or Gemini import.
- Added add-only question-bank record tables to `migrations/0001_content.sql` because the ported repository needs them behind `ContentStore`; the original four architecture tables are kept. No `item_keys` table was added and no migration was run.
- Added real ported tests for fallback, repository, validator/audit, migration and leak guard, plus interface tests for the extended store.
- Kept all existing root scripts after rebasing on `main`; `test:content` is added and chained at the end of `test:unit` after `test:shared`, `test:practice`, `test:identity` and `test:guardian`.

## File inventory

| File | Change | Purpose | Lines now | Tests covering it |
|---|---|---|---:|---|
| `api/content/README.md` | changed | Module ownership, store boundary, migration and test notes | 31 | Documentation review |
| `api/content/REPORT.md` | changed | This report | 104 | Documentation review |
| `api/content/data/curriculum.ts` | unchanged | Sanitized client curriculum accessors | 31 | `curriculum.test.ts` |
| `api/content/data/curriculumCatalog.ts` | unchanged | Full curriculum catalogue data | 18,194 | `curriculum.test.ts`, repository tests |
| `api/content/data/fullCurriculum.ts` | changed | Re-export wrapper for the copied full curriculum | 1 | migration/validator/fallback tests |
| `api/content/data/generatedP6Objectives.ts` | unchanged | Generated P6 objective data | 6 | `curriculum.test.ts`, fallback tests |
| `api/content/data/generatedP6QuestionBank.private.json` | added, copied | Prototype generated P6 confidential evaluator bank (data file) | 0 (single line, no trailing newline) | fallback tests |
| `api/content/data/generatedP6QuestionBank.public.json` | added, copied | Prototype generated P6 public bank (empty list, data file) | 0 (single line, no trailing newline) | fallback tests |
| `api/content/data/moeSyllabus2025.ts` | added, copied | MOE syllabus topics and helpers | 1,070 | migration/validator tests |
| `api/content/index.ts` | changed | Public module exports | 8 | Type-check |
| `api/content/lib/auditDecisions.ts` | added | Ported hint/placeholder/near-duplicate audit decisions | 489 | `validator.test.ts` |
| `api/content/lib/hintAnswerLeak.ts` | added | Ported L0-L3 deterministic answer-leak guard | 274 | `hintAnswerLeak.test.ts`, validator tests |
| `api/content/lib/mathEvaluator.ts` | unchanged | Deterministic answer evaluator | 271 | Fallback and validator tests |
| `api/content/lib/questionBankAudit.ts` | added | Ported audit classification and quarantine rules | 120 | `validator.test.ts`, validator |
| `api/content/lib/questionBankMigration.ts` | added | Store-backed migration runner and dry-run path | 86 | `questionBankMigration.test.ts` |
| `api/content/lib/questionBankMigrationPrepare.ts` | added | Ported migration report/bundle preparation | 357 | `questionBankMigration.test.ts`, `validator.test.ts` |
| `api/content/lib/questionBankPolicy.ts` | unchanged | Student-delivery eligibility and fallback policy | 149 | Policy, fallback and repository tests |
| `api/content/lib/questionBankValidator.ts` | added | Validator public barrel | 15 | Type-check and validator tests |
| `api/content/lib/repositoryQuery.ts` | added | Query normalization, matching, equality helpers | 156 | Repository/migration tests |
| `api/content/lib/validator/buildCanonicalQuestionBundle.ts` | added | Ported canonical bundle builder | 242 | Migration/validator tests |
| `api/content/lib/validator/buildWorkedExampleCatalogRecord.ts` | added | Ported worked-example record builder | 32 | Migration/validator tests |
| `api/content/lib/validator/identifiers.ts` | added | Validator identifiers, difficulty, provenance, hashing helpers | 134 | `validator.test.ts` |
| `api/content/lib/validator/publicQuestion.ts` | added | Public/student question projection | 78 | Migration/repository tests |
| `api/content/lib/validator/validateQuestionInput.ts` | added | Ported question input validation checks | 254 | `validator.test.ts` |
| `api/content/memory.ts` | changed | `MemoryContentStore` extends the ported store | 73 | `contentStore.test.ts` |
| `api/content/memoryQuestionBank.ts` | added | Ported in-memory question-bank store logic | 277 | `contentStore.test.ts`, repository/migration tests |
| `api/content/migrations/0001_content.sql` | changed | Add-only schema incl. question-bank record tables | 86 | Not run; migration execution is prohibited |
| `api/content/ports.ts` | changed | Extended `ContentStore` with question-bank record methods | 140 | `contentStore.test.ts`, repository/migration tests |
| `api/content/questionBankMigration.ts` | added | Migration public barrel | 2 | Type-check |
| `api/content/questionBankRepository.ts` | added | Ported repository using `ContentStore` and static fallback | 309 | `questionBankRepository.test.ts`, migration tests |
| `api/content/repository.ts` | unchanged | Curriculum/content lookup facade | 46 | `repository.test.ts` |
| `api/content/src/data/generatedP6Objectives.ts` | added | Internal re-export shim for copied vendor data | 1 | Type-check/fallback tests |
| `api/content/src/data/moeSyllabus2025.ts` | added | Internal re-export shim for copied vendor data | 1 | Type-check/migration tests |
| `api/content/src/types/domain.ts` | added | Internal re-export shim for copied vendor data | 1 | Type-check/all content tests |
| `api/content/staticFallback.ts` | changed | Full ported static fallback corpus and evaluator | 227 | `staticFallback.test.ts`, repository tests |
| `api/content/tests/contentStore.test.ts` | changed | Existing store tests plus new interface/upsert tests | 98 | Self |
| `api/content/tests/curriculum.test.ts` | unchanged | Curriculum lookup tests | 20 | Self |
| `api/content/tests/hintAnswerLeak.test.ts` | added | Ported L0-L3 leak guard tests | 44 | Self |
| `api/content/tests/questionBankMigration.test.ts` | added | Ported migration/count/idempotency/fallback tests | 234 | Self |
| `api/content/tests/questionBankPolicy.test.ts` | unchanged | Static fallback/eligibility policy tests | 20 | Self |
| `api/content/tests/questionBankRepository.test.ts` | added | Ported repository/evaluation/safety tests | 231 | Self |
| `api/content/tests/repository.test.ts` | unchanged | Content repository facade tests | 26 | Self |
| `api/content/tests/staticFallback.test.ts` | added | Ported static fallback/security evaluation tests | 134 | Self |
| `api/content/tests/validator.test.ts` | added | Ported validator/audit assertions | 169 | Self |
| `api/content/types/domain.ts` | unchanged | Shared domain types | 832 | Curriculum, repository and validator tests |
| `api/content/types/questionBank.ts` | unchanged | Question-bank record types | 441 | Policy, repository and validator tests |
| `api/content/vendor/data/curriculum.ts` | added, copied | Prototype full server curriculum with practice items | 1,651 | migration/validator/fallback tests |
| `api/content/vendor/data/curriculumMeta.ts` | added, copied | Prototype objective enrichments for full curriculum | 709 | migration/validator tests |
| `api/content/vendor/data/syllabusBatches/lessonFactory.ts` | added, copied | Prototype lesson factory for syllabus batches | 196 | migration/validator tests |
| `api/content/vendor/data/syllabusBatches/p1p2.ts` | added, copied | Prototype P1-P2 lesson data | 2,362 | migration/validator tests |
| `api/content/vendor/data/syllabusBatches/p3.ts` | added, copied | Prototype P3 lesson data | 1,496 | migration/validator tests |
| `api/content/vendor/data/syllabusBatches/p4.ts` | added, copied | Prototype P4 lesson data | 1,984 | migration/validator tests |
| `api/content/vendor/data/syllabusBatches/p5Foundation.ts` | added, copied | Prototype P5 Foundation lesson data | 2,296 | migration/validator tests |
| `api/content/vendor/data/syllabusBatches/p5Standard.ts` | added, copied | Prototype P5 Standard lesson data | 1,321 | migration/validator tests |
| `api/content/vendor/data/syllabusBatches/p6.ts` | added, copied | Prototype P6 lesson data | 1,811 | migration/validator tests |
| `api/content/vendor/data/syllabusLessons2025.ts` | added, copied | Prototype new 2025 syllabus lesson mapping | 1,808 | migration/validator tests |
| `package.json` | changed | Keep main scripts; chain `test:content` in `test:unit` | 72 | CI unit command |

**Total lines in `api/content/`:** 41,148 (including copied data files and pre-existing types/data).  
**Ported logic + tests + docs added/changed outside copied data/types:** about 3,400 lines.

## Checks

| Check | Result |
|---|---|
| `npm install` | Failed with npm peer-dependency conflict between `tsx`/`vite` esbuild peers (exit 1). |
| `npm install --legacy-peer-deps` | Passed (exit 0) after rebasing on `8bd0db3`; installed dependencies locally. |
| `npm install --no-save --legacy-peer-deps eslint@10.17.0` | Passed; added the already-locked `eslint` locally so the existing test import resolves without changing `package.json`. |
| `npx tsc --noEmit` | Passed (exit 0) after rebase. |
| `npx tsx --test api/content/tests/*.test.ts` | Passed after rebase: 36 tests, 36 pass, 0 fail (exit 0). |
| `npm run test:unit` | Passed (exit 0) after rebasing on `8bd0db3`: verification, existing unit tests, `test:shared`, `test:practice`, `test:identity`, `test:guardian` and `test:content` (36 content tests pass). |
| `bun install --frozen-lockfile` | Not usable locally: this VM has bun 1.3.14, which cannot parse the repository's lockfile version 2 written for bun 1.5.0 in CI. CI will run the locked install. |
| Migration execution | Not run, as required. |
| Firestore/Gemini imports under `api/content/` | None. No dependency on repository-root `src/`, `server/` or `cloudflare/`. |
| New package dependencies | None. |

## Open items and notes

- The prototype `FirestoreQuestionBankStore` class is intentionally not ported because TASK-014 requires removing Firestore access. The store-backed path is covered by `MemoryContentStore`; a future Turso adapter can implement the extended `ContentStore`.
- The SQL migration adds six add-only tables (`question_bank_public`, `question_bank_confidential`, `question_bank_versions`, `question_bank_validation`, `question_bank_worked_examples`, `question_bank_migrations`) because the full ported repository needs persistence for those records behind `ContentStore`. They define schema only; no answers or data are seeded. No `item_keys` table was added.
- The repository keeps the prototype fallback-reason strings (`firebase_admin_not_configured`, `firestore_question_bank_empty`) for behaviour compatibility even though no Firebase code remains.
- No merge and no deployment were performed.

---

# TASK-027 implementation addendum

**Branch:** `agent/gpt1/task-027-content-pipeline`  
**Base:** `main` at `cfe4f99ae0719d1651505f8c5f722abd52eb926a`  
**Scope:** `api/content/` only. No merge, deployment or migration execution.

## Source files read

- `docs/ARCHITECTURE.md`: Phase 4 and §7 content pipeline requirements.
- `docs/CODING_RULES.md`: module ownership, strict typing, fail-closed policy, privacy, tests and add-only migration rules.
- `server/lib/questionBankRepository.ts`: repository behaviour and student-delivery eligibility.
- `api/content/ports.ts`, `memory.ts`, `questionBankRepository.ts`, `README.md`, `REPORT.md`, `migrations/0001_content.sql`, and `tests/questionBankRepository.test.ts`.
- Prototype review/release implementation and tests: `cloudflare/reviewRelease.ts`, `tests/reviewRelease.test.ts`, `tests/reviewReleaseHelpers.ts`, `cloudflare/migrations/0003_independent_reviewers.sql`, and `cloudflare/migrations/0011_release_audit.sql`.

## Work completed

- Added reviewer-role-gated submission of draft bank items to the review queue.
- Added one reviewer decision per item, recording reviewer ID, decision, notes and time. Duplicate sign-offs are refused.
- Added an objective release gate: every non-retired bank item must have exactly one approval. Generated items are excluded.
- Added release records containing objective, item IDs, actor and time. Released bank items transition to `released`.
- Added fail-closed check-session lookup. Draft, in-review, approved-but-unreleased, retired and generated items are refused. A released item must also be present in an objective release record.
- Extended `ContentStore` and `MemoryContentStore` with `putReviewIfAbsent`.
- Added an add-only unique index migration. It was not run.
- Added isolated synthetic tests for full flow, role refusal, duplicate sign-off, incomplete release, actor/time and check delivery.
- No dependency or root package script change. The existing `test:unit` script already includes `test:content`.

## TASK-027 file inventory

| File | Lines | Purpose and test coverage |
|---|---:|---|
| `api/content/ports.ts` | 142 | Adds the unique-review write capability to `ContentStore`; type-checked by module tests |
| `api/content/memory.ts` | 81 | In-memory duplicate-decision guard; covered by review-flow tests |
| `api/content/reviewRelease.ts` | 229 | Queue submission, reviewer decisions, objective release and check-session policy; covered by review-flow tests |
| `api/content/tests/reviewRelease.test.ts` | 121 | Full flow, non-reviewer refusal, duplicate sign-off, incomplete release, release actor/time, draft/retired/unreleased refusal, released item delivery |
| `api/content/migrations/0002_content_review_release.sql` | 5 | Add-only unique index; not executed |
| `api/content/README.md` | 42 | Module/store description plus review, release and check-delivery policy |
| `api/content/REPORT.md` | 160 | Original TASK-014 report plus this TASK-027 addendum |
| **Total** | **780** | |

The line counts above are the observed counts at the time this addendum was written; the report count is approximate because it includes this table itself.

## Checks

| Check | Result |
|---|---|
| `npm install` | Not run; repository dependencies were not installed in this environment |
| `npm install --legacy-peer-deps` | Not run |
| `npx tsc --noEmit` | Not run locally; CI verification is required |
| `npm run test:content` | New test file added; not run locally |
| `npm run test:unit` | Existing script includes `npm run test:content`; not run locally |
| CI gate | Pending pull-request workflow |
| Migration execution | Not run, as required |
| Changed-file scope | All seven changed paths are under `api/content/` |
| New package dependencies | None |

## Open items

- CI must pass typecheck, `test:content` and `test:unit` on the pull request before this work is considered ready.
- The production `ContentStore` adapter must implement `putReviewIfAbsent` transactionally; the in-memory implementation enforces the invariant synchronously.
- The unique index migration must be applied only through the controlled migration path after a restore point.
- The current module exposes a check-session item policy function; its eventual route/session caller must use this function rather than the general practice-delivery query.
