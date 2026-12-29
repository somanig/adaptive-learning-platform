# Architecture Implementation Baseline and Reconciliation

**Date:** 28 December 2026  
**Status:** Implementation baseline and decision register — not a replacement for approved WS01  
**Related documents:** WS01 Product Architecture & Technology Decisions; Master Development Roadmap v1.4; Product Improvement Roadmap v1.1

## 1. Purpose

This document records what the repository currently implements, distinguishes it from the earlier WS01 architecture baseline, and lists decisions that must be formally resolved before production. It prevents the team from accidentally reverting working code to an older proposal or treating an implementation choice as an approved production architecture.

## 2. Current implementation facts

| Layer | Observed implementation | Confidence / boundary |
|---|---|---|
| Web client | React + TypeScript application generated through Google AI Studio and maintained in GitHub. | Repository code and CI builds verify the client. |
| Styling and interaction | Component-based responsive UI with student, parent, reviewer and admin workspaces. | Workspace navigation has desktop/mobile browser smoke coverage; complete role journeys remain in progress. |
| Source control | Private GitHub repository; main is the source-of-truth branch. | Repository state and PR history. |
| Authentication | Firebase Authentication integration code is present. | Local configuration and read-only connectivity have been exercised; production identity, role provisioning and account isolation are not established. |
| Data | Firestore integration and persistence helpers are present. | Code-level contracts exist; no production rules deployment or real learner-data round-trip is claimed. |
| Server/API | Repository contains server routes and server-side question-bank evaluation logic. | CI builds the server. Final production runtime and hosting are unresolved. |
| Question bank | Public/student-safe and confidential evaluator/task records are separated in the server repository model. | Synthetic static corpus and injected-store tests are used; live Firestore content readiness remains unverified. |
| Adaptive engine | Objective-level SLP, evidence grouping, state transitions, recommendation selection and task-purpose selection. | Deterministic verification and synthetic browser tests are growing; real learning effectiveness is not established. |
| AI boundary | Provider-independent service abstractions and safe deterministic fallbacks are present. | Production provider, quality, cost and operational controls remain undecided. |
| Compute experiments | Kaggle is used for model experimentation. | It is not the system of record or a production application dependency. |

## 3. Historical approved baseline

WS01 v1.0 records React/Vite/TypeScript, Cloudflare Workers + Hono, Supabase PostgreSQL/Auth/Storage, Cloudflare Pages, GitHub, Vitest/Playwright and a provider-independent AI service layer.

That baseline remains part of the decision history. The active repository has since adopted Firebase/Firestore integration and a Google AI Studio-generated React/TypeScript application. The Master Development Roadmap records the 28 December instruction to proceed with the Firebase working direction for current implementation.

This is not evidence that the original WS01 approval has been formally superseded. A versioned WS01 decision/addendum and cross-workspace impact review are still required before a production architecture is approved.

## 4. Current working architecture

For synthetic-data product development only:

- React + TypeScript client.
- Firebase Authentication integration.
- Firestore integration and source-controlled rules.
- Server-side API routes for question-bank retrieval and evaluation.
- Provider-independent tutor/recommendation boundaries.
- GitHub as code source of truth.
- CI using typecheck, application verification, frontend/server build and Playwright browser tests.

Do not introduce Supabase or Cloudflare service dependencies simply to match the older WS01 baseline. Equally, do not treat the current Firebase integration as production-ready or assume a final hosting/API runtime.

## 5. Decisions still open

| Decision | Current position | Required resolution |
|---|---|---|
| API hosting/runtime | Server routes exist; final deployment runtime is not selected. | Compare supported Firebase and non-Firebase runtimes against cost, security, operational needs and existing code. |
| Data platform | Firebase/Firestore is the active working direction. | Confirm final data model, indexes, ownership model, emulator coverage, backup/export and retention. |
| Authentication and roles | Firebase Auth integration exists; application role directory and server checks require review. | Define trusted role provisioning and server-enforced access policy. |
| Learner-state authority | Client-side state updates and public deterministic evaluation route remain security limitations. | Move sensitive state transitions behind authenticated server-authoritative operations. |
| Question-bank storage | Public and confidential records are separated in repository model. | Define production storage, publication workflow, reviewer approval and version rollback. |
| AI provider | Provider-independent boundary is preferred. | Select only after quality, privacy, age-suitability, cost and fallback evaluation. |
| Hosting and environments | Not authorised or finalised. | Define development/test/production separation, secrets, domains, observability and release process. |
| Backup and recovery | Helpers exist; live recovery not verified. | Test backup, restore, deletion, retention and incident scenarios. |
| Cost | Target is no-cost development where practical. | Validate actual service limits and establish hard usage ceilings before any paid commitment. |

