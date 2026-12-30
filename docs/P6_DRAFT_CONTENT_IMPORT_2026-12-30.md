# P6 Draft Content Inventory and Review Gates — 30 December 2026

## Scope

This audit confirms that the isolated P6 Standard/Foundation draft question batches from the earlier question-bank generator branch are already present in the current `main` branch. No question-source files need to be ported from PR #92. The earlier branch also contains unrelated Cloudflare application, migration, and backend changes; those are deliberately excluded from this focused documentation PR.

- 15 additional P6 microtopics already represented in `main`: 6 Standard and 9 Foundation.
- 10 internal difficulty-level batches per microtopic.
- 150 JSON source batches in total.
- 16 original draft questions per batch: 4 guided practice, 4 independent check, 4 transfer, and 4 retention check.
- 2,400 draft question records in total.

## P6 Standard draft topics already present on main

- Solving simple linear equations
- Average
- Circle area and circumference
- Composite angles
- Composite circles
- Volume with an unknown dimension

## P6 Foundation draft topics already present on main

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

The audit does not grant technical-preview status, approve content, publish questions, change learner-facing content, or authorize real learner data. The 15 topics are absent from the technical-preview and approval entries in `server/data/p6ContentReviewManifest.json`, so the generator excludes them from the runtime bank.

## Volume policy

New batches contain 16 questions per topic and internal level (4 per purpose), within the product target of 10–20 questions per topic and level. The current generator also supports the legacy source batches that contain 20 candidates per purpose and compiles those to the configured runtime selection. This keeps existing technical-preview content compatible while avoiding artificial padding of the new drafts.

## Verified repository evidence

- The `main` tree contains all 150 source batches across the 15 topics (10 levels each). The same 15 topics were already present on `main`; this PR only records the audit and release boundary.
- Cloud CI run [#52653781227](https://github.com/somanig/adaptive-learning-platform/actions/runs/52653781227) passed on the parent main commit. Its draft validator reported **230 files checked and 8,800 questions checked** across P5/P6.
- The independent P6 mathematics regression test checks all 2,400 draft answers against topic-specific formula expectations; CI passed this test. This is deterministic arithmetic verification, not a substitute for curriculum, pedagogy, language, or hint-safety review.
- The generated release evidence lists 23 expected P6 topics but only 8 generated technical-preview topics. The 15 new topics have no technical-preview or approval manifest entries and remain excluded from runtime delivery.
- The draft validator's report was clarified to distinguish the non-P6 minimum (20 per purpose) from P6 accepted source distributions (4, 5, or 20 per purpose) and compiled runtime volume (16 or 20 per topic/level).
- The current generated runtime remains limited to the eight existing Standard technical-preview topics. The 15 additional topics remain unpublished pending curriculum, mathematics and hint-safety review.
- No production deployment or live database migration is part of this change.
