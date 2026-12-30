# Question Bank Runtime Layout

## Current layout

| Data | Location | Browser-visible? | Purpose |
|---|---|---:|---|
| Official/public objective metadata | `src/data/curriculumCatalog.ts` | Yes | Lightweight learner-facing curriculum catalogue |
| Generated P6 Standard objective metadata | `src/data/generatedP6Objectives.ts` | Yes | Eight lightweight objective records; no question arrays |
| Static verified legacy public questions | `src/data/curriculumCatalog.ts` | Yes | Small 43-record offline fallback |
| Generated P6 public question records | `server/data/generatedP6QuestionBank.public.json` | No | 6,400 student-safe P6 Standard records |
| Generated P6 confidential evaluator records | `server/data/generatedP6QuestionBank.private.json` | No | Canonical answers, accepted equivalents, evaluator specs, confidential hints and solutions |

The generated public and confidential JSON artifacts are tracked in Git. The browser policy does not import a P6 question array; the server loads both files and delivers a sanitized public projection. **Open-source policy:** the repository is intentionally public and question/evaluator source files are inspectable by repository readers. This is accepted; the records are not confidential and must not be described as secret. The distinct runtime requirement remains: browser assets and student HTTP responses must not return canonical answers, evaluator specifications, correct-option flags, hidden solutions or reviewer-only fields before submission. The server evaluates answers authoritatively. Do not rely on source secrecy for high-stakes examination security.

The explicit generator is `bun run question-bank:generate-p6`. The `.github/workflows/generate-p6-runtime-bank.yml` workflow validates the P5/P6 draft scope and refreshes the tracked artifacts when the generator or P6 source drafts change. Standard `dev`, `build`, `lint`, and `test` commands do not invoke generation. Run generation explicitly when its source inputs change; do not hand-edit the large JSON files.

## Measured build impact

