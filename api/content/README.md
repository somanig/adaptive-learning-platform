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