## 6. Security and child-safety implications

The following are release blockers for real learner data:

1. The public question-evaluation endpoint accepts caller-supplied candidate misconception codes. Opaque response indexes reduce direct disclosure but are not a complete privacy or abuse boundary.
2. Learner progress and misconception resolution must not be trusted solely because the client submits them. The server must authenticate the learner context, verify task provenance and authoritatively apply permitted state transitions.
3. Firestore rules must be emulator-tested for ownership, guardian linkage, reviewer/admin separation, field validation and query compatibility.
4. Consent, data minimisation, retention/deletion, audit, safeguarding and incident response need explicit review.
5. No real child data, production deployment or rules deployment until the required approvals and test gates are complete.

## 7. Verification status

- GitHub CI verifies typecheck, deterministic application tests, frontend/server build and desktop/mobile browser smoke tests.
- PR #34 exact-head CI run 52228427762 passed all steps and was merged.
- PR #35 adds a browser-level synthetic test for the targeted misconception re-check path; its CI status must be checked on the exact current head.
- Firebase read-only connectivity was previously exercised, but this is not a live persistence/security certification.
- No production hosting, production Firestore rules deployment, live migration, paid service or real learner-data use is authorised by this document.

## 8. Architecture decision gate

Before any pilot or production work, Workspace 01 must issue a versioned architecture decision/addendum that:

- confirms or replaces the current working Firebase direction;
- selects the API/server runtime and hosting;
- defines authentication, role authority and learner-state mutation boundaries;
- defines Firestore schema, indexes, rules, backups, retention and recovery;
- records the operational cost model and security controls;
- maps impacts to WS05, WS08, WS09 and WS10.

Until that decision is complete, the working architecture is suitable only for continued synthetic-data development and test validation.

## 9. GitHub implementation checkpoint — 28 December 2026

Repository state observed on `main`: `c48e8a3353bd86a4dc65230479da3bd37141b79a`.

Three open pull requests have direct architecture/security implications:

- **PR #69 — staging/production Firebase configuration hardening (open):** explicit client environment selection; required staging/production Firebase settings; client/server project and database identity checks; rejection of the repository development project; fail-closed production server startup when Firebase Admin credentials are not configured and verified. This is proposed code until merged and verified.
- **PR #66 — verified sign-in for answer evaluation (open):** browser sends Firebase ID token; server authentication middleware validates it; unauthenticated/rejected requests return an auth-required unavailable state. The PR describes an explicit CI-only intercepted-fixture flag; ensure it is disabled outside CI.
- **PR #40 — question publication contract tests (open):** adds direct tests for published/active/non-quarantined student delivery and safe lifecycle mapping.

The combined status queries observed for these PR heads returned no status entries. Do not record exact-head CI as passed based on this response; refresh GitHub Actions runs/checks before merge.

The merged PR #61 provides Firestore Emulator rules regression coverage. This is useful evidence for checked-in rules but is not a complete authorization audit: server routes, trusted role provisioning, guardian linkage, learner-state writes and production project configuration still require separate verification.

### Updated architecture next steps

1. Confirm PR #69 and #66 exact-head CI, inspect the relevant workflow run details, and merge only when required checks pass.
2. Verify that no service-account credentials, private keys or secrets are exposed in browser environment variables or committed files.
3. Ensure learner evidence, misconception resolution and SLP transitions are server-authoritative and task-provenanced.
4. Complete a route-by-route auth/role/ownership matrix and negative tests for cross-user access.
5. Retain Firebase/Firestore as the working synthetic-data implementation direction; do not treat it as a final production architecture until the WS01 addendum and WS05/08/09/10 impacts are resolved.

### 29 December 2026 — P6 question-bank runtime integration (PR #70, CI pending)

The Guided Practice empty state was traced to a data-path gap, not a missing authoring corpus. `LessonPlayer` selects only eligible published records from `QuestionRepository`; the client static fallback previously read only `PUBLIC_STUDENT_SAFE_QUESTIONS` (43 records). The P6 authoring JSON files were not loaded by either the client fallback or the server static evaluator, so the UI truthfully found no eligible question for most objectives while displaying the misleading “being prepared” copy.

