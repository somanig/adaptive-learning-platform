# GitHub / AI Studio workspace reconciliation — 2026-12-29

## Purpose

This note records the actual GitHub repository snapshot and prevents the separate Google AI Studio workspace's reported corpus from being mistaken for content already committed to `main`. It is also the preservation record for legacy P6 drafts.

## Observed GitHub snapshot

Inspected recursive Git tree at main commit `ad3d38bd5415e739d5fe6c05874ba9a16850b37e`.

| Item | Present in GitHub snapshot |
|---|---:|
| Question-bank draft JSON files | 240 |
| P1 draft files | 160 |
| P1 microtopic folders | 16 |
| Legacy P6 draft files | 80 |
| Legacy P6 microtopic folders | 8 |
| Canonical `sg-math-p6-*` folders | 0 |
| P5 draft folders | 0 |
| P6 Foundation draft folders | 0 |

Each draft batch is expected to contain 80 questions across four purposes. The eight legacy P6 folders (10 files each) passed the existing P5/P6 validator, establishing 6,400 P6 draft records in this snapshot. The P1 files are present, but their all-scope validation result must come from the expanded CI run; do not report a verified P1 question count until that run passes.

The separate AI Studio workspace was reported as containing 560 files / 44,800 questions. That full corpus is not in this GitHub tree: the observed difference is 320 files. No missing P5/P6 Foundation/canonical files have been reconstructed, invented, or deleted.

## Legacy P6 preservation map

| Legacy folder | Expected canonical folder |
|---|---|
| `p6-algebra-simplify` | `sg-math-p6-algebra-simplify` |
| `p6-algebra-unknown` | `sg-math-p6-algebra-unknown` |
| `p6-percentage-change` | `sg-math-p6-percentage-change` |
| `p6-percentage-reverse` | `sg-math-p6-percentage-reverse` |
| `p6-ratio-basics` | `sg-math-p6-ratio-basics` |
| `p6-ratio-relations` | `sg-math-p6-ratio-relations` |
| `p6-ratio-sharing` | `sg-math-p6-ratio-sharing` |
| `p6s-fraction-division` | `sg-math-p6-fraction-divide` |

The canonical folders are absent from the inspected snapshot. Consequently, identical / modified / unique question counts cannot honestly be calculated yet. The read-only audit reports `canonical_missing` and null comparison counts rather than falsely reporting zero differences. It compares, when both sides exist, `questionId`, normalized prompt, canonical answer, accepted equivalents, options, hint ladder, worked solution, difficulty and purpose. It never changes or deletes files.

**Archiving rule:** none of the eight legacy folders is safe to archive from the current evidence. Preserve all 6,400 legacy P6 records until the canonical corpus is committed and the field-by-field report proves parity or all unique/improved records have been merged.

## Publishing and generated-bank architecture gap

The current GitHub tree does not contain:

- `server/lib/questionDraftPublisher.ts`
- `scripts/publish-validated-drafts.ts`
- `content/published/publish-report.json`

The current `scripts/generate-p6-question-bank.ts` is a separate P6 Standard generator. Its generated outputs are not committed in the Git tree; the build scripts generate the large modules before consumers import them. The tracked `server/data/generatedP6Objectives.ts` is only an empty seed module. Four existing consumers still depend on the generated source bank:

- `src/lib/questionBankPolicy.ts`
- `src/data/curriculum.ts`
- `server/lib/questionBankStaticFallback.ts`
- `tests/phase21SecurityIsolation.test.ts`

Therefore, removing generation from `dev`, `build`, `lint` or `test` before migrating these consumers would break clean-checkout verification. The correct next architecture step is to sync the canonical publisher from AI Studio, reconcile its drafts against the preserved legacy folders, produce server-only runtime JSON, and migrate all four consumers before deleting or replacing any monolith.

## Current safeguards and verification changes

- PR #72 merged the browser persistence-race correction and retained Playwright diagnostics.
- PR #74 merged verified authentication for answer evaluation in all environments.
- PR #75 contains server-provisioned administrator-marker hardening and a guarded staging bootstrap script; it must pass exact-head Cloud CI and Firestore emulator tests before merge.
- PR #76 expands CI to all-scope draft validation, coverage reporting, read-only legacy comparison and a `npm run start` smoke test.
- No production Firestore writes, Firestore rules deployments or production hosting deployments were performed.

## Remaining blockers

