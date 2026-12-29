# Production Readiness Audit — 2026-12-29

## Executive result

**NOT READY FOR PRODUCTION.** The application code and existing security test gates show useful passing evidence, but the complete draft corpus fails strict duplicate-stem validation, the client bundle includes the generated P6 question corpus, and the canonical AI Studio publisher/corpus described in the project brief is not present in this GitHub snapshot. No production Firestore writes, Firestore rules deployments, or hosting deployments were performed.

## Verified test evidence

Evidence from Cloud CI on main commit `a12029082243d86c82535902640ed18ce53083e5` (PR #75 merge) and the subsequent full validation branch:

- TypeScript typecheck: passed.
- Application verification: **63/63 checks passed**.
- All TypeScript `tests/*.test.ts` suites: **66/66 passed**.
- Production frontend/server build: passed.
- Chromium Playwright workspace suite: **12/12 passed** on desktop and mobile viewports. This baseline covers all four workspaces, student session recovery, P6 Standard question delivery, diagnostic flow, SLP evidence updates, parent consent controls, reviewer/admin surfaces, and targeted misconception re-checks. P5 browser delivery and explicit correct/wrong/skipped HTTP evaluation cases have since been added to the validation branch and require its latest exact-head run.
- Firestore Rules emulator: **9/9 passed**, including owner isolation, server-provisioned administrator marker, prevention of client role escalation, published/non-quarantined question access, reviewer access, and client immutability of question-bank/confidential records.
- P5/P6 draft validation: **PASS — 80 files / 6,400 questions**, 20 per purpose across 10 internal levels.
- All-scope P1–P6 draft validation: **FAIL — 2,787 duplicate learner-facing prompts** across the 240 tracked files.

## Draft corpus reality in this GitHub snapshot

The read-only duplicate audit measured:

| Measure | Observed |
|---|---:|
| Draft JSON files | 240 |
| Questions | 19,200 |
| Unique normalized prompts | 16,413 |
| Duplicate prompt groups | 861 |
| Duplicate records beyond first | 2,787 |
| P6 legacy draft files and questions | 80 / 6,400 |
| P1 files and questions | 160 / 12,800 |


The 80-file P5/P6 validation scope is entirely the eight legacy P6 Standard folders (10 internal levels each). It is not evidence of a P5 draft corpus. P5 Standard currently has only a small set of static seed questions, including the bar-model extension used by the P5 browser journey; P5 Foundation authoring is not present in the tracked draft files.

All 2,787 duplicate records are in the P1 draft corpus. Nine P1 microtopics contain duplicates: add-concept (85), add-within-20 (629), add/subtract-to-100 (114), division-sharing (254), mental-two-digit (114), money (506), multiplication-groups (270), subtraction-concept (135), and subtraction-within-20 (680). The remaining tracked P1 microtopics have no duplicate prompts under the validator's normalization.

Inspected examples show identical prompts, answers, worked solutions, and L0–L3 hints reused across difficulty levels; only the internal difficulty metadata changes. This is a real content-quality defect. The strict validator remains blocking. No records were deleted or rewritten, and no content was auto-published.

The AI Studio snapshot described in the project brief (560 files / 44,800 questions, 44,274 published) is **not reconciled into this GitHub snapshot**. The current repository has 240 files / 19,200 questions. Do not report the larger AI Studio counts as current GitHub counts until a deterministic source-to-repository reconciliation proves it.

## Legacy P6 preservation

The repository contains eight legacy P6 folders (80 files / approximately 6,400 records). The canonical `sg-math-p6-*` counterpart folders are not present in this GitHub tree. Therefore, the required field-by-field legacy-versus-canonical comparison cannot yet be completed. The read-only audit reports missing counterparts; no legacy folder was deleted, moved, or overwritten. The historical fields requiring comparison remain: `questionId`, normalized prompt, `canonicalAnswer`, `acceptedEquivalents`, `options`, `hintLadder`, `workedSolution`, `difficulty`, and `purpose`.

## Build size and architecture findings

The passing production build reported:

- Frontend generated JavaScript: **18,643.40 kB** uncompressed, **1,050.42 kB gzip**.
- Bundled server entrypoint: **34.9 MB**.

The frontend source imports `P6_STANDARD_GENERATED_PUBLIC_QUESTIONS` from `src/data/generatedP6QuestionBank`, so the generated P6 question corpus is in the browser bundle. This violates the server-only runtime-bank requirement and is a significant performance/architecture defect. The P6 generator also writes the large public and objective arrays into one generated source module. The current package scripts still invoke `scripts/generate-p6-question-bank.ts` as part of normal commands; this must be migrated only after all consumers are moved and generated server-only artifacts are reproducibly available. No large generated file was deleted.

## Missing or incomplete release gates

1. Repair/regenerate the 2,787 P1 duplicate stems with mathematically correct variants, preserving original records and recomputing answer/evaluator/solution/hints; rerun strict all-scope validation.
2. Reconcile all eight legacy P6 folders against canonical `sg-math-p6-*` folders field-by-field; preserve any unique/improved content.
3. Move generated P6 public questions out of `src/` and into server-only runtime data; retain lightweight objective metadata for the client. Migrate all four consumers and prove complete server delivery before removing old generated output paths.
4. Commit generated runtime artifacts through an explicit publishing/generation workflow, then remove P6 generation from `dev`, `build`, `lint`, and `test`. The current repository does not contain the described canonical `server/lib/questionDraftPublisher.ts` / `scripts/publish-validated-drafts.ts` path; do not invent or claim that pipeline is present.
5. Add `@playwright/test` as a real dev dependency with a regenerated lockfile. CI currently installs it temporarily with `npm install --no-save`.
6. Verify the latest P5 browser-delivery and correct/wrong/skipped evaluation tests on exact-head CI.
7. Complete privacy/consent, learner-data deletion/retention, backup/restore, incident response, staging/production separation, monitoring, cost ceilings, and real Firebase deployment checks against an isolated staging project.
8. Curriculum completeness outside the current tracked P1 and P6 legacy/P5-P6 corpus remains incomplete (including P2–P4 and P5 Foundation content coverage).

## External boundary

No production Firestore `--execute` writes, rules deploys, or production hosting deploys were run. Those remain blocked until an isolated staging target is configured and validated.
