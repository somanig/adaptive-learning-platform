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


### Cloud browser test environment — 29 December 2026

GitHub Actions is the authoritative shared cloud browser-test environment. The repository already contains `playwright.config.mjs` and `tests/browser/workspaces.spec.mjs`; `.github/workflows/cloud-ci.yml` installs Playwright 1.58.2 and Chromium on an Ubuntu runner. This does not install Chromium inside ChatGPT or Google AI Studio. Both can inspect the shared repository and GitHub Actions results, while browser execution occurs on the GitHub runner.

The latest observed main-branch run (#884, commit `74852a7`) passed typecheck and 56 verification checks but failed before build/browser setup. The logged cause was a validator/catalog field mismatch: draft batches use `microTopicId` matching catalog `key`, while the validator incorrectly indexed `topic.id`. A correction is on branch `fix/cloud-ci-topic-key-validation`; browser execution remains unverified pending a successful rerun.


### Cloud CI browser verification update — 29 December 2026

The latest observed PR-branch run is [Cloud CI run #959](https://github.com/somanig/adaptive-learning-platform/actions/runs/52406984605), on head `3b678ae8f720dc3f74a4f094007b81e156a99335`. Its job confirms that the cloud browser infrastructure is operational: Playwright runner installation, Chromium installation, and desktop/mobile workspace smoke tests all passed. Typecheck, application verification, frontend/server build and Firestore Rules Emulator tests (8/8) also passed.

The workflow remains failed because the final question-authoring draft validator found a duplicate normalized prompt in `p6-percentage-reverse/level-04.json` (`draft_p6s_percentreverse_l04_ic_04`). Therefore:
- **Verified:** Chromium installation and execution of the browser smoke suite on GitHub Actions.
- **Verified:** Firestore emulator rules suite passed 8/8 in this run.
- **Not yet verified:** full Cloud CI green, because global question-bank draft validation still fails.
- **Not implied:** Chromium installed inside ChatGPT or Google AI Studio; these tools share repository/Actions evidence, while browser execution is on the GitHub runner.
- **Not authorised or verified:** production hosting, production Firestore rules, live data writes, or real learner data.

Continue by resolving normalized duplicate prompts across the P6 reverse-percentage batch and any further global collisions, then rerun the full workflow on the exact updated PR head before merge.
