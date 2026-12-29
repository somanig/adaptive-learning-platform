# P6 Production Readiness — Execution Tracker

**Date:** 29 December 2026 (SGT)  
**Status:** Active release workstream — **NO-GO for production**  
**Priority:** P6 Standard and P6 Foundation only; P5 expansion paused  
**Target:** Safe, reliable P6 learning experience on a selected, isolated hosting platform  
**Controlling references:** Workspace 00 master requirements; Workspace 01 architecture decisions; Workspaces 02–10 in their respective domains; October 2025 MOE Primary Mathematics syllabus.

## Release decision

Do not describe P6 as production-ready until every P0 gate has implementation evidence, exact-head CI evidence, and staging evidence where a live service is involved. A green general CI run is necessary but insufficient. Continue using synthetic learner data only. No production deployment, production Firestore rules deployment, live migration, or real learner-data writes have been performed or approved by this tracker.

## Verified baseline — 29 December 2026

- Main branch HEAD: `714d91435e458af48ec7ec844bd84436aa6fab10`.
- Main Cloud CI run #1314 / run ID `52515617560` completed **successfully** on that exact commit: [Cloud CI #1314](https://github.com/somanig/adaptive-learning-platform/actions/runs/52515617560).
- All 21 substantive CI steps completed successfully, including locked dependency installation, P6 artifact regeneration and clean-diff verification, typecheck, application verification, frontend/server production build, all TypeScript node:test suites, Playwright runner verification, Chromium installation, desktop/mobile browser smoke tests, Firestore Rules Emulator tests, legacy P6 audit, and P5/P6 draft-batch validation.
- Dedicated P6 generation workflow run #4 / ID `52515617608` also completed successfully on the same commit.
- There are no open pull requests at this checkpoint. GitHub currently reports `main` as **unprotected** (branch protection disabled). No GitHub Release is published.
- The implementation is React/Vite/TypeScript with an Express/Node server and Firebase Authentication/Firestore integration. The historical WS01 approved baseline was Cloudflare Pages/Workers + Hono + Supabase. The repository's Firebase direction is the current working implementation, but a formal versioned WS01 architecture addendum and production hosting decision are still open.
- P6 runtime currently contains 6,400 P6 Standard questions across eight microtopics; there is no generated P6 Foundation runtime bank.
- Current P6 scope map: 14 Standard + 9 Foundation official-syllabus-aligned microtopics (23 total). Eight Standard microtopics have 800 runtime records each; six Standard and all nine Foundation microtopics remain unbuilt.
- PR #85 is merged. It preserves exact authored internal difficulty 1–10 in server-side evaluator metadata, strips internal difficulty/evaluator fields from student DTOs, adds runtime count/uniqueness checks, and verifies generated artifacts remain committed and clean after regeneration.
- The repository is public by product-owner decision. Question/evaluator source content is therefore inspectable and is not confidential. Do not rely on source secrecy for high-stakes assessment; continue to enforce the runtime browser/HTTP delivery boundary.
- Firestore emulator tests are not evidence of live staging rules, live persistence, guardian access, backups, or production deployment.

## P0 — required before controlled P6 pilot with real learner data

### 1. Curriculum and content completeness
- [ ] Reconcile all 14 P6 Standard and 9 P6 Foundation microtopics against the October 2025 MOE syllabus (P6 Standard pp.43–44; Foundation pp.49–50).
- [ ] Keep Standard and Foundation objectives, questions, evidence and recommendations separate.
- [ ] Build the six missing Standard microtopics: simple linear equations; circle area/circumference; composite circle measures; missing volume dimensions; composite geometry angles; mean/average relationships.
- [ ] Build all nine Foundation microtopics: fraction/division; fraction division; decimal multiplication/division/rounding; percentage/discount/GST/interest; triangle/composite area; volume/capacity; triangle geometry/angles; pie charts; mean/average.
- [ ] Resolve the content-volume mismatch: the repository currently targets 20 questions per purpose per level (80 per topic/level across four purposes), while the product owner's stated planning target is approximately 10–20 total questions per topic per difficulty level. Keep existing content; document an agreed target and purpose distribution before expanding generation.
- [ ] Ensure guided practice, independent check, transfer and retention check are represented at every supported topic/difficulty cell.
- [ ] Validate mathematics, syllabus scope, representations, units, accepted answers, worked solutions, hints, distractors and language.
- [ ] Reject duplicate/near-duplicate prompts and correlated variants that could inflate independent evidence.
- [ ] Preserve source provenance; original generated content is not MOE-authored or MOE-endorsed.

### 2. Runtime delivery and evaluator integrity
- [ ] Prove actual student HTTP responses contain no canonical answers, evaluator specs, correct-option flags, hidden solutions or reviewer-only fields before submission.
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
- [ ] Add a genuine readiness endpoint distinct from liveness; current `/api/health` reports HTTP 200 regardless of Firebase readiness.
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
