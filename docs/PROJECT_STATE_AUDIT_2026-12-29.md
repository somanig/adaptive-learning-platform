# Project State Audit — 29 December 2026

**Repository:** `somanig/adaptive-learning-platform`  
**Baseline branch:** `main` at `74852a74247e7f975e5970946f1e446bee2d9336`  
**Audit scope:** product implementation, curriculum/content, CI, security, deployment and open pull requests.  
**Status:** Development MVP in progress. Not approved for a real-child or public pilot.

## 1. Executive assessment

The repository has a substantial working application and a meaningful adaptive-learning core. The student, parent, reviewer and administrator workspaces exist; deterministic SLP and recommendation logic has regression coverage; question-bank delivery separates student-safe records from confidential evaluation data; and cloud browser testing is now configured to install Chromium on GitHub Actions.

However, the current `main` branch is not a finished pilot product. The largest product gap is still the content/runtime bridge and comprehensive curriculum coverage. The large P6 Standard integration is on open PR #70, not on `main`. The cloud CI/browser fixes are on open PR #71. Authentication, server-authoritative learner-state mutation, production environment isolation and release safeguards remain incomplete. No real learner data or production deployment is authorised.

## 2. What is implemented

### Product and learning experience

- React/TypeScript responsive web application with Student, Parent/Guardian, Reviewer and Administrator workspaces.
- Student journey includes topic exploration, worked examples, guided practice, independent checks, transfer and retention stages, session pause/resume and progress summaries.
- Synthetic learner profiles and local demo state support development and testing.
- SLP model includes 12 evidence dimensions and eight objective-level learning states. Student-facing labels are kept separate from internal states.
- Objective-first recommendation selection, prerequisite-aware prioritisation, evidence grouping, uncertainty and misconception re-check logic have deterministic regression tests.
- Student skip/invalid-format paths are designed to be neutral rather than treated as failure.
- Parent learning-summary and consent surfaces, reviewer content-governance surfaces and admin guardrail/audit surfaces exist.

### Curriculum and content

- MOE October 2025 Primary Mathematics syllabus catalogue: 92 official topics across eight cohorts.
- Current source curriculum baseline: 94 objectives.
- Repository documentation records 12,000 P1 draft questions across 15 microtopics; these remain draft authoring records, not published student-delivery records.
- PR #70 adds eight P6 Standard microtopic banks (6,400 authoring records), a canonical generation path, eight mapped P6 objectives, public student-safe records and server-only confidential evaluator records. These are branch-only until PR #70 is merged.
- The automated publication direction is established: passing records can be published by deterministic gates; ambiguous or failing records are quarantined. A status flip on an authoring JSON file is not publication.

### Engineering and CI

- GitHub Actions is the shared cloud browser-test environment. Chromium is installed on the GitHub runner; it is not installed inside ChatGPT or Google AI Studio.
- An earlier PR #71 run (#959, run ID `52406984605`) successfully installed Chromium, executed desktop/mobile browser tests and passed Firestore Rules Emulator tests (8/8), then failed at the final question-draft validation step.
- The PR #71 workflow also uploads Playwright reports/traces as a 14-day artifact.
- Typecheck, application verification and frontend/server build passed on PR #71 head `94dc5e7` in run #1080 before its Chromium step. That run was still in progress at this audit snapshot.

## 3. Current open PRs and branch status

| PR | Scope | Current assessment |
|---|---|---|
| #71 | Cloud CI taxonomy validation, Chromium/browser diagnostics and SLP/session regression fixes | Open. Earlier browser run had 8/11 tests pass and three failures. Head `94dc5e7` includes fixes for local learner selection being reset on reload and stale SLP updates. Exact-head browser/Firestore/draft validation is pending. |
| #70 | P6 Standard question-bank integration and generated delivery records | Open. Adds eight P6 Standard banks and generation/integration code. Branch is 430 commits ahead and one commit behind `main`; it must be reconciled with current `main` before merge. |
| #66 | Verified sign-in for answer evaluation | Open; current-head CI evidence not found in this audit. Security-critical. |
| #40 | Question-publication safety contract tests | Open; current-head CI evidence not found in this audit. |
| #32 | Roadmap update | Open; an earlier Cloud CI run passed, but branch/base are stale. |
| #25 | Prerequisite-aware recommendation safeguard | Open; current-head CI evidence not found in this audit. |

