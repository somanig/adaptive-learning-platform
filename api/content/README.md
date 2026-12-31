# Content module

The content module owns curriculum metadata, question-bank policy, static fallback evaluation, validation/audit rules, migration preparation and review/release policy. It is plain TypeScript and has no Firestore or Gemini dependency. No file in this module imports from `src/`, `server/` or `cloudflare/`.

## Store boundary

`ContentStore` in `ports.ts` defines asynchronous reads and writes for content items, reviews, releases, generated items, public and confidential question records, validation records, versions, worked examples and migration reports. `putReviewIfAbsent` provides the one-decision-per-item invariant at the persistence boundary. `MemoryContentStore` implements the same contract for deterministic tests.

## Review and release

`reviewRelease.ts` implements reviewer-only queue submission, one immutable decision per item, objective release gates and release records. A release requires every non-retired bank item for the objective to have exactly one approval. Release records include the objective, item set, actor and timestamp. Generated items are excluded from this release path.

## Check-session delivery

`getCheckSessionItem` fails closed: only a bank item with released status and a matching objective release record can be returned. Draft, in-review, approved-but-unreleased, retired and generated items are refused. Check-session callers must use this policy function rather than the general practice question query.

## SQL schema

`migrations/0001_content.sql` defines the base content schema. `migrations/0002_content_review_release.sql` adds the unique one-review-per-item index. Migrations are add-only and are not run by this task.

## Tests

Run `npm run test:content` for content-module tests. The root `test:unit` command already includes `npm run test:content`; no package script change is needed.
