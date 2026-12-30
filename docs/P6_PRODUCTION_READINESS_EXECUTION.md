# P6 Production Readiness — Execution Tracker

The current collaborative release gate is documented in [P6 collaborative review and release](P6_COLLABORATIVE_REVIEW.md). Historical static-manifest and readiness notes below describe the earlier preview workflow. Service readiness checks infrastructure availability, and learner delivery checks each topic’s current managed release.

**Date:** 29 December 2026 (SGT)  
**Status:** v0.1.0-alpha.1 source pre-release published; **NO-GO for hosted production / real learner data**  
**Priority:** P6 Standard and P6 Foundation only; P5 expansion paused  
**Target:** Safe, reliable P6 learning experience on a selected, isolated hosting platform  
**Controlling references:** Workspace 00 master requirements; Workspace 01 architecture decisions; Workspaces 02–10 in their respective domains; October 2025 MOE Primary Mathematics syllabus.

## Release decision

Do not describe P6 as production-ready until every P0 gate has implementation evidence, exact-head CI evidence, and staging evidence where a live service is involved. A green general CI run is necessary but insufficient. Continue using synthetic learner data only. No production deployment, production Firestore rules deployment, live migration, or real learner-data writes have been performed or approved by this tracker.

## Verified baseline — 29 December 2026