Do not merge any PR solely because an earlier commit passed. Refresh checks on the exact current head, inspect the diff and reconcile stale branch bases first.

## 4. Defects found and repairs made during this audit

### PR #70 — P6 Algebra Unknown duplicate prompts

- The repository validator found duplicate learner-facing stems across difficulty levels, including the repeated “expression rather than equation” independent-check items.
- Updated the Level 02 independent-check item `draft_p6s_algunknown_l02_ic_16` with a distinct, mathematically equivalent prompt and aligned worked solution.
- Updated the corresponding repeated items in Levels 06–10 with distinct wording while retaining the same intended skill, choices and answer keys.
- Re-scanned all 800 questions across the ten P6 Algebra Unknown levels using the repository's exact `normalizeStudentFacingPrompt` rules: **no duplicate normalized prompts found**.
- Earlier duplicate failures in the P6 Reverse Percentage bank have also been addressed on PR #71; its ten level files were scanned with the same normalization logic and showed no duplicate normalized prompts.

### PR #70 — stale curriculum-count assertions

- The P6 integration increases the curriculum objective count from 94 to 102 (eight new P6 Standard objectives).
- Updated the first stale count assertion and then used the next CI failure to find four additional stale completeness totals.
- Updated total teaching, practice, independent-verification and adaptive-integration expectations from 94 to 102.
- Commit `37c0545f8b0c12549b9f7fb765c67505eef0d527` contains the latest count correction. A new exact-head CI run is required; the preceding run still failed on the earlier assertion.

### PR #71 — local learner selection and SLP update consistency

- The auth-state listener previously reset the selected learner to the first synthetic learner on every reload, overriding a learner selected in the local demo. It now preserves a valid local synthetic selection and still switches to the authenticated cloud profile when signed in.
- Lesson-attempt progress calculation previously used a learner snapshot captured before the functional state update. The state update now recalculates objective progress from the latest learner state inside the functional updater, reducing the risk that rapid consecutive submissions overwrite a newer misconception/SLP update.
- Commit: `94dc5e7730feb94752774659ff3f6eae0c38d608`. Verification is pending on the exact head.

## 5. Remaining bugs and release blockers

### P0 — Must close before friend testing

1. **Exact-head browser journey:** confirm the three previously failing PR #71 journeys now pass: diagnostic warm-up after reload, preservation of an existing misconception hypothesis after guided practice, and clearing only the matching hypothesis after an eligible independent re-check.
2. **Full question-draft validation:** run the full repository validator across all draft files. The focused per-bank scans do not establish global uniqueness or schema validity across all topics.
3. **P6 generation/integration:** validate all generated records, public/private separation, evaluator agreement, curriculum mapping, hint safety, duplicate handling and retrieval for all four purposes. Confirm no answer keys leak into browser DTOs.
4. **Content readiness:** P6 Standard has eight of 23 microtopics represented on PR #70; 15 remain. P6 Foundation, P5 Standard and P5 Foundation are not comprehensively authored/integrated. P1 drafts are not a reviewed/published bank.
5. **Authentication and authorisation:** PR #66 remains open. Verify answer evaluation requires a valid authenticated context where required, and test student/parent/reviewer/admin role and learner ownership boundaries.
6. **Server-authoritative learning state:** clients must not be able to self-assert SLP state or clear misconceptions without verified task provenance and server-side validation.
7. **Session persistence:** verify Firestore emulator round-trip, owner isolation, refresh/reopen, duplicate submission and cross-device recovery; same-browser snapshot/resume evidence is not sufficient.

### P1 — Required before any real-data pilot

- Complete staging/production Firebase project separation and server-side credentials; reject accidental development-project fallback.
- Complete privacy/consent, retention/deletion, child safeguarding, incident response, accessibility and security review.
- Decide and document final hosting/API runtime, secrets, monitoring, backups and recovery.
- Verify live Firestore configuration and production rules only in an explicitly approved environment.
- Select a production AI provider only after quality, age suitability, privacy, cost and fallback evaluation.
- Obtain required external/qualified review and explicit pilot authorisation.

