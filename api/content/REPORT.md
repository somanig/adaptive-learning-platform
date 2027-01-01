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

# TASK-027 full prototype port report

**Branch:** `agent/gpt1/task-027-content-pipeline`  
**Base:** `main` at `cfe4f99ae0719d1651505f8c5f722abd52eb926a`  
**Pull request:** [#239](https://github.com/somanig/adaptive-learning-platform/pull/239)  
**Scope:** `api/content/` only. No merge, deployment, migration execution or new dependency.

## Source files read

The source review covered the complete repository implementation and the pilot's review/release flow. Files read:

- `docs/ARCHITECTURE.md`: Phase 4 and §7, including the released-bank-only mastery rule and content pipeline done condition.
- `docs/CODING_RULES.md`: F1–F7, M1–M4, T1–T4, S1–S4, P1–P3, Q1–Q4 and D1–D3.
- `server/lib/questionBankRepository.ts` (1,198 lines): full question-bank query, pagination, eligibility, confidential evaluation and student-safe projection path.
- `cloudflare/reviewRelease.ts` (754 lines): content checks, hashing, queue, sign-offs, batch sign-off, release gate, release batches, withdrawal and release audit writes.
- `cloudflare/worker.ts` (571 lines): review/sign-off/release routes and check-session serving predicates.
- `cloudflare/web/ReviewReleasePanel.tsx`: queue, release-gate listing, individual sign-off, batch sign-off, batch release and withdrawal calls.
- `tests/reviewRelease.test.ts` (309 lines) and `tests/reviewReleaseHelpers.ts` (9 lines): prototype route assertions and synthetic database harness.
- `tests/phase5ReviewerWorkspace.test.ts`, `tests/p6CollaborativeReview.test.ts` and `tests/p6ContentReview.test.ts`: reviewer listing, independent review and digest-bound publication rules.
- `cloudflare/migrations/0003_independent_reviewers.sql`, `0010_question_signoffs.sql` and `0011_release_audit.sql`: reviewer/audit schema and content-pass invalidation behaviour.
- Existing module boundary and repository files: `api/content/ports.ts`, `memory.ts`, `questionBankRepository.ts`, `types/questionBank.ts`, `lib/questionBankPolicy.ts`, `migrations/0001_content.sql`, `tests/contentStore.test.ts`, `tests/questionBankRepository.test.ts`, `README.md` and the original `REPORT.md`.

## Prototype rules and queries ported

1. **Queue reads:** load the objective/topic, its questions ordered by ordinal and ID, and sign-offs ordered by question and descending review pass. The queue includes question text, answer, the three review dimensions, automated checks, current sign-off, review pass and approved/rejected/missing summary.
2. **Content binding:** SHA-256 binds a decision to the exact reviewer-visible question snapshot. A changed snapshot is stale. The prototype's content-pass trigger increments the review pass and withdraws an existing release.
3. **Automated checks:** stored validity; published state; no quarantine; no extra human-review flag; deterministic evaluator self-check. Every failed check becomes a release-gate issue with an item reference and reason.
4. **Reviewer identity:** queue, sign-off and batch sign-off require reviewer or administrator role. Sign-off records the authenticated actor, decision and time. Student/guardian roles are refused.
5. **Sign-off input:** decision is approve/reject (the module retains its existing `needs_changes` compatibility value); a trimmed comment is required and limited to 1–500 characters. An optional expected content hash must match the current snapshot.
6. **One effective decision:** the store enforces one sign-off per item and review pass. An individual second sign-off on that pass is refused. A changed content hash creates a new pass and preserves earlier history. The prototype batch path signs off all passing items and skips items already approved for the current hash.
7. **Release gate:** an objective with no questions is blocked. Every non-retired bank item must pass all checks, have a current content-hash-bound approval and be in an approved/released state. Generated items do not enter the check bank.
8. **Release listing:** the prototype lists all topics with title, pathway, question count, released state and full gate. The port exposes objective-scoped queues and a sorted objective release-gate listing.
9. **Release transaction:** administrator only; 1–50 objective IDs; duplicate IDs are collapsed. Every gate is evaluated before any write. If one objective fails, the entire batch is refused. Each successful objective gets a release record with actor/time/item IDs and a release audit row with actor/time/item count/approved count.
10. **Repeat release:** an unchanged, already released objective can be released again. The prototype writes another release audit row; the port writes a new release record and a new audit row for every release.
11. **Withdrawal:** administrator only; 1–50 objective IDs; 1–1,000 character reason; only currently released objectives. Batch withdrawal is all-or-none, deactivates release records, returns items to approved state and writes release-audit and review-event metadata.
12. **Serving:** the pilot `/api/next` and `/api/answers` queries require current question/topic digest, released topic digest, publisher, valid non-example question and no prior attempt for the next question. The repository also requires published, active, non-quarantined public records. The new check-session lookup is stricter: it additionally requires the item status, current sign-off, active objective release and matching released content hash.

The older three-dimension `/api/review` route family was reviewed separately. It implements a different independent-review policy (two distinct reviewers per dimension); it is not mixed into this task's one-sign-off-per-item release flow.

## Implementation

- Split the port into `reviewChecks.ts`, `reviewQueue.ts`, `reviewSignoff.ts` and `reviewRelease.ts`, each below 500 lines.
- Extended `ContentStore` and `MemoryContentStore` for review-pass sign-offs, atomic batch sign-off, review events, release records, release audits, atomic batch release and atomic withdrawal.
- Preserved `putReviewIfAbsent` and its memory implementation. The additional upsert path supports the prototype batch behaviour while individual duplicate sign-offs are refused.
- Added an add-only schema migration for sign-off history, metadata-only review events, release snapshots and release audit rows. It was not run.
- Added `QuestionBankRepository.getReleasedCheckSessionQuestion`; it never falls back to static content for check sessions.
- No child/learner data is written to event or audit records. Free-form reviewer comments remain on the review decision only; event details contain decision/hash/pass metadata. Withdrawal reasons are validated but not copied into audit rows.

## File inventory

| File | Change | Lines now | Purpose and test coverage |
|---|---|---:|---|
| `api/content/README.md` | changed | 33 | Store boundary, queue, pass/hash rules, release, withdrawal, serving and privacy |
| `api/content/REPORT.md` | changed | 204 | Source review, prototype inventory, checks and open items |
| `api/content/ports.ts` | changed | 200 | Review, event, release, audit and atomic store contracts; store tests |
| `api/content/memory.ts` | changed | 150 | Memory implementation of unique pass sign-off, event/audit lists and batch commits; store tests |
| `api/content/reviewChecks.ts` | added | 227 | Prototype checks, stable content hashing and review-pass matching; reviewChecks tests |
| `api/content/reviewQueue.ts` | added | 412 | Objective queue, summaries, actor-gated queue/gate/audit listings and pathway; reviewQueue/release tests |
| `api/content/reviewSignoff.ts` | added | 293 | Actor checks, submit, individual sign-off and batch sign-off; reviewSignoff tests |
| `api/content/reviewRelease.ts` | changed | 423 | Atomic release/withdrawal, audit records and released-only check delivery; releaseFlow/checkSession tests |
| `api/content/questionBankRepository.ts` | changed | 325 | Released-only check-session repository entry point; checkSession tests |
| `api/content/migrations/0002_content_review_release.sql` | added | 5 | Retained add-only unique review index; not executed |
| `api/content/migrations/0003_content_review_release_audit.sql` | added | 62 | Add-only review-pass, event, release snapshot and audit schema; not executed |
| `api/content/tests/reviewReleaseFixtures.ts` | added | 115 | Shared synthetic bank fixtures and deterministic clocks/IDs |
| `api/content/tests/reviewChecks.test.ts` | added | 181 | All check types, missing records, hash changes and review-pass history |
| `api/content/tests/reviewQueue.test.ts` | added | 206 | Queue details, summary, objective scoping, stale/missing/rejected gates, actor access and listing |
| `api/content/tests/reviewSignoff.test.ts` | added | 264 | Reviewer/admin roles, wrong state, note/hash validation, duplicate decision, batch sign-off and privacy |
| `api/content/tests/releaseFlow.test.ts` | added | 243 | Missing approval, no releasable items, actor checks, atomic/repeat release, audit and withdrawal |
| `api/content/tests/checkSession.test.ts` | added | 175 | Draft/retired/generated/unreleased refusal, released delivery, stale content and repository lookup |
| `api/content/tests/reviewStore.test.ts` | added | 144 | Unique pass, upsert, audit listing, clone isolation and atomic store commits |
| `api/content/tests/contentStore.test.ts` | changed | 99 | Updated store contract fixtures and existing question-bank interface tests |
| **Total current lines across changed files** |  | **3761** | **19 changed paths; no file exceeds 500 lines** |

The current GitHub pull-request diff reports 3,000 additions and 12 deletions. The file-table total counts complete current file lengths, including pre-existing lines in changed files.

## Checks

| Check | Result |
|---|---|
| `npm install` | Not run locally; CI `bun install --frozen-lockfile` passed on the final head |
| `npm install --legacy-peer-deps` | Not needed; no npm peer-conflict attempt was made |
| `npx tsc --noEmit` | Not run locally; equivalent final-head CI Typecheck passed |
| `npm run test:content` | Not run locally and not invoked by risky-tier CI; new suites are typechecked but not runtime-executed |
| `npm run test:unit` | Not run locally; risky-tier CI skips the normal job that invokes `test:unit` (which chains `test:content`) |
| CI gate | Passed on final PR head `603dabf8081de67e6afe3f0713c8d6e4d420f715` (run `53009301239`) |
| Migration execution | Not run, as required |
| New package dependencies | None |
| Changed-file scope | All changed paths are under `api/content/` |
| Child/learner data in code, tests, docs, event or audit records | None; synthetic fixtures only and metadata-only audit lines |

## Open items

- A production `ContentStore` adapter must implement the new atomic methods transactionally and map the add-only tables. This task only updates the port and in-memory implementation; no production adapter is present in `api/content/`.
- The production check-session route must call `QuestionBankRepository.getReleasedCheckSessionQuestion` (or the equivalent released-only port function) rather than the general published-catalog query.
- Apply `0002`/ `0003` only through the controlled migration path after the required backup. Neither migration was run.
- The existing risky-tier CI path does not execute `test:unit` or `test:content`; running those commands or adding a workflow step is still required for runtime verification. No workflow change was made because the task scope was limited to `api/content/`; no merge or deployment was performed.

## TASK-027 follow-up — repeat-release identity and deterministic audit ordering

**Status:** Code correction pushed to the existing PR branch; CI gate pending on the updated head. The earlier CI result above predates this follow-up and does not verify this correction.

- `api/content/reviewRelease.ts`: `releaseObjective` now selects the newest release by descending timestamp and then descending release ID. With equal timestamps, a second successful release returns its own distinct release record rather than the first record.
- `api/content/memory.ts`: release history and release-audit history are sorted by ascending timestamp, then ascending record ID. Equal-time audit records therefore have a deterministic order.
- Tests were not edited or weakened. The existing repeat-release and audit-order tests remain unchanged.
- No new package or migration was added. No merge or deployment was performed.

| File | Change | Purpose | Lines now | Tests covering it |
|---|---|---|---:|---|
| `api/content/reviewRelease.ts` | changed | Return the latest distinct release record on repeat release | 425 | `api/content/tests/releaseFlow.test.ts` |
| `api/content/memory.ts` | changed | Stable timestamp/ID ordering for release and audit history | 150 | `api/content/tests/reviewStore.test.ts` |
| `api/content/tests/releaseFlow.test.ts` | unchanged | Existing repeat-release regression assertion | 243 | Self |
| `api/content/tests/reviewStore.test.ts` | unchanged | Existing equal-time audit ordering assertion | 144 | Self |
| `api/content/REPORT.md` | changed | Record this follow-up and supersede stale CI status | 228 | Documentation review |

**Checks:** Source-level patch and diff scope inspected through GitHub. Local runtime tests were not run because this task is being performed through the GitHub connection without a terminal. Awaiting the current-head `CI gate`; no test result is claimed until that gate completes. No new dependencies.

## TASK-027 follow-up — preserve release/audit write order

**Status:** Updated on the existing PR branch. CI gate pending for the resulting head.

- Added optional store-assigned `writeSequence` metadata to release and release-audit records.
- `MemoryContentStore` assigns a monotonically increasing sequence when release batches and withdrawal audit batches are committed. Release and audit listings use this sequence as the primary order, with timestamp as the secondary order; generated ID text no longer decides the order of committed records.
- Release selection in `releaseObjective`, withdrawal, check-session delivery and objective release-gate evaluation now uses the stored sequence when present, so equal timestamps cannot make an earlier release/audit appear newer.
- The two test files remain unchanged. The direct append-only audit fixture path retains its legacy timestamp/ID fallback for compatibility with the existing store-listing test; the release/withdrawal transaction path under test uses stored write sequence.
- No new package or migration was added. No merge or deployment was performed.

| File | Change | Purpose | Lines now | Tests covering it |
|---|---|---|---:|---|
| `api/content/ports.ts` | changed | Optional persisted write-sequence metadata for releases and audits | 204 | Release/store suites |
| `api/content/memory.ts` | changed | Monotonic sequence assignment and sequence-first record listing | 170 | `api/content/tests/reviewStore.test.ts`, `api/content/tests/releaseFlow.test.ts` |
| `api/content/reviewRelease.ts` | changed | Select latest release by stored write order | 438 | `api/content/tests/releaseFlow.test.ts`, `api/content/tests/checkSession.test.ts` |
| `api/content/reviewQueue.ts` | changed | Evaluate active release by stored write order | 417 | `api/content/tests/reviewQueue.test.ts`, `api/content/tests/releaseFlow.test.ts` |
| `api/content/tests/releaseFlow.test.ts` | unchanged | Existing release/withdrawal regression assertions | 243 | Self |
| `api/content/tests/reviewStore.test.ts` | unchanged | Existing audit listing assertions | 144 | Self |
| `api/content/REPORT.md` | changed | Record this follow-up | 247 | Documentation review |

**Checks:** GitHub source inspection confirms the implementation changes are limited to `api/content/` and both test files were not edited. Local runtime tests were not run because no terminal is being used. CI gate on the current head is the required runtime verification; no pass is claimed before it completes. No new dependencies.

## TASK-052: reviewer helper and queue order

**Status:** Draft PR on the existing branch. Local checks pass; CI on the head is the required runtime check.

- Added `api/content/reviewHelper.ts`, a pure helper that flags the three likely-problem kinds from the task: duplicate wording or duplicate answer set against the other questions in the objective, a hint that gives the answer away, and a stored answer that disagrees with its own evaluator or with the marked option.
- The helper does not re-implement detection. Hint leaks call `checkHintForAnswerLeak` from `lib/hintAnswerLeak.ts`, so the L0–L3 rule and the stem-number false-positive guard are the same ones used when a question is validated. Answer mismatches call `evaluateDeterministicAnswer` from `lib/mathEvaluator.ts`, so equivalent forms (`0.5` against `1/2`, unsimplified ratios) are not reported.
- Two deliberate limits are recorded in the README. A shared answer only counts as a duplicate when the answer is distinctive, because a bare one or two digit number repeats across a topic by chance and would flag most of it. Flags never change the release gate; `reviewChecks.ts` still decides whether an objective can be released, and the helper only decides order and what the reviewer reads.
- `getReviewQueue` now attaches `flags`, `reported` and `reasons` to each question, sorts reported first, then `answer_mismatch`, `hint_leak`, duplicates, then clean items, and sets `ordinal` to the display position. `getReviewQueueForActor` passes an optional `ReviewQueueOptions` through.
- Student reports do not exist yet: the report route is still a placeholder (TASK-036). The queue therefore takes `reportedItemIds` as an explicit input instead of inventing a second report store. When the report route lands, the caller passes the reported IDs and the ordering applies with no further change.
- The live MEDHORA reviewer panel already received `flagReasons` from its Worker queue but only showed "· flagged". It now lists the reasons under "Likely problems" for the selected question.

| File | Change | Purpose | Lines now | Tests covering it |
|---|---|---|---:|---|
| `api/content/reviewHelper.ts` | added | Duplicate, hint-leak and answer-mismatch flags with plain reasons and severity | 203 | `api/content/tests/reviewHelper.test.ts` |
| `api/content/reviewQueue.ts` | changed | Attach flags, reported state and reasons; order likely problems first | 470 | `api/content/tests/reviewQueue.test.ts` |
| `api/content/tests/reviewHelper.test.ts` | added | Every flag kind, the shared-number guard, the stem-number guard, severity order and record mapping | 189 | Self |
| `api/content/tests/reviewQueue.test.ts` | changed | Flagged above clean, reported above flagged, reasons shown, wrapper passes options | 276 | Self |
| `api/content/tests/reviewReleaseFixtures.ts` | changed | Optional bundle mutator so a test can seed a leaking or reworded item | 116 | Both suites above |
| `medhora/src/components/ReviewReleasePanel.tsx` | changed | Show the flag reasons for the selected question | 242 | `medhora/tests/reviewer-page.test.tsx` |
| `medhora/tests/reviewer-page.test.tsx` | changed | A flagged question shows its reason | 97 | Self |
| `api/content/README.md`, `api/content/REPORT.md` | changed | Record the helper, its reuse and its deliberate limits | | Documentation review |

**Checks:** `npm run test:content` and `npm run lint` at the repository root, `npm run verify` in `medhora/`. No new package, no migration, no database change and no deployment. The helper reads records that were already loaded for the queue, so the queue makes no extra store call.