The PR branch now adds `scripts/generate-p6-question-bank.ts`. It maps the eight completed P6 Standard microtopics to dedicated objective IDs, converts source records through `buildCanonicalQuestionBundle`, and emits two build-time artifacts: a student-safe public catalogue under `src/data` and a confidential evaluator catalogue under `server/data`. Only records that pass canonical validation, evaluator smoke checks, publication eligibility and quarantine checks enter the student catalogue. The private answer/evaluator file is never imported by client code. Internal 1–10 calibration is removed from generated public records; student-facing difficulty derives from the public band.

The generated objectives and public questions are connected to `src/data/curriculum.ts` and `questionBankPolicy.ts`; server static fallback now loads the corresponding confidential records for answer evaluation. Package scripts run generation before dev, lint, test and build. This is a code change on PR #70, not yet merged or runtime-verified. No live Firestore write or deployment has been performed.

P6 source-bank prompt repairs: Percentage Change, Percentage Reverse, Ratio Basics, Ratio Relations, Ratio Sharing and Fraction Division have been corrected for duplicate prompts across purpose pools and/or difficulty levels; each of those six topic banks has been checked at 800 unique normalized prompts. Algebra Simplification and Algebra Unknown were also checked across all ten levels with no duplicate normalized prompts. Percentage Change had two additional direct-answer hint mismatches corrected. The full CI validator remains the gate for the complete corpus.

### 29 December 2026 — delivery wiring and generated-bank execution evidence

The generated student catalogue is now connected to the default `QuestionRepository` through `questionBankClientAdapter`. Public question content is retrieved from the validated static catalogue; answer submission posts only the question ID, learner input and bounded misconception recheck codes to the same-origin `/api/question-bank/evaluate` endpoint. The server evaluates against its server-only confidential map. The server lookup now falls back to a validated static record when Firestore has no matching ID, while a matching unpublished Firestore record still suppresses the static copy.

The generator was executed in Cloud CI and reported **6,400 source questions, 6,400 published, zero blocked**, with exactly 1,600 questions in each of guided, independent, transfer and retention pools. Eight generated objectives are added to the student curriculum. Topic-specific worked examples are separate from the live question pool, so the answer to the first Guided Practice item is not shown immediately before that same item. Visual models are selected by topic strand. The P6 fraction-division batch target was corrected to canonical taxonomy ID `sg-math-p6-fraction-divide`.

Typecheck and the 58 application verification checks passed in the last completed Cloud CI attempt. The full workflow then failed in the separate P1 draft validator on a duplicate in P1 Addition Concept; this was corrected in the branch. A subsequent exact-head Cloud CI run is in progress. Do not describe the overall PR as CI-green or merged until the full workflow, browser smoke tests and Firestore emulator checks complete successfully.

### Release-scope clarification

The CI draft validator now runs with `--scope=p5-p6`, so the release gate covers P5/P6 banks rather than unrelated P1 authoring material. The explicit `question-bank:validate-all-drafts` command remains available for the wider repository audit. Existing P1 draft banks are not part of this P6 publication and have not passed the all-drafts audit; they remain unpublished. The current P6 Standard release contains eight topic banks (6,400 questions). P5 question-bank authoring is not yet represented in this branch and remains a separate next phase; P6 totals must not be presented as P5/P6 combined coverage.

 
### Integrated implementation and security checkpoint — 29 December 2026

PR #70 now carries the P6 Standard question-bank generator and the following architecture fixes:

- **Question bank:** 6,400 P6 Standard questions across eight microtopics are generated from 80 authoring files. The validator passed the P5/P6 scope on the earlier verified PR head; the generator reported 6,400 eligible public records and 0 blocked. Public records and confidential evaluator records remain separated.
- **Objective catalog:** the generated eight P6 Standard objective metadata records are now emitted for both client and server. The source syllabus catalog remains 94 baseline objectives; the runtime client/server catalogs contain 102 (94 + 8 generated P6 Standard objectives). This avoids the previous mismatch where the client knew the generated objective IDs but server-side SLP logic did not.
- **Auth boundary:** answer evaluation is anonymous only in local development. When `env.isProduction` is true, the route requires auth middleware and verified email. The browser adapter sends a Firebase ID token and maps missing/invalid auth to `auth_required`. The CI-only browser fixture flag is explicit and not enabled in production.
- **Account isolation:** account transitions reset assigned role and active workspace, remove cloud profiles/sessions belonging to other UIDs, and guard asynchronous bootstrap/load work against stale callbacks.
- **Workspace access:** signed-in accounts see only their assigned workspace; admins retain all workspaces. Anonymous mode remains a synthetic demo preview.
- **Cloud browser CI:** GitHub Actions installs Chromium, runs desktop/mobile Playwright smoke tests and uploads diagnostics. Firestore Emulator rules tests passed 8/8 on the earlier verified PR #70 head.