1. Sync the full 560-file canonical corpus from AI Studio into GitHub without overwriting the 240 existing files.
2. Run the field-by-field comparison for all eight legacy/canonical P6 pairs; merge all unique and improved historical content before any archive.
3. Restore the canonical publisher/publish report pipeline and create server-only compiled runtime files.
4. Migrate all four generated-bank consumers and prove zero confidential fields in source client code, built `dist/` and public API responses.
5. Remove generator execution from normal dev/build/lint/test only after clean-checkout build and tests pass without generated client-side monoliths.
6. Add `@playwright/test` as a locked project devDependency; CI currently installs it temporarily.
7. Verify the 526 P1 quarantine records from the publisher report; that report is not present in this GitHub snapshot.
8. Complete isolated staging verification of Firebase Admin credentials, bootstrap marker, learner/guardian ownership, privacy/retention/deletion, backup/restore, monitoring and the full learner journey.
9. Complete missing curriculum cohorts and topics before claiming full P1–P6 MOE coverage.

## 2026-12-29 update after PR #75 merge

PR #75 is merged as `a12029082243d86c82535902640ed18ce53083e5`. Its exact-head Cloud CI passed, including Chromium desktop/mobile workspace tests, Firestore Rules emulator tests and the existing P5/P6 draft validator; the dedicated Phase 5 reviewer/admin validation also passed. The merge added the staging-only bootstrap script and removed client-side bootstrap-email configuration. No live Firestore write, rules deployment or hosting deployment was performed.

The CI/documentation work from the former PR #76 branch is being re-based onto the post-PR-75 main as this PR. It adds all-scope draft validation, linear-time topic coverage, read-only legacy comparison, and the Node server startup smoke test. It does not claim that the missing AI Studio corpus has been recovered.

## 2026-12-29: all-scope draft validation defect — duplicate P1 stems

The first all-scope run over the 240 tracked draft files failed closed with `QUESTION_DRAFT_DUPLICATE_STUDENT_STEMS`: 2,787 duplicate or empty learner-facing prompts. Inspection of `sg-math-p1-add-concept` levels 2 and 3 confirmed true duplicate content: the same number-line prompt, answer, worked solution and L0–L3 hints were repeated with only the difficulty metadata/vector changed. This is a content-quality defect, not a validator false positive. The duplicate-stem guard remains strict; no prompts are being relabelled as unique, no records are being deleted, and no draft is being published. A read-only diagnostic report has been added to classify duplicates by microtopic, level pair and purpose before any deterministic content repair is attempted. P1 draft publication and production-readiness certification remain blocked until this is resolved and revalidated.

## 2026-12-29: measured P1 duplicate-stem distribution

The read-only report checked all 240 draft JSON files and 19,200 questions. It found 16,413 unique normalized prompts, 861 duplicate prompt groups, and 2,787 duplicate records beyond the first occurrence. All duplicate groups are in nine P1 microtopics; the other seven P1 microtopics have no repeated stems in this report:

| P1 microtopic | Duplicate groups | Repeated records |
|---|---:|---:|
| `sg-math-p1-add-concept` | 30 | 85 |
| `sg-math-p1-add-within20` | 96 | 629 |
| `sg-math-p1-addsub-100` | 99 | 114 |
| `sg-math-p1-div-share` | 134 | 254 |
| `sg-math-p1-mental-2digit` | 114 | 114 |
| `sg-math-p1-money` | 156 | 506 |
| `sg-math-p1-mult-groups` | 137 | 270 |
| `sg-math-p1-sub-concept` | 15 | 135 |
| `sg-math-p1-sub-within20` | 80 | 680 |
| **Total** | **861** | **2,787** |

Representative groups show identical learner-facing prompts, answers, worked solutions and L0–L3 hints repeated across multiple internal difficulty levels, while only difficulty metadata changes. This is a genuine content-generation defect. The GitHub repository has no P1 batch generator/spec capable of safely regenerating these variants; the separate AI Studio corpus/generator described in the workspace report is not synced here. No prompt-only cosmetic rewrites, answer changes, deletions or validator relaxations have been applied. P1 publication remains blocked until a deterministic, topic-aware generator or verified source corpus is available and every changed question is revalidated.

The legacy P6 audit found all eight expected canonical `sg-math-p6-*` counterparts missing. Each legacy folder has 10 level files and 800 question records (6,400 total); no duplicate question IDs were found within each legacy folder. Because there is no canonical comparison side, identical/modified/unique counts are **not computable**, not zero. All eight legacy folders remain preserved and `safeToArchiveLegacy=false`.
