# Content module

The content module owns curriculum metadata, question-bank policy, static fallback evaluation, validation/audit rules, migration data preparation and the content persistence boundary. It is plain TypeScript and has no Firestore or Gemini dependency. No file in this module imports from `src/`, `server/` or `cloudflare/`.

## Store boundary

`ContentStore` in `ports.ts` defines asynchronous reads and writes for:

- content items, reviews, releases and generated items
- public question records, confidential evaluator records and validation records
- question versions, worked-example catalog records and migration reports

`MemoryContentStore` in `memory.ts` is the deterministic in-memory implementation used by tests. It extends the prototype-compatible `InMemoryQuestionBankStore` logic in `memoryQuestionBank.ts`. A production Turso adapter can implement the same interface without changing the repository or migration runner.

## Repository and fallback

`QuestionBankRepository` in `questionBankRepository.ts` ports the prototype repository behaviour: normalized filters, cursor pagination, published-only guards, confidential lookup and evaluation, validation/worked-example queries and graceful static fallback when no store is configured.

`staticFallback.ts` keeps both the student-safe catalog lookup and the full server fallback corpus/evaluator. The full corpus is built from the copied curriculum data and the copied generated P6 public/private banks.

## Migration and validation

`lib/questionBankMigrationPrepare.ts` builds canonical question bundles, validation records, worked examples and the migration report. `lib/questionBankMigration.ts` runs a dry run, or writes bundles through `ContentStore.upsertBundlesIdempotent`. `lib/questionBankValidator.ts` and its small `lib/validator/*` files port the prototype validation and canonical bundle logic. `lib/questionBankAudit.ts` and `lib/auditDecisions.ts` port hint-leak classification and quarantine rules. `lib/hintAnswerLeak.ts` ports the deterministic L0-L3 leak guard.

## SQL schema

`migrations/0001_content.sql` is add-only. It has the `items`, `item_reviews`, `releases` and `generated_items` tables from the architecture, plus add-only tables for the ported question-bank public/confidential/version/validation/worked-example/migration records. The migration only defines schema; it does not seed data and is not run here. Answer/evaluator data stays in the existing public content files; no `item_keys` table was added.

## Tests

Run `npm run test:content` for the content-module tests. The root `test:unit` command includes this script so pull-request CI runs the same suite.

## Review queue and release flow (TASK-027)

`reviewRelease.ts` adds reviewer-only queue submission, one immutable decision per item, objective release gates and release records. A reviewer decision records the reviewer ID, decision, notes and timestamp. A second decision for the same item is refused.

An objective release requires every non-retired bank item for that objective to have exactly one approval. The release record names the objective, included item IDs, releasing actor and time. Generated items are not eligible for this check-bank release path.

Check-session callers must use `getCheckSessionItem`. It fails closed unless the item is a bank item with released status and is named in an objective release record. Draft, in-review, approved-but-unreleased, retired and generated items are refused.

`migrations/0002_content_review_release.sql` adds a unique index enforcing one review row per item. It is add-only and was not executed. A production `ContentStore` adapter must implement `putReviewIfAbsent` transactionally.


## Review queue and objective release flow

The review pipeline is implemented behind the existing `ContentStore` boundary. It does not import the pilot Worker, Firebase, Firestore, or network clients.

- `reviewChecks.ts` ports the prototype checks for stored validity, published state, clear quarantine, no additional human-review flag, and deterministic evaluator self-check. It hashes the reviewer-visible bank snapshot with SHA-256.
- `reviewQueue.ts` lists bank items for one objective, attaches current and historical sign-offs, calculates approved/rejected/missing counts, evaluates release blockers, and lists objective release gates.
- `reviewSignoff.ts` accepts reviewer or administrator actors, moves draft items into review, saves one effective decision per item/content pass, and ports the prototype batch sign-off of all passing items. Notes are required and limited to 500 characters.
- A changed content hash starts a new review pass. Old decisions remain as history but cannot approve the changed snapshot. A second individual decision on the same pass is refused; the prototype's batch path can update an existing non-approved sign-off for that pass.
- `reviewRelease.ts` releases one or more objectives atomically. Every non-retired bank item must pass every review check and have a current approval. Generated items are excluded. Releasing an already released, unchanged objective is allowed and writes another release record and audit row, matching the pilot behaviour.
- Withdrawal is administrator-only, requires a 1–1000 character reason, and is all-or-none for a batch. It deactivates the release and returns released items to approved state.
- `getCheckSessionItem` and `QuestionBankRepository.getReleasedCheckSessionQuestion` fail closed unless the item is a released bank item, has a current approval, is student-eligible, and belongs to an active objective release whose content hash still matches. Static fallback and generated items are not used by this check-session lookup.

## Audit and privacy

Review events contain only action, actor ID, objective/item IDs, timestamps, decision metadata, content hash and review pass. They do not copy free-form reviewer comments, question text, answers, learner identifiers or learner activity. Release audit rows contain action, objective, actor, time, item count and approved count; free-form withdrawal reasons are validated but are not copied into audit details.

The store exposes objective-scoped review-event and release-audit listing queries for reviewer/admin reporting. The migration `0003_content_review_release_audit.sql` adds the review-pass sign-off, metadata-only event, release snapshot and release audit tables. It is add-only and was not executed.

## Tests

The prototype assertions are ported into separate suites for review checks, queue/gates, sign-offs and batch sign-off, release/withdrawal, store invariants and released-only check-session delivery. Tests use synthetic bank records only. Run `npm run test:content`; the root `test:unit` script includes it.