**Important limits:** the 6,400 questions are still generated into a static client fallback and server-only build artifact; they have not been written to live Firestore. The client bundle currently emits a large-chunk warning. No production hosting, production Firestore rules, live migration, staging service-account provisioning or real learner data has been verified.

**Remaining architecture risk:** Firestore rules contain a hard-coded bootstrap-admin email while server role resolution is environment-driven. Before staging, replace this with a server-provisioned admin marker or custom claim and add emulator tests proving that only the configured bootstrap admin receives the role. Route-level learner/guardian ownership and reviewer/admin separation also require a complete negative-test matrix.

**Verification freshness:** run #52409631558 passed the full Cloud CI pipeline on an earlier PR #70 head. Later changes are being revalidated on the current PR head; do not treat the earlier green run as approval to merge the newer head.


## 2026-12-29 verification checkpoint

PR #70 is merged after its exact-head Cloud CI passed. PR #71 then confirmed typecheck, application verification, production build and cloud Chromium installation, but its browser suite failed one of 11 tests. The failed test read localStorage before React's persistence effect had committed; PR #72 adds a wait for the expected persisted state and 14-day browser diagnostics retention. Full exact-head CI remains required.

Production readiness is not established. Outstanding gates include server-authoritative authenticated learner-state mutation, trusted role provisioning, evaluator authentication, Firestore ownership/guardian/role rules, privacy and consent lifecycle, retention/deletion, backup/restore, incident response, and a formally selected hosting/API runtime with staging/production separation. No real learner data or production deployment until these are resolved and evidenced.

## 2026-12-29: verified answer-evaluation boundary

The deterministic answer-evaluation endpoint requires Firebase authentication and verified email in every environment. The browser client sends its Firebase ID token as a Bearer token and fails closed when no token is available. Anonymous evaluation is allowed only when the explicit `VITE_E2E_ALLOW_ANONYMOUS_EVALUATION` CI fixture flag is set; it is not enabled merely because the app is running in development. This does not certify the remaining identity, role-provisioning, learner-ownership, privacy or deployment controls.

## 2026-12-29: CI validation expansion

Cloud CI now starts the built Node server through the documented `npm run start` command and checks both `/api/health` and the app root on port 3000. Draft validation is expanded from the P5/P6 subset to `--scope=all` so P1 authoring data is included. Playwright preview startup uses the package's `npm run preview` script rather than invoking Bun directly.

## 2026-12-29: corpus reconciliation evidence

A read-only inventory of the current GitHub `main` tree found 240 question-bank draft JSON files: 160 P1 files and 80 files across the eight legacy P6 folders. The eight canonical `sg-math-p6-*` counterparts are absent, as are P5 and P6 Foundation draft folders. The 80 legacy P6 files passed the existing P5/P6 validation path (80 questions per file, 6,400 records). The expanded all-scope validator is now part of CI to establish whether the P1 files also pass. The expected 560-file / 44,800-question Google AI Studio corpus is not present in this GitHub snapshot; no missing files are inferred or fabricated.

The new `scripts/audit-legacy-p6-drafts.ts` compares the required fields (`questionId`, normalized prompt, canonical answer, accepted equivalents, options, hint ladder, worked solution, difficulty and purpose) whenever a canonical counterpart exists. In this snapshot it must report canonical folders missing and mark every legacy folder unsafe to archive. It is read-only and performs no deletion. The coverage report now indexes the eligible corpus with Maps in one pass rather than repeatedly scanning the full question array.

The publishing pipeline described in the separate AI Studio status is not yet present in this GitHub tree: `server/lib/questionDraftPublisher.ts`, `scripts/publish-validated-drafts.ts` and `content/published/publish-report.json` are absent. The current P6 generator and its consumers therefore remain in place; removing its automatic invocations before migrating those consumers would break clean-checkout builds. This is an explicit migration blocker, not an approved deletion.