## 6. Architecture and deployment boundary

- Firebase Authentication and Firestore are the active working implementation direction for synthetic-data development, not a formally reconciled production architecture.
- The earlier WS01 baseline specified Cloudflare Workers/Hono and Supabase. A versioned WS01 architecture decision/addendum and cross-workspace impact review are still required.
- No production hosting, production Firestore rules deployment, live Firestore migration/write, paid infrastructure commitment or real child data use is authorised.
- GitHub Actions is the shared browser execution environment. ChatGPT and Google AI Studio can access the repository and CI evidence; they do not share a locally installed Chromium binary.

## 7. Immediate execution order

1. Finish exact-head PR #71 browser, Firestore emulator and global draft validation; fix every remaining failure.
2. Finish PR #70 CI after the 102-objective expectation correction; inspect any newly exposed validation, build or browser failures.
3. Reconcile PR #70 with current `main` before merge; review the generated question bank and runtime boundary, not only the diff size.
4. Refresh/reconcile PRs #66, #40, #25 and #32; close or supersede stale PRs only after confirming their changes are either merged elsewhere or no longer needed.
5. Update the master roadmap, gap register and private-beta readiness document from exact CI evidence.
6. Keep private-beta status **NO-GO** until the P0 and required P1 gates are satisfied.

**Definition of readiness:** a green build alone is not a pilot. The exact learner journey, content quality and scope, answer secrecy, authentication/ownership, persistence, privacy and child-safety gates must all pass.


## 8. Follow-up verification — 29 December 2026

After the initial audit snapshot:

- PR #71 run #1080 on `94dc5e7` completed typecheck, application verification and build successfully; Chromium installation also passed. Browser suite result was **10/11 passed**. The two app-level fixes were effective: the diagnostic warm-up selection and targeted independent misconception re-check tests passed. The sole remaining failure was a test timing issue: it read localStorage immediately after the guided response, before the React persistence effect had committed.
- Updated that browser test to wait until the seeded misconception hypothesis is present in persisted local state before asserting it. Commit `e7e8aac7f3a5242596551e768fdf3d5c63511210`. Exact-head CI run is queued; do not call the browser suite fully green until it passes.
- PR #70 run on the preceding head `062e3a7` exposed four more stale completeness totals after the objective-count assertion was corrected. Updated total teaching, practice, independent-verification and adaptive-integration expectations from 94 to 102 in commit `37c0545`. The newer run on head `05d16f9` includes that correction and is in progress; final results are pending.


## 2026-12-29: superseding exact-head status

This section supersedes the earlier pending PR #70/#71 notes above. PR #70, #72, #74, #75 and #77 are merged. The current main commit `0d7996c293c452cd81da0887ddb11162d8284f93` passed Cloud CI run `52448669879`: 63/63 application verification checks, typecheck, production build, all TypeScript node:test files, 15/15 Chromium Playwright desktop/mobile tests, 9/9 Firestore Rules emulator tests, and P5/P6 draft validation of 80 files / 6,400 P6 questions. Playwright starts the built Node server with `npm run start` on port 3000 and verifies the health endpoint and student-safe API delivery.

The P6 runtime migration is complete: 6,400 P6 Standard questions are stored in server-only public/confidential JSON artifacts; no generated question-bank TypeScript monolith remains under `src/`. The current browser JavaScript bundle is 1,690.86 kB (422.68 kB gzip), compared with 18,643.40 kB (1,050.42 kB gzip) before the migration. P6 generation is no longer part of normal dev/build/lint/test commands.

A separate strict all-scope run on the 240-file / 19,200-question repository snapshot failed with 2,787 duplicate learner-facing records across 861 P1 prompt groups. This is a real content defect; the validator was not weakened and no records were removed. The eight legacy P6 draft folders total 80 files / 6,400 questions, but their canonical counterparts are absent; identical/modified/unique counts remain not computable, and all legacy records are preserved. The separate AI Studio corpus (560 files / 44,800 questions) and canonical publisher pipeline are not yet reconciled into GitHub.

