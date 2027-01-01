# Main Branch Reconciliation — 30 December 2026

**Repository:** `somanig/adaptive-learning-platform`  
**Canonical branch:** `main`  
**Main HEAD at the original 30 December checkpoint:** `51f3c45054d480fbb8fe3280a7a5a6de778c66de`  
**Release decision:** source and CI baseline is established; production release remains NO-GO.

## 1. Verified merge and CI state

| PR | Outcome | Exact-head CI |
|---|---|---|
| #111 — P6 runtime question-volume correction | Merged as `a73aa8045465ab360e065b0a927adea05ebf10c9` | [#52649179727](https://github.com/somanig/adaptive-learning-platform/actions/runs/52649179727) — success |
| #112 — P6 draft inventory, validator reporting and reconciliation docs | Merged as `fd588c4948180b4425ac8844e7b5c88a9c6159a2` | [#52657579002](https://github.com/somanig/adaptive-learning-platform/actions/runs/52657579002) — success |
| #113 — architecture records reconciled with ADR 0002 | Merged as `51f3c45054d480fbb8fe3280a7a5a6de778c66de` | [#52657806230](https://github.com/somanig/adaptive-learning-platform/actions/runs/52657806230) — success |
| #92 — old P6 generator branch | Closed as superseded; not merged | Not applicable |

The P6 draft-quality repair PR #115 was squash-merged as `189773255d2e68edb0020114e3d75df3074d4ff8`. Its exact-head Cloud CI run [#52667602717](https://github.com/somanig/adaptive-learning-platform/actions/runs/52667602717) completed successfully, including desktop/mobile browser smoke tests, Firestore rules emulator tests, legacy draft audit and authoring-batch validation. Post-merge main Cloud CI [#52671629246](https://github.com/somanig/adaptive-learning-platform/actions/runs/52671629246) and P6 runtime generation [#52671629248](https://github.com/somanig/adaptive-learning-platform/actions/runs/52671629248) were queued at the time of this documentation update; verify both before treating current main as fully green.

## 2. P6 source, runtime and review evidence

- Canonical P6 taxonomy: 23 official-syllabus-aligned microtopics — 14 Standard and 9 Foundation.
- Eight Standard topics have technical-preview runtime content. The public and confidential generated runtime artifacts each contain **1,600 questions**, with 400 per purpose and 160 per internal difficulty level.
- The other 15 topics (6 Standard and 9 Foundation) already have **150 source batches** in `main`: 10 internal levels per topic, 16 questions per batch, four per purpose, **2,400 draft questions** in total.
- These 2,400 questions remain unpublished and require human review. The P6 content review manifest has no matching technical-preview or approval entries for those 15 topics, so the generator excludes them from runtime.
- The deterministic P6 mathematics regression test checks all 2,400 draft answers against topic-specific formula expectations and passed. This is arithmetic verification, not curriculum, pedagogy, language or hint-safety approval.
- The P5/P6-scoped authoring validator passed: 230 files and 8,800 questions checked.
- The read-only duplicate-prompt diagnostic checked 390 source files and 21,600 prompts; it reported zero duplicate groups.
- The volume policy supports legacy batches with 20 candidates per purpose (compiled to five per purpose) and new batches with 4–5 per purpose. Runtime volume is 16–20 questions per topic/internal level, consistent with the product target.

## 3. Architecture and deployment boundary