Cloud CI build on the server-only refactor PR (#81), before the package-script cleanup but after the client import migration:

| Output | Before | After |
|---|---:|---:|
| Browser JavaScript | 18,643.40 kB (1,050.42 kB gzip) | 1,690.86 kB (422.68 kB gzip) |
| Built Node server entrypoint | 34.9 MB | 978.7 kB |

The browser JavaScript is approximately **90.9% smaller uncompressed** and **59.8% smaller gzip**. The server bundle is also below the 8 MiB safety ceiling. These measurements are from the PR #81 exact-head build; the post-merge clean-checkout build without automatic generation is being reverified on main. The build still reports a generic large JavaScript chunk warning because the main app bundle exceeds 500 kB; this is a separate code-splitting/performance task, not a P6 question-bank leak.

The JSON files must be packaged alongside `server.js` in any deployment. They are not embedded in the browser bundle or the bundled Node entrypoint.

## Selection and security tests

The exact-head PR #81 CI run (`52447451807`) passed:

1. Client fallback contains only the 43-record small safe catalogue.
2. All 6,400 generated P6 public questions remain available through the server fallback.
3. Generated P6 records pass `isQuestionEligibleForStudentDelivery`.
4. Generated P6 question IDs are absent from built browser JavaScript.
5. Built client assets contain no confidential answer/evaluator/correct-option/L4 material.
6. The client curriculum retains the eight generated P6 objective metadata records.
7. Async question selection and coverage query the practice-purpose pools independently so the 50-record page limit cannot hide other pedagogical purposes.
8. Server answer evaluation remains authenticated; the test-only anonymous fixture is enabled explicitly in the Playwright server environment.

## Historical draft reconciliation

The current GitHub snapshot has 240 draft JSON files (19,200 questions): 160 P1 files and 80 legacy P6 files (6,400 questions across eight legacy microtopics). The eight corresponding `sg-math-p6-*` canonical folders described in the separate AI Studio status are absent from this repository snapshot. `scripts/audit-legacy-p6-drafts.ts` reports those canonical counterparts missing and keeps all legacy folders unsafe to archive. No historical P6 file has been deleted, moved or overwritten, and a zero-loss comparison against absent canonical folders is not claimed.

The reported 560-file / 44,800-question AI Studio corpus and its publisher pipeline are not present in this GitHub tree. In particular, `server/lib/questionDraftPublisher.ts`, `scripts/publish-validated-drafts.ts`, and `content/published/publish-report.json` are absent. They must be brought into the repository through a verified source reconciliation before the publisher-pipeline requirement can be considered complete.

## Generation lifecycle

`.github/workflows/generate-p6-runtime-bank.yml` refreshes the server-only P6 JSON and lightweight objective metadata after relevant P6 draft/generator changes. The normal developer and validation commands do not regenerate this data. Cloud CI uses the committed runtime artifacts and runs typecheck, app verification, build, all TypeScript regression tests, locked Playwright desktop/mobile tests, Firestore rules emulator tests, the read-only legacy P6 audit, and the P5/P6-scope draft validator.

P1 is not cleared by the P5/P6 validator. The separate strict all-scope diagnostic found 2,787 duplicate learner-facing prompts beyond the first across 861 groups in the 12,800-question P1 draft corpus. Those duplicates include identical answers, worked solutions and hint ladders across difficulty levels. P1 remains blocked from publication until the actual authoring/generation source is restored or reconciled and the content is repaired; weakening the duplicate guard is not an acceptable fix.

## Remaining runtime work

- Reconcile the 560-file / 44,800-question AI Studio source and canonical publisher into GitHub with field-level data-loss proof.
- Repair P1 duplicate generation at source and rerun strict all-scope validation.
- Complete P2–P4 and P5 Foundation authoring coverage and verify MOE syllabus boundaries.
- Verify backup/restore, staging deployment packaging, observability and operational cost controls before using real learner data.


## Current P6 production readiness (29 December 2026)

The current runtime contains 6,400 P6 Standard questions across eight of 14 Standard micro-topics. All nine Foundation micro-topics have zero runtime questions. All 6,400 public IDs match one-to-one with confidential records; all prompts are unique; all are marked published, active and non-quarantined. Each topic has 200 questions in each of the four practice purposes. These generated static records are not a live Firestore migration or production deployment.

The generator change in PR #85 preserves `target.internalDifficultyLevel` (1–10) in server-side evaluator metadata and strips numeric difficulty from the student DTO. The PR adds exact-level, purpose-count and DTO regression tests; these changes must pass exact-head CI before merge.


## 30 December 2026 — current runtime and content reconciliation

This correction supersedes earlier current-state counts and the earlier claim that canonical counterparts are absent.

- Main `05821c90e6bdd69a3272fa227306714aca0af9e6`; main Cloud CI [#52675620356](https://github.com/somanig/adaptive-learning-platform/actions/runs/52675620356) passed.
- The P6 generator currently emits **1,600 runtime records across 8 topics**. The 6,400 records in 80 legacy-named files are source candidates (80 per level), not current runtime delivery.
- The corrected audit maps all eight legacy-named folders to canonical topic IDs (including explicit alias `p6s-fraction-division` → `sg-math-p6-fraction-divide`). It found zero duplicate legacy question IDs and zero missing canonical IDs among those eight pairs.
- No separate canonical copy exists for the eight source aliases, so field-level parity is unavailable. Do not archive or delete those folders.
- The P5–P6 draft validator passed 230 files / 8,800 questions. Generated runtime records, candidate drafts and D1 declared counts are separate measures.
- Live D1 remains 23 topics / 0 released topics / 8,800 declared questions. There is no live student delivery.
- The repository is public; “server-only” JSON is still readable by repository users. Answer/evaluator content must move to private storage before production.
- Only 8 of 23 P6 topic templates currently generate runtime content. The other 15 remain coverage gaps. P5 remains paused.