Current release decision: **NO-GO for production or real learner data**. Remaining gates are P1 source-level duplicate repair, complete corpus/publisher reconciliation and zero-loss legacy diff, missing P2-P4 and P5 Foundation coverage, full staging identity/guardian ownership and privacy lifecycle verification, backup/restore, incident response, monitoring/cost controls and independent child-safety review. No live production Firestore writes, rules deployments or hosting deployments were performed.


## 29 December 2026 — PR #84 repair continuation (not yet verified)

PR #84 remains open and unmerged. The original repair script was structurally corrupted by repeated copies of its final section and a malformed prompt template; the script was consolidated and the syntax defect corrected. A further safety gap was found during review: candidate generation used broad difficulty buckets and could exceed a specific source level's stated numeric ceiling. The repair generator now filters candidate prompts, worked solutions and single-choice options against any explicit numeric ceiling in the question's `difficultyCalibrationNote`, with a regression test for a P1 level-1 ceiling of 5.

**Verification blocker:** the exact-head P1 preflight and Cloud CI runs on commit `0801509` (run numbers 29 and 1250) both failed before any job step started. GitHub's job records report no runner assignment (`runner_id=0`) and an empty step list; log downloads return `BlobNotFound`, and no diagnostics artifacts were produced. Retrying the failed jobs reproduced the same zero-step failure. This is currently an Actions runner/provisioning or account-capacity blocker, not evidence that the TypeScript tests or application checks ran and failed. Do not describe CI as green or infer test outcomes from these runs.

The PR still changes only the repair workflow, package scripts, repair script and its test file. No P1 question JSON, generated audit report, Firestore data, or live service was modified. The new ceiling filter and regression test are **implemented but unverified** until a runner executes them.

Next gates remain: restore a functioning GitHub-hosted runner; run the template tests and full P1 dry-run; inspect all 2,787 proposed field-level changes including evaluator equivalents and hints; run the strict all-scope validator; review the final diff and only then apply/merge. The 2,787 target is a preflight expectation, not an accomplished repair count.


### Exact-head follow-up — 29 December 2026, commit `44cb1b3`

The P1 repair now has two additional fail-closed safeguards:
- Reject any record with non-empty `acceptedEquivalentAnswers`, because the canonical answer is changed and old aliases cannot be assumed valid for the new problem.
- Reject records with missing/empty L0–L3 hints or hints containing numeric operands, rather than silently carrying operand-specific guidance to a new question.

The calibration-ceiling filter remains in place and checks generated prompt text, worked solution and all regenerated choice labels against explicit numeric bounds in the source calibration note. Targeted tests cover the ceiling rule and both fail-closed metadata conditions. These changes are **implemented but unverified**.