- ADR 0002 is the current controlling architecture decision: Cloudflare Workers / D1 is the canonical live backend and forward P6 development platform.
- Firebase Authentication may remain the identity-token provider used by the Worker. Firestore is not a parallel production content or learner-state store. ADR 0001 and the 28 December implementation baseline are explicitly marked historical/superseded for live P6.
- The latest read-only Cloudflare inspection passed: [run #52644729721](https://github.com/somanig/adaptive-learning-platform/actions/runs/52644729721). It verified the existing Worker and non-empty D1 database but did not establish that the live deployment exactly matches current main.
- D1 migration `0003_independent_reviewers.sql` remains unapplied in the live database. Do not apply it or deploy dependent code until a recoverable backup is taken and restore/recovery is verified.
- No production deployment, live D1 migration, bulk seed, content release, or real learner-data write was performed in this reconciliation.
- Keep synthetic data only until child safeguarding, consent/privacy, guardian access, independent content review, role isolation, backup/restore, monitoring and operational gates are closed.

## 4. Branch reconciliation

- PR #92 was closed after comparing repository trees. It has no paths unique to its branch; the remaining differences are older generator/configuration code, generated artifacts, tests and documentation that predate the current review-manifest gate. No unique source drafts were discarded.
- Historical branch refs were audited against the current main tree. No missing implementation path was found that should be merged wholesale. Several branches retain older versions of files that have since been superseded by newer main implementations.
- The high-divergence `fix/cloud-ci-topic-key-validation` branch still has 35 file differences, primarily P6 prompt/hint wording revisions plus older CI/code snapshots. Its auth-isolation and prompt-normalization helpers are already represented by current main implementations, but the alternate P6 wording changes are not in main. Keep this branch as a content-review candidate: changing those eight technical-preview topic source files would change their review digests and must not be merged without independent review and a new release decision.
- Legacy-only files found on historical branches — `docs/PRODUCTION_READINESS_AUDIT_2026-12-29.md`, `docs/WORKSPACE_RECONCILIATION_2026-12-29.md`, `scripts/report-p1-duplicate-stems.ts`, `scripts/report-question-bank-duplicate-stems.ts`, and `tests/firestoreRules.test.ts` — are superseded by the current P6 readiness/reconciliation docs, `scripts/report-duplicate-draft-prompts.ts`, and `tests/firestoreRules.test.mjs` (which includes the former rule tests plus additional coverage).
- Do not bulk-merge old branches based on ahead/behind counts. Squash merges change ancestry, so inspect actual file/tree differences and port only still-valid unique changes. Keep `main` as the only pull target for other work locations. Do not force-push or delete historical branches until any unique unmerged code has been audited.

## 5. Pull the canonical main branch elsewhere

Existing clone:

```bash
git switch main
git fetch origin
git pull --ff-only origin main
git rev-parse HEAD
```

New clone:

```bash
git clone https://github.com/somanig/adaptive-learning-platform.git
cd adaptive-learning-platform
git switch main
git pull --ff-only origin main
git rev-parse HEAD
```

Before switching branches, commit or back up any uncommitted local work. Do not pull old feature branches.

## 6. Release decision

The repository has a verified source and CI baseline, but this reconciliation does **not** certify production readiness. P6 runtime coverage is 8/14 Standard and 0/9 Foundation. The 15 additional topic banks are draft-only. Live deployment parity, D1 backup/restore, pending migration, content approval, child-safety/privacy and operational evidence remain separate release gates.


## 7. P6 draft-quality repair — PR #115

- PR [#115 — improve P6 draft hint quality](https://github.com/somanig/adaptive-learning-platform/pull/115) was squash-merged to main as `189773255d2e68edb0020114e3d75df3074d4ff8`.
- Exact-head Cloud CI [run #52667602717](https://github.com/somanig/adaptive-learning-platform/actions/runs/52667602717) passed, including typecheck, application verification, production build, TypeScript suites, Cloudflare Worker bundle validation, desktop/mobile Playwright smoke tests, Firestore rules emulator tests, legacy P6 draft audit and question-authoring validation.
- All 150 unpublished P6 draft files (2,400 questions) now use topic-specific hint ladders and purpose-sensitive opening guidance. Draft difficulty notes explicitly state that generated numeric tiers are uncalibrated.
- The changes remain draft-only. No review-manifest entries were created, no topic was released, and runtime coverage was not expanded by this content repair.
- The eight existing Standard technical-preview topic banks were not edited because their content is digest-bound to existing review evidence. Any wording change to those banks requires a separate content revision and fresh independent review.


## 8. Reconciliation update — 1 January 2027

This dated addendum supersedes earlier statements in this document about the latest main commit and pending CI runs.

- Latest verified canonical `main` HEAD: `cfe4f99ae0719d1651505f8c5f722abd52eb926a`.
- The push-triggered main Cloud CI run [#53002739829](https://github.com/somanig/adaptive-learning-platform/actions/runs/53002739829) completed successfully for that exact main commit.
- PR #92 is **closed, not merged**, and was superseded. Its older generator and configuration files were deliberately not copied over the current review-manifest-aware generator.
- The question-volume requirement is already implemented on `main` through PR #111. The current `src/lib/questionBankVolumePolicy.ts` accepts either legacy authoring batches with 20 candidates per purpose (reduced deterministically to five per purpose) or new batches with 4–5 questions per purpose. The resulting runtime target is 16–20 questions per topic/internal level across four purposes, not 20 per purpose at runtime.
- The current generator imports and applies that shared volume policy. The current configuration test verifies mappings for all 23 P6 Standard/Foundation topics and source discovery for Standard, legacy and Foundation draft folders.
- PR #115 is merged and its exact-head CI passed. Its 150 draft batches / 2,400 draft questions remain unpublished and review-gated; no reviewer approvals were fabricated.
- At this update, the open PR list contained #234 (tutor module behind a disabled flag) and #236 (live database backup/restore drill). These are separate in-flight changes and are not represented as merged. In particular, do not infer that the live D1 backup/restore gate is complete until PR #236 and the actual recovery evidence have been reviewed.
- The current branch audit remains a historical inventory, not proof that every historical branch has no unique content. Any future branch should be checked by file/content and tests, not by ahead/behind counts alone.

**Pull target for all other work locations:** `main` at or after `cfe4f99ae0719d1651505f8c5f722abd52eb926a`. Always fetch and fast-forward to the current remote `main`; do not pin a local clone to this recorded SHA if main has advanced.
