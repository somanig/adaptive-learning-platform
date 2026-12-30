# Main Branch Reconciliation — 30 December 2026

**Repository:** `somanig/adaptive-learning-platform`  
**Canonical branch:** `main`  
**Verified main HEAD:** `4f713e543557c5b9e5c235e599932af3302ade82`  
**Status:** Source reconciliation substantially complete; production release remains NO-GO.

## 1. Verified main-branch state

- PRs #103–#111 are merged. PR #111's P6 runtime-volume correction merged as `a73aa8045465ab360e065b0a927adea05ebf10c9`.
- Exact-head Cloud CI for PR #111 passed: [run #52649179727](https://github.com/somanig/adaptive-learning-platform/actions/runs/52649179727).
- Main Cloud CI passed: [run #52653781227](https://github.com/somanig/adaptive-learning-platform/actions/runs/52653781227).
- Main P6 generation workflow passed: [run #52653781149](https://github.com/somanig/adaptive-learning-platform/actions/runs/52653781149). It regenerated and committed server-only artifacts at main HEAD `4f713e543557c5b9e5c235e599932af3302ade82`.
- PR #92 was closed as superseded after a Git tree comparison. It contains no repository paths unique to its branch; the remaining 23 file differences are older generator/configuration code, generated runtime artifacts, tests and documentation that predate the current review-manifest gate. Do not merge it.
- PR #112 carries documentation reconciliation and a clearer P6 draft-validator report. Its exact-head CI must pass before merge.

## 2. P6 source and runtime evidence

- Canonical P6 taxonomy: 23 official-syllabus-aligned microtopics — 14 Standard and 9 Foundation.
- Eight Standard topics have technical-preview runtime content. The current public and confidential runtime artifacts each contain **1,600 questions**, with 400 per purpose and 160 per internal difficulty level.
- The other 15 topics (6 Standard and 9 Foundation) already have **150 source batches** in `main`: 10 internal levels per topic, 16 questions per batch, four per purpose, **2,400 draft questions** in total.
- These 2,400 questions remain unpublished and require human review. The P6 content review manifest has no matching technical-preview or approval entries for those 15 topics, so the generator excludes them from runtime.
- The deterministic P6 mathematics regression test checks all 2,400 draft answers against topic-specific formula expectations and passed. This is arithmetic verification, not curriculum/pedagogy/language/hint-safety approval.
- The P5/P6 authoring validator passed: 230 files and 8,800 questions checked.
- The read-only duplicate-prompt diagnostic checked 390 source files and 21,600 prompts; it reported zero duplicate groups.
- The volume policy now supports legacy batches with 20 candidates per purpose (compiled to five per purpose) and new batches with 4–5 per purpose. Runtime volume is 16–20 questions per topic/internal level, consistent with the product target.

## 3. Architecture and deployment boundary

- ADR 0002 records Cloudflare Workers / D1 as the canonical live backend and forward P6 development architecture. Firebase Authentication may remain the identity-token provider; Firestore is not a parallel production content or review store.
- The latest read-only Cloudflare inspection passed: [run #52644729721](https://github.com/somanig/adaptive-learning-platform/actions/runs/52644729721). It verified the existing Worker and non-empty D1 database but did not establish that the live deployment exactly matches current main.
- D1 migration `0003_independent_reviewers.sql` remains unapplied in the live database. Do not apply it or deploy dependent code until a recoverable backup is taken and restore/recovery is verified.
- No production deployment, live D1 migration, bulk seed, content release, or real learner-data write was performed in this reconciliation.
- Keep synthetic data only until child safeguarding, consent/privacy, guardian access, independent content review, role isolation, backup/restore, monitoring and operational gates are closed.

## 4. Historical branch reconciliation

- Do not bulk-merge old branches based on ahead/behind counts. Squash merges change ancestry, so inspect actual file/tree differences and port only still-valid unique changes.
- PR #92 is closed because its content is already on main and its remaining generator/runtime artifacts are superseded by the review-gated implementation.
- Other historical feature branches should be audited for unique code before being closed or archived. Do not force-push or delete branches containing unreviewed work.
- Keep `main` as the only pull target for other work locations.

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

The repository has a verified source and CI baseline, but the platform is **not certified production-ready** by this reconciliation. P6 runtime coverage is 8/14 Standard and 0/9 Foundation. The 15 additional topic banks are draft-only. Live deployment parity, D1 backup/restore, pending migration, content approval, child-safety/privacy and operational evidence remain separate release gates.