The latest exact-head runs (#33 P1 preflight and #1254 Cloud CI) again ended within seconds with `runner_id=0` and empty job-step lists. No test or build command ran; no logs or artifacts were created. Treat this as an unresolved GitHub Actions runner/provisioning or account-capacity issue, not as a code-level test failure. PR #84 remains unmerged. The changed-file list contains no question-bank JSON; no content writes or Firestore operations occurred.


### Latest exact-head checkpoint — 29 December 2026, `f70635f`

The calibration filter now includes the canonical answer as well as prompt, worked solution and choice labels. A further regression test explicitly checks that single-choice distractors also remain within the source-level numeric ceiling. The fail-closed checks for non-empty evaluator aliases and operand-specific/missing hints remain enabled.

Exact-head P1 preflight run #35 and Cloud CI run #1256 again failed before runner setup: both jobs have `runner_id=0`, zero steps and no artifacts. The failure remains outside the executed test/build steps; code correctness is therefore still unverified. No question JSON was changed. Keep PR #84 open and unmerged until GitHub Actions provisions a runner and all required checks pass.


### Runner retry confirmation — 29 December 2026

A further exact-head attempt on the documentation-updated PR head produced P1 preflight run #37 and Cloud CI run #1258. Both again failed in approximately three seconds with `runner_id=0` and zero steps. This confirms the blocker persists after code and documentation commits; it still does not provide a test result. GitHub's billing documentation states that standard hosted runners for private repositories draw from the repository owner's included compute usage and can be blocked after that usage is consumed without a valid payment method. The actual cause is not visible in the connected job metadata; inspect the run-summary annotations and the repository owner's Actions billing/usage and Actions policy before changing workflow code.


### Billing and public-status diagnosis — 29 December 2026

A fresh GitHub repository API check confirms `somanig/adaptive-learning-platform` is **private** and uses the standard GitHub-hosted `ubuntu-24.04` label. GitHub's official status page currently reports Actions operational and no incident for 29 December 2026. The latest jobs still show `runner_id=0` and zero steps.

This makes the repository owner's Actions included-compute allowance / billing budget the first account-level check. GitHub documents that standard hosted runners for private repositories consume the owner's shared included compute usage; if that allowance is exhausted and there is no valid payment method, usage is blocked. If a payment method exists, a budget configured to stop usage can also block it. This is a **leading hypothesis, not a confirmed root cause**: the connected GitHub interface cannot read the owner's billing dashboard or private Actions usage endpoint.

Owner verification path: GitHub avatar → Settings → Billing & licensing → Usage; inspect Actions compute usage and included allowance. Then open Budgets and alerts and inspect any Actions budget with “stop usage when budget limit is reached”. Separately inspect repository Settings → Actions → General for Actions permissions. The repository's Settings → Actions → Runners page is for registered self-hosted runners; it will not list GitHub's shared hosted `ubuntu-24.04` pool.

No workflow or question data was changed as part of this diagnosis. Do not switch to self-hosted runners on the end-user laptop. Once the billing/permissions cause is resolved, rerun the existing preflight and Cloud CI workflows.

### Public repository and hosted-runner recovery — 29 December 2026

The repository owner changed `somanig/adaptive-learning-platform` to **public**. GitHub's repository API confirms `private=false`. Retrying the previously runner-less workflows now allocates standard hosted runners: jobs progressed through setup and checkout, confirming the runner-allocation blockage is resolved. This does not make CI green.

The first real execution exposed a TypeScript syntax defect in `scripts/repair-p1-duplicate-stems.ts` in the P1 dollar-note template around line 674. Several quick repairs were themselves malformed because the file content replacement cut the array closure; the latest branch commit `ed4e0c7` uses a template literal and restores the closing array. The exact-head preflight for this latest commit is still pending; previous preflight attempts failed at the syntax step. Cloud CI on earlier head `a1ae5fe` also failed typecheck at the same location. Do not treat those runs as successful validation.

A limited scan of the current default-branch tracked files found no service-account private key, GitHub token pattern, or committed `.env` file; `.env.example` contains placeholders. `firebase-applet-config.json` contains client-side Firebase configuration (including a Firebase API key), which is designed for browser use and is not a Firebase Admin credential. This was not a complete Git-history or every-branch secret audit; keep GitHub secret scanning enabled and rotate any credential found in historical commits. The repository is public, so all source, docs, workflows, and commit history are publicly readable.

PR #84 remains open and unmerged. No question-bank JSON or live Firestore records have been changed. Continue with exact-head P1 tests, full-corpus dry-run and strict validator; only after all gates pass may any repair be applied.

### Final verification checkpoint — 29 December 2026

The repository is public and GitHub-hosted runner allocation is restored. On PR #84 head `dab8015`:
- P1 duplicate-repair preflight run #63 **passed**: 6/6 targeted tests passed; the read-only full-corpus dry-run checked 160 files / 12,800 questions and planned 2,787 deterministic repairs across 861 duplicate prompt groups. The planned result has 12,800 unique normalized prompts across 69 files. **writesPerformed=false**; no question JSON was changed.
- Cloud CI run #1284 **passed**: 73 application verification checks, typecheck, frontend/server build, all TypeScript node:test suites, Chromium installation, 15 Playwright desktop/mobile browser tests, 9 Firestore rules emulator tests, legacy P6 audit, and P5–P6 question-bank validation (80 files / 6,400 questions; minimum 20 per purpose).
- P6 reconciliation remains incomplete: 80 legacy files / 6,400 questions exist across eight P6 topics, but all eight canonical folders are absent. The audit status is `canonical_folders_missing_comparison_incomplete`; no canonical-vs-legacy field comparison can be made, no topics are safe to archive, and no legacy files were removed. Duplicate legacy IDs: 0.
- The P5–P6 validator passing validates the legacy/draft batch schema and purpose counts; it does **not** prove canonical P6 folder migration or publication.

PR #84 remains open and unmerged. The P1 repair is still a dry-run plan only; applying it must produce a complete field-level audit report and then pass strict all-scope validation with zero P1 duplicates. No Firestore/live service was touched. Public-repository secret review remains limited to current default-branch tracked files; inspect all branches/history and keep secret scanning active.

### P1 repair applied and grammar corrected — 29 December 2026

The verified P1 repair was applied on the PR branch only by GitHub Actions run #66. The full field-level report is committed at `content/reports/p1-duplicate-stem-repair-audit.json` (schema `p1-duplicate-stem-repair-audit-v1`, 2,787 records). It records before/after prompt, canonical answer, accepted equivalents, options, hints, worked solution, difficulty and purpose.

Automated post-apply checks:
- 6/6 arithmetic repair tests passed; 5/5 prompt grammar tests passed.
- P1 strict validation passed: 160 files / 12,800 questions; 12,800 unique normalized prompts.
- Strict all-scope validation passed: 240 files / 19,200 questions. The validator would fail on any duplicate/empty prompt, duplicate ID, evaluator mismatch, invalid difficulty vector, hint-policy issue, or purpose-count/schema error.
- A further grammar audit corrected 163 singular/plural prompt issues across 38 P1 files; follow-up scan found zero remaining `1 + plural noun` cases in the 2,787 repair records. All 26 numeric records that retained the same answer are make-ten facts whose sum is invariant at 10; all changed learner-facing prompts are unique.
- 69 P1 question files plus the audit report are included in the PR branch. These are draft question-bank files, not live Firestore records and not yet merged to `main`.

PR #84 remains open and unmerged pending fresh exact-head Cloud CI confirmation and final review. The separate P6 canonical-folder gap is unchanged: 6,400 legacy questions remain in eight legacy topic folders; all eight canonical folders are missing. No P6 data was changed.

### P6 runtime publication verification — 29 December 2026

A direct read of `server/data/generatedP6QuestionBank.public.json` on main confirms the P6 Standard runtime bank is already published: 6,400 records across eight canonical `microTopicId` values (800 per topic), 6,400 unique question IDs, 6,400 unique normalized learner-facing prompts, all `publicationStatus=published`, all active, zero requiring human review, and zero quarantined. Every record is P6 Standard / `P6_Standard`.

The legacy-folder audit's `canonical_folders_missing_comparison_incomplete` status refers only to the source authoring directory layout. `scripts/generate-p6-question-bank.ts` deliberately reads legacy `p6-*` / `p6s-*` folders, maps their topic aliases to canonical `sg-math-p6-*` identifiers, and builds the canonical public runtime bank. Therefore the missing canonical source folders are a non-blocking organisation/migration debt, not a P6 student-availability blocker. Preserve the legacy source files; no need to duplicate or archive them merely to satisfy the folder audit.

### P5 coverage correction and next build priority — 29 December 2026

Correction to the earlier CI wording: the P5–P6 validator's 80 files / 6,400 questions were **P6 files only**. The main repository contains no P5 question-bank JSON files, so that run did not validate P5 question-bank content.

P5 currently has lesson-seed batches only:
- Standard: 8 lesson objectives, with 2 guided + 1 independent + 1 transfer seed each = 32 question seeds.
- Foundation: 14 lesson objectives, with 2 guided + 1 independent + 1 transfer seed each = 56 question seeds.
- Neither batch currently includes retention questions.
- The topic catalog contains 16 official P5 Standard micro-topics plus one textbook-supported extension, and 17 P5 Foundation micro-topics. Current lesson batches do not represent all catalog topics: six Standard and three Foundation micro-topics still need lesson coverage.
- No P5 question-bank JSON folders or P5 public runtime bank exist in main.

Next priority after P1 merge: complete the missing P5 Standard/Foundation lesson coverage, then build the P5 question bank across the approved topic/difficulty/purpose structure. Target remains 10–20 questions per topic per difficulty level, with generated content stored and validated in the question bank rather than hardcoded in the UI.