- Main branch HEAD: `5883e1e8c1ccb84abcab514a2cc7fa1c4955dede`.
- Public GitHub pre-release published and verified: [v0.1.0-alpha.1 — P6 Technical Preview](https://github.com/somanig/adaptive-learning-platform/releases/tag/v0.1.0-alpha.1). Tag points to the verified main commit above; release ID `502354632`.
- Release-preparation PR #88 merged after exact-head Cloud CI #1322 passed; merge-commit Cloud CI #1323 passed on the release commit: [Cloud CI #1323](https://github.com/somanig/adaptive-learning-platform/actions/runs/52519906923).
- PR #87 HTTPS/readiness hardening merged; main Cloud CI #1321 passed on its merge commit: [Cloud CI #1321](https://github.com/somanig/adaptive-learning-platform/actions/runs/52518976903).
- PR #86 release runbook/tracker merged; main Cloud CI #1319 passed: [Cloud CI #1319](https://github.com/somanig/adaptive-learning-platform/actions/runs/52517454070).
- Main Cloud CI run #1314 / run ID `52515617560` completed **successfully** on that exact commit: [Cloud CI #1314](https://github.com/somanig/adaptive-learning-platform/actions/runs/52515617560).
- All 21 substantive CI steps completed successfully, including locked dependency installation, P6 artifact regeneration and clean-diff verification, typecheck, application verification, frontend/server production build, all TypeScript node:test suites, Playwright runner verification, Chromium installation, desktop/mobile browser smoke tests, Firestore Rules Emulator tests, legacy P6 audit, and P5/P6 draft-batch validation.
- Dedicated P6 generation workflow run #4 / ID `52515617608` also completed successfully on the same commit.
- The source-only alpha is published; this does not imply a hosted deployment or production approval. Branch protection was previously found disabled and must be enabled before a stable production release; current protection state is not re-verified by this release operation.
- The implementation is React/Vite/TypeScript with an Express/Node server and Firebase Authentication/Firestore integration. The historical WS01 approved baseline was Cloudflare Pages/Workers + Hono + Supabase. The repository's Firebase direction is the current working implementation, ADR 0001 now formally accepts Firebase/Express as the alpha and controlled-pilot implementation baseline. Cloud Run in Singapore is the preferred hosting candidate, but deployment is deferred under the strict no-billing constraint; see `docs/ARCHITECTURE_DECISIONS.md`.
- P6 runtime currently contains 6,400 P6 Standard questions across eight microtopics; there is no generated P6 Foundation runtime bank.
- Current P6 scope map: 14 Standard + 9 Foundation official-syllabus-aligned microtopics (23 total). Eight Standard microtopics currently have 800 source candidates each; the runtime compiler publishes 200 per topic (20 at each of ten internal levels). The six remaining Standard and all nine Foundation topics have 150 draft batches and 2,400 draft questions in the repository, but remain excluded from runtime pending independent review.
- PR #85 is merged. It preserves exact authored internal difficulty 1–10 in server-side evaluator metadata, strips internal difficulty/evaluator fields from student DTOs, adds runtime count/uniqueness checks, and verifies generated artifacts remain committed and clean after regeneration.
- The repository is public by product-owner decision. Question/evaluator source content is therefore inspectable and is not confidential. Do not rely on source secrecy for high-stakes assessment; continue to enforce the runtime browser/HTTP delivery boundary.
- Firestore emulator tests are not evidence of live staging rules, live persistence, guardian access, backups, or production deployment.

## Release classification

- **Published:** v0.1.0-alpha.1, public source-only technical preview.
- **Not published/deployed:** no hosted staging or production service, no production Firestore rules deployment, no live migration, and no real learner-data writes.
- **Allowed use:** developer review and adult-led evaluation with synthetic data only.
- **Production decision:** NO-GO until every P0/P1 gate below is satisfied and staging evidence exists.

## P0 — required before controlled P6 pilot with real learner data

### 1. Curriculum and content completeness
- [ ] Reconcile all 14 P6 Standard and 9 P6 Foundation microtopics against the October 2025 MOE syllabus (P6 Standard pp.43–44; Foundation pp.49–50).
- [ ] Keep Standard and Foundation objectives, questions, evidence and recommendations separate.
- [ ] Complete independent curriculum, mathematics and hint-safety review for the six Standard draft topics: simple linear equations; circle area/circumference; composite circle measures; missing volume dimensions; composite geometry angles; mean/average relationships.
- [ ] Complete independent curriculum, mathematics and hint-safety review for all nine Foundation draft topics: fraction/division; fraction division; decimal multiplication/division/rounding; percentage/discount/GST/interest; triangle/composite area; volume/capacity; triangle geometry/angles; pie charts; mean/average.
- [x] Reconcile the content-volume policy: legacy batches contain 20 candidates per purpose and compile to 5 per purpose (20 runtime questions per topic/level); new batches contain 4–5 per purpose (16–20 runtime questions per topic/level). Both satisfy the product-owner target of 10–20 total questions per topic and internal difficulty level.
- [ ] Ensure guided practice, independent check, transfer and retention check are represented at every supported topic/difficulty cell.
- [ ] Validate mathematics, syllabus scope, representations, units, accepted answers, worked solutions, hints, distractors and language.
- [ ] Reject duplicate/near-duplicate prompts and correlated variants that could inflate independent evidence.
- [ ] Preserve source provenance; original generated content is not MOE-authored or MOE-endorsed.

### 2. Runtime delivery and evaluator integrity
- [ ] Complete exact-head CI verification for the P6 public HTTP delivery and built-browser asset boundary tests added in PR #90. Existing route/DTO tests already cover sanitized evaluation; staging remains required.
- [ ] Prove answer evaluation is server-authoritative; client-supplied roles, answers or scores cannot grant authority.
- [ ] Publication fails closed for missing, unknown, quarantined, inactive or unpublished metadata.
- [ ] Inspect built browser assets and API payloads; helper-only tests are insufficient.
- [ ] Verify question banks are not imported into browser entry points or emitted in public bundles.
- [ ] Verify production mode cannot enable anonymous evaluation or test-only bypasses.

### 3. Learner journey and adaptive learning
- [ ] Verify first visit, learner context, diagnostic sampling, teaching, guided practice, independent verification, transfer, retention, pause/resume and return.
- [ ] Verify objective-first selection and explainable recommendation rationale.
- [ ] Verify retries/near-duplicates do not count as independent proof; guided success is not independent mastery.
- [ ] Verify WS02's eight learning states and twelve dimensions remain internal; no self-rating or global ability score.
- [ ] Verify student-facing difficulty is Basic / Medium / Expert only.
- [ ] Preserve Standard/Foundation context through onboarding, delivery, evaluation, SLP and parent summary.

### 4. Child data and access control
- [ ] Emulator tests prove owner isolation, guardian-child linkage, reviewer/admin boundaries, role-escalation denial and unauthenticated denial.
- [ ] Verify authentication and role assignment in actual isolated staging.
- [ ] Implement and verify a trusted guardian-to-learner relationship; current Firestore profile/rule model is owner-oriented and is not yet proof of separate guardian account access.
- [ ] Verify consent, data minimisation, deletion, retention, audit and incident handling before real child data.
- [ ] Keep synthetic learner profiles enforced until safeguarding and access-control gates pass.

## P1 — required before stable production operation

- [ ] Approve a versioned WS01 architecture addendum resolving Firebase/Firestore vs historical Cloudflare/Hono/Supabase decisions, server runtime and hosting.
- [ ] Configure separate development, staging and production Firebase projects/databases and hosting environments.
- [ ] Enforce HTTPS-only production origin validation and secure production configuration.
- [ ] Complete staging verification of `/api/ready`. Branch `p6/production-readiness-phase1` now makes production readiness require both Firebase Admin initialisation and a successful read-only Firestore probe (3-second timeout); exact-head CI and hosted staging verification remain pending.
- [ ] Add rate limits and abuse protection for authentication-dependent, answer evaluation and AI endpoints.
- [ ] Verify structured redacted logs, request IDs, metrics and error alerting.
- [ ] Complete backup/restore drill and reproducible rollback/redeploy from a tagged commit.
- [ ] Test network interruption, expired authentication, timeout and evaluator-unavailable recovery.
- [ ] Complete mobile/desktop usability and accessibility review.
- [ ] Document monitoring, cost limits, data retention and operational ownership.
- [ ] Add open-source licence, contribution guidance, security reporting, provenance and third-party notices.
- [ ] Enable appropriate main-branch protection and required CI checks before the first release tag.

## Release sequence

1. Complete the P6 Standard/Foundation curriculum crosswalk and coverage validator.
2. Complete and strictly validate missing Standard topics.
3. Complete and strictly validate Foundation topics.
4. Complete end-to-end student delivery/evaluator and adaptive journey verification.
5. Finalise WS01 architecture and select hosting; provision isolated staging.
6. Verify staging identity, guardian relationship, persistence, privacy and child-protection controls.
7. Deploy staging; test real sign-in, cross-device recovery, HTTPS, rate limits, backups, restore and rollback.
8. Run exact-head CI and issue a gate-by-gate release decision.
9. Only after all P0 gates pass, publish a versioned release and enable the approved audience.
10. Resume P5 after P6 acceptance.

## Explicit non-claims

- P6 is **not production-ready** and is **not approved for real learner data**.
- 6,400 Standard runtime questions do not equal full P6 syllabus coverage.
- No P6 Foundation runtime bank is present.
- CI success does not prove live deployment, live Firebase configuration, real-account authentication, guardian access, backups, restore, privacy compliance, or real-world usability.
- No production deployment, production Firestore rules deployment, live migration or live learner-data writes have been performed.
- No GitHub Release has been published; the main branch is currently unprotected.

## Status vocabulary

- **Implemented:** code or content exists in the repository.
- **CI-verified:** automated checks passed on an identified commit.
- **Emulator-verified:** Firestore rules passed against the local emulator.
- **Staging-verified:** the feature passed against isolated hosted staging services.
- **Production-deployed:** the identified release is live in the production environment.
- **Independently reviewed:** privacy/security/curriculum/safeguarding review evidence exists.

Do not equate generated `publicationStatus: published`, a successful build, or emulator tests with production deployment or production readiness.


## 29 December 2026 — production readiness probe hardening

- Branch: `p6/production-readiness-phase1`, based on the published alpha release commit plus merged PR #89 documentation.
- Implemented: production `GET /api/ready` now checks Firebase Admin initialisation **and** performs a read-only Firestore document read. A 3-second timeout and fail-closed error handling prevent an unavailable database from being reported as ready. Development mode remains usable without cloud credentials; AI remains optional.
- Added regression coverage for Admin unavailable, Admin available + Firestore unavailable, and both dependencies available. Tests assert HTTP 503/200 and the no-store cache policy.
- Status: **Implemented on branch; CI pending; staging not yet verified.** No live Firebase read was made by this change during authoring; the actual probe runs only when the production readiness endpoint is requested.
- Next gate: run exact-head Cloud CI; then continue with P6 topic-bank completion, learner/guardian access model, rate limiting, staging configuration and operational safeguards. P5 remains paused.

- Expanded PR #90 verification coverage: a real local HTTP request to `/api/question-bank/public` now checks that P6 Standard delivery omits answer keys and exact internal difficulty; a post-build asset audit checks that a P6 question ID and prompt are not embedded in browser JS/CSS. These checks are implemented on the branch and await the updated exact-head CI run.
- The readiness route also catches unexpected probe rejections and returns 503 without exposing transport details; a regression test covers this fail-closed path.


## 29 December 2026 — PR #90 merged: readiness and P6 delivery boundary

- PR #90 merged to `main` as `d39931d558f769aa0161f40eb2d26e7e0c35708a`.
- Exact PR-head Cloud CI #1330 passed on `ced5ea17eb07591256e4c3d82cb4dab6556dfea5`: typecheck, application checks, production build, all TypeScript suites, Chromium desktop/mobile tests, Firestore Rules Emulator tests, legacy P6 audit and draft validation.
- Main-merge Cloud CI #1331 is running on the merge commit at the time of this checkpoint; do not mark the merge commit CI-verified until that run completes.
- Production `GET /api/ready` now requires Firebase Admin configuration and a successful read-only Firestore document read. The probe has a 3-second timeout, catches unexpected errors and fails closed with HTTP 503. Development mode remains available without cloud credentials.
- The P6 production test now calls the real local `/api/question-bank/public` HTTP route and checks that answer keys, evaluator data and exact internal difficulty are omitted. A post-build asset audit checks that a P6 question ID and prompt are absent from browser JS/CSS.
- The main branch remains unprotected; branch protection and required CI checks are still open.

### Newly confirmed P6 gaps to resolve

1. **Question selection calibration:** PR #85 preserves authored `internalDifficultyLevel` (1–10) in confidential server records, but the current public query and browser selection paths filter/rank using only the three broad `difficultyBand` values. Exact 1–10 metadata is preserved but is not yet shown to be used by the adaptive selection engine. Implement and test server-authoritative fine-grained selection without returning the numeric level to students.
2. **Guardian relationship:** `GuardianOnboarding` is a synthetic demo consent flow. Firestore learner records and rules are owner-oriented (`ownerId`); no verified separate guardian-to-learner relationship is evidenced. Real child data remains blocked.
3. **Curriculum bank:** only 8/14 Standard microtopics have runtime questions; 0/9 Foundation microtopics have runtime banks. Fifteen P6 microtopics remain to be populated and validated.
4. **Operations:** no staging deployment, real staging sign-in, rate limiting, monitoring/alerts, backup/restore drill or rollback evidence is established. Cloud Run remains a candidate only and is not deployed under the no-billing constraint.

P6 remains **NO-GO** for hosted production and real learner data. P5 remains paused.


## P6 generator expansion — 29 December 2026

- Branch `p6/question-bank-generator-all-topics` adds explicit template mappings for all 23 official P6 microtopics (14 Standard, 9 Foundation), using existing P6 lesson objectives as structural templates.
- Generator metadata now derives the correct internal mathematics strand from the official catalogue; Statistics maps to Data Analysis and Measurement/Geometry stays separate from Ratio & Percentage.
- Visual models are selected by topic family (algebra, fractions, ratio, percentage, area/volume, geometry, statistics).
- Generated objective IDs/codes now distinguish P6 Standard (`p6s`) from Foundation (`p6f`); new worked examples cover simple equations, average and Foundation percentage.
- Regression tests assert all 23 mappings resolve to existing source objectives and check strand, visual and ID/code mapping.
- This is **generator readiness only**. The 15 additional P6 topics now have source drafts in the repository, but the review manifest has no matching technical-preview or approval entries for them. Runtime coverage therefore remains 8/14 Standard and 0/9 Foundation until independent review evidence is recorded and release gates pass.

- Follow-up hardening in the same branch makes source discovery include `p6f-*` Foundation folders, replaces hard-coded 8-topic/6,400-record aggregate checks with fail-closed counts derived from the complete topic batches, and exposes the generated objective collection as `P6_GENERATED_OBJECTIVES` while retaining a deprecated compatibility alias.
- The authoring validator now accepts the two P6 source formats: 20 legacy candidates per purpose or 4–5 new candidates per purpose. The runtime compiler reduces legacy batches to five per purpose and retains new batches, producing 16–20 runtime questions per topic/internal level. The 15 draft-only topics remain blocked from publication pending independent review; this resolves the former volume mismatch without weakening review gates.
- The first CI run caught a generated-artifact difference when the existing fraction template mapping was changed. That mapping has been restored to preserve the current 6,400-question runtime output; the next exact-head run verifies the corrected generator and committed artifacts.

#
### P6 draft inventory and approval gate — 30 December 2026

- The current `main` branch already contains 150 draft JSON batches for the 15 remaining P6 topics (6 Standard, 9 Foundation): ten internal levels per topic and 16 questions per batch, totalling 2,400 draft questions.
- The draft records remain `unpublished_draft`, require human review, and have pending curriculum, mathematics and hint-safety statuses.
- The deterministic P6 mathematics regression test checks all 2,400 draft answers against topic-specific formula expectations. This is arithmetic verification only; it does not replace curriculum, pedagogy, language or hint-safety review.
- The duplicate-stem diagnostic checked 390 files and 21,600 prompts, reporting zero duplicate prompt groups.
- The review manifest has no technical-preview or approval entries for these 15 topics. The generated release evidence therefore continues to contain only eight generated Standard topics and 1,600 public runtime questions; all 15 new topics remain excluded.
- PR #92 is not a safe merge candidate: its branch has the same repository paths as current main but carries older generator/runtime artifacts that do not preserve the current review-gated publication boundary. Do not merge it wholesale.

## P6 volume policy and release coverage gate

New P6 batches target 16–20 original questions per microtopic per internal level,
with 4–5 questions for each of the four purposes. The existing 80-candidate source batches
remain valid and compile to 20 runtime questions per topic/level. New 16–20-item
batches are retained without padding. This policy does not relax validation of
content, scope, hints or duplicates.

Run `npm run question-bank:check-p6-production` to inspect the runtime coverage
matrix. It exits with a failure while any of the 23 official microtopics lacks
a complete level/purpose distribution or has invalid public/private pairing.
A coverage pass alone does not establish mathematical correctness, staging
readiness or approval for real learner data. Existing runtime coverage remains
8 Standard topics and zero Foundation topics until new validated banks are built.

## Server-calibrated P6 selection

P6 practice now requests a server-selected question using the authored private
1–10 difficulty level. When no specific level is supplied, the three broad
bands target levels 2, 5 and 9. Selection respects objective, pathway, purpose,
exposure and variety, and checks that the chosen record remains eligible in
the active store. Numeric calibration and answer keys are not sent to students.

The calibration index currently covers the checked-in P6 corpus. Additional
Firestore-only questions require a server-side index before they can be selected.
Answer checking requires a signed-in, verified student and sends the identity
token to the server. Synthetic browser tests may use the staging-only fixture
flag. The server still requires authentication.

This change does not complete the remaining 15 microtopics, verified guardian
relationships, staging security and operations evidence, or the production
release review. P6 remains **NO-GO** for real learner data.

## Content review gate

The eight existing P6 banks are pinned by source digest as a technical preview.
They have no recorded independent approval. New or changed topic batches cannot
be generated into the runtime bank until the manifest records curriculum,
mathematics and hint-safety reviews for the exact source digest, with at least
two distinct reviewers. Review evidence must be recorded by the actual reviewers.
The source digest covers all ten levels and their complete draft content.

The production coverage check also requires approved reviews for every official
P6 topic, including the existing preview. A preview entry never satisfies that
requirement. Review records are stored in
`server/data/p6ContentReviewManifest.json`. Obtain current digests with
`npm run question-bank:review-p6`. Never populate approval records without
completed human review. GitHub review and protected branches should control
changes to the manifest.

### Production readiness and content evidence

The production `/api/ready` response requires complete generated P6 content
and independent approval for all official topics in addition to Firebase and
Firestore availability. The generated evidence is verified by CI against the
source batches and review manifest. The current preview intentionally reports
`not_ready` in production. Development remains available for synthetic testing.
Readiness must be enforced by the hosting platform before routing traffic.

## Remaining-topic draft package

The 15 previously missing official microtopics now have 2,400 unpublished
questions across 150 batches. Each level has four questions per purpose.
The deterministic draft script is `scripts/draft-remaining-p6-topics.ts`.
Its default mode is a dry run and `--write` refuses to overwrite existing
folders. The generated questions are provisional and require independent
curriculum, mathematics, hint-safety and difficulty review.

The drafts use a small set of task structures with shared variant families.
Reviewers should assess diversity, language, scope, difficulty progression and
independence before approval. The runtime generator excludes unapproved new
topics. Existing preview banks remain pinned, and changes to those banks
require review. Run the review report for current digests and decisions.
Production readiness remains blocked until approved content is generated and
the other release gates are satisfied.


## 30 December 2026 — bulk approval and production-pilot status refresh

This section supersedes earlier statements that described the static review manifest as the only review mechanism. The repository contains legacy Firebase/Firestore review work and the Cloudflare Workers/D1 application. By product-owner decision, Cloudflare Workers/D1 is the canonical backend for the already-live platform and all forward P6 development. Firebase/Firestore is not a parallel production path.

### Verified repository and CI state

- Current main commit at this checkpoint: 5e69b37b4ecab254d3fc32e29c8979f0648bdf6d, merged from PR #102.
- Main Cloud CI #1363 passed on that exact commit: https://github.com/somanig/adaptive-learning-platform/actions/runs/52564145492.
- PR #97 added 2,400 provisional questions for the 15 previously missing P6 topics. They remain provisional drafts and are not automatically released.
- PR #98 implemented the Firebase/Firestore collaborative question-review workflow and admin-controlled per-topic release.
- PR #99 added a separate Cloudflare Workers/D1 P6 pilot. Its deployment summary records 8,800 seeded source questions and zero released topics at deployment time.
- PR #100 added verified registration, email verification, password reset, first-admin activation and administrator approval/denial of student and reviewer account requests.
- PR #101 added an email-verification fallback.
- PR #102 added Google sign-in. Its PR evidence says the live sign-in popup reaches Google's account selector. The latest main CI passed; CI is not proof that every production deployment component is current.

### What is implemented — and what is not

**Review workflow design previously implemented in Firebase/Firestore (PR #98; reference only):**
- Per-question review across curriculum alignment, mathematical correctness and hint safety.
- At least two distinct reviewer accounts required in each review area for each question.
- Reviewer decisions are saved and audited; reviewers cannot overwrite another reviewer's decision.
- Admin can publish or withdraw a topic after every question has the required independent approvals and automated validation.
- A new review decision withdraws the topic; content digest changes require fresh review.
- Production learner delivery is gated by a current topic release matching the content digest.

**Cloudflare Workers / D1 live application (PRs #99–#102):**
- An independent P6 pilot application and D1 question store.
- Student/reviewer/admin account roles and administrator-controlled account approval.
- Review and release records; students are intended to see only released questions.
- Account approvals are distinct from question-content approvals.

**Not evidenced as implemented:**
- A bulk approve / approve-selected / approve-all operation for question reviews.
- A bulk publish operation that releases several topics at once.
- A completed human review campaign for all live D1 questions (must be verified from current D1 records).
- The current live topic-release state (must be read from D1; the historical seed checkpoint is not current-state evidence).
- A verified production deployment of the Firebase/Firestore collaborative review workflow.

The phrase “bulk approval process” must therefore not be treated as complete. The repository contains review queues and per-question, per-dimension decisions, plus admin topic release. It does not currently document or evidence a safe batch approval action. The Cloudflare seed explicitly starts with zero released topics.

### Scale of the remaining review work

The Cloudflare pilot documentation says each question needs approval in three areas (curriculum, mathematics and hint safety) from at least two distinct reviewers. At 8,800 seeded questions, that is up to 52,800 reviewer-area approvals if every question is in scope and every area is recorded separately. This is a workload estimate, not a claim that all 8,800 records are valid, in-scope or ready for review. The 2,400 questions for 15 formerly missing topics are provisional and must not be treated as pre-approved.

### Required next work

1. Treat the live Cloudflare Workers/D1 application as canonical. Verify the deployed Worker revision, D1 migration version and current topic-release records. Do not mix its data with Firebase/Firestore.
2. Add a safe bulk-review workflow if desired: reviewer assignment by topic/level, filtered batch selection, per-question decision records, reviewer identity, digest binding, rationale, timestamps, concurrency protection and immutable audit events.
3. Do not allow a batch operation to manufacture approvals. Each question must still receive the required independent human decisions in all three review areas from two distinct accounts. Batch tooling may streamline navigation/assignment/submission but cannot replace the evidence.
4. Add a bulk topic-release queue for administrators only after the individual question approvals and automated gates are complete. Each topic release must remain separately auditable and digest-bound; a failed topic must not block or accidentally release another.
5. Add tests for partial batch failure, stale digest, concurrent reviewers, duplicate submissions, reviewer self-overwrite, missing rationale, role escalation and release withdrawal after content changes.
6. Run a synthetic end-to-end pilot test: create reviewer accounts, record real test decisions, verify audit records, release one synthetic topic, confirm student delivery, withdraw it and confirm delivery stops.
7. Record live deployment URL/environment, deployed commit, D1 migration/seed version, reviewer identities (non-sensitive IDs only), topic release states and exact-head CI evidence in the release runbook.

### Current decision

**Bulk content approval: NOT IMPLEMENTED / NOT STARTED as a production batch operation.**  
**Cloudflare/D1 per-question review: IMPLEMENTED; the independent-review schema and resumable reviewer queue are being strengthened in the current implementation branch.**  
**Cloudflare Workers/D1: canonical live backend. PR #99's 8,800-question seed and zero-release state are historical checkpoint details, not current live-state evidence.**  
**Account request approval: IMPLEMENTED in PR #100; this is not question-bank bulk approval.**  
**Production release: NO-GO.** No claim of a completed content approval campaign or broad learner release is supported by the repository evidence.



### Architecture decision — 30 December 2026

**Cloudflare Workers / D1 is the canonical backend for the live platform and all forward P6 production work.** The platform is already live; this is not a launch-target selection or a proposal to create another pilot.

- Preserve the live Cloudflare Workers/D1 application and its existing user, content, review, release and audit data.
- Keep all forward P6 review, bulk-review and topic-release work on Cloudflare Workers/D1.
- Do not build a parallel Firebase/Firestore production path or migrate live users/content to Firebase.
- Reuse concepts from Firebase/Firestore work only by implementing the required behaviour in the Cloudflare/D1 path after inspecting its current code and schema.
- Historical PR #99 evidence that the initial seed had zero released topics must not be represented as the current live release state. Verify current release state directly from the live D1-backed application.

The remaining implementation work is therefore a Cloudflare/D1 enhancement and verification task, not a backend migration decision.


### Architecture decision — canonical live backend

Cloudflare Workers / D1 is the accepted system of record for the live platform. Keep all forward P6 work on this stack. Firebase Authentication may remain the identity-token provider, while D1 remains authoritative for application roles, enrolment, content, review decisions, releases and learner progress. Do not migrate live content/users to Firestore or create a parallel production review store. See [ADR 0002](ADR-0002-cloudflare-workers-d1-canonical-live-backend.md).


## 30 December 2026 — PR #105 merged and next production gates

- PR [#105 — Add safe manual Cloudflare configuration validation](https://github.com/somanig/adaptive-learning-platform/pull/105) was squash-merged to `main`.
- Merge commit: `82d0421309b043a5aedfe34b31de93aa6173a260`.
- Exact PR-head Cloud CI [#1380](https://github.com/somanig/adaptive-learning-platform/actions/runs/52639149534) completed successfully on head `eb282e8285ef3787528f804af71d86277c916353`. The full job, including desktop/mobile browser smoke tests, Firestore emulator tests and content/draft audits, completed successfully.
- The PR adds `.github/workflows/cloudflare-config-validation.yml`, manually triggered only. It validates the repository's Cloudflare/Firebase web configuration, builds the Cloudflare application and runs Wrangler dry-run packaging. It does not deploy, apply migrations, seed D1 or change billing.
- The manual workflow has **not yet been dispatched or evidenced as passing**. The GitHub connector available during this operation exposes workflow-run reads but no workflow-dispatch action. Run it from GitHub Actions → Cloudflare Configuration Validation → Run workflow, selecting `main`; record its run URL and result. Do not paste secrets into chat.
- No Worker deployment, D1 migration, seed, topic release or real learner-data operation was performed by this merge.

### Production status and ordered work

**Release remains NO-GO for real learner data.** PR merge and CI are source/automation evidence only.

1. Dispatch and pass the non-deploying configuration validation workflow on `main`.
2. Read the live Worker version and D1 binding; inspect the live migration history and topic-release state. Do not infer current state from old seed counts.
3. Take and verify a recoverable D1 backup; inspect migration 0003 against the live schema; apply it only after backup verification; verify schema and preservation of reviewer records.
4. Deploy the exact reviewed Worker commit in a controlled step and run synthetic authentication, reviewer isolation, review-queue, release/withdrawal and student-delivery tests.
5. Complete and independently review all P6 Standard/Foundation content. No generated draft or account approval is a content approval.
6. Close guardian/consent/privacy/accessibility and operational controls, including monitoring, rate limits, restore and rollback.
7. Conduct a synthetic end-to-end release proof and issue a gate-by-gate decision before enabling real learner data.

### Status correction

- Cloudflare Workers/D1 remains the canonical live backend; Firebase Authentication is the identity-token provider only.
- The Firebase/Firestore references in older documentation describe legacy/reference implementation and must not be interpreted as a second production backend.
- The README and release tracker are being aligned to this decision. Historical content counts and deployment snapshots are not current live-state evidence.


## 30 December 2026 — P6 draft hint-quality repair (PR #115)

- PR [#115](https://github.com/somanig/adaptive-learning-platform/pull/115) was merged as `189773255d2e68edb0020114e3d75df3074d4ff8`.
- All 150 unpublished P6 draft batches (2,400 questions) were updated with topic-specific hint ladders for the 15 topics that do not yet have released runtime content. Hint openings vary by purpose: guided practice, independent check, transfer and retention check.
- Generated difficulty tiers are now explicitly labelled uncalibrated. Numeric scaling or arithmetic complexity is not treated as proof of learning difficulty.
- Exact-head Cloud CI [run #52667602717](https://github.com/somanig/adaptive-learning-platform/actions/runs/52667602717) passed all checks, including browser smoke tests and Firestore rules emulator tests.
- The change does not approve or publish any of these drafts. Independent review of mathematical correctness, syllabus fit, pedagogy, language, age appropriateness and hint safety remains required.
- The eight existing Standard technical-preview banks remain unchanged because their source digests are tied to current review evidence. Revisions require a new review cycle.
- Post-merge main Cloud CI and P6 runtime-generation workflows were queued at the time of this update; their final results must be verified separately.
