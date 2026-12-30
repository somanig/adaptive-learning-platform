# P6 Draft Content Import — 30 December 2026

## Scope

This change ports the isolated P6 Standard/Foundation draft question batches from the earlier question-bank generator branch into the current `main` architecture. It intentionally excludes the unrelated Cloudflare application, migrations, and backend changes from that divergent branch.

- 15 additional P6 microtopics: 6 Standard and 9 Foundation.
- 10 internal difficulty-level batches per microtopic.
- 150 JSON source batches in total.
- 16 original draft questions per batch: 4 guided practice, 4 independent check, 4 transfer, and 4 retention check.
- 2,400 draft question records in total.

## Added P6 Standard topics

- Solving simple linear equations
- Average
- Circle area and circumference
- Composite angles
- Composite circles
- Volume with an unknown dimension

## Added P6 Foundation topics

- Average
- Decimal operations
- Fraction division
- Fraction operations
- Percentages
- Pie charts
- Triangle area
- Triangle geometry
- Volume

## Publication and child-safety boundary

All imported questions remain unpublished drafts. They carry `requiresHumanReview: true`; curriculum, mathematics, and hint-leak review statuses are pending. The current P6 content review manifest contains no approval entries for these new topics. Therefore the runtime generator must continue to exclude them until a complete source-digest-matched review record is supplied by the required independent reviewers.

The import does not grant technical-preview status, approve content, publish questions, change learner-facing content, or authorize real learner data. It only makes the draft source batches available for controlled review.

## Volume policy

New batches contain 16 questions per topic and internal level (4 per purpose), within the product target of 10–20 questions per topic and level. The current generator also supports the legacy source batches that contain 20 candidates per purpose and compiles those to the configured runtime selection. This keeps existing technical-preview content compatible while avoiding artificial padding of the new drafts.

## Verification required

- CI must validate all 150 JSON batches and run the full application/browser/security test suite.
- The P6 content review workflow must report the 15 new topics as blocked/unapproved until independent review evidence is recorded.
- Generated runtime evidence must continue to list only topics with a matching approved or technical-preview source digest.
- No production deployment or live database migration is part of this change.
