# P6 Production Readiness — Execution Tracker

**Date:** 29 December 2026  
**Status:** Active release workstream — NOT production-ready  
**Priority:** P6 Standard and P6 Foundation only; P5 expansion paused  
**Target:** Safe, reliable P6 learning experience on the intended hosting platform  
**Source of truth:** Current main plus the P6 release PR; MOE 2021 Primary Mathematics Syllabus updated October 2025; Workspaces 00–04.

## Release decision

Do not describe P6 as production-ready until every P0 gate below has implementation evidence and exact-head CI evidence. A green general CI run is necessary but insufficient. No real child data, live Firestore writes, public registration, or production deployment is authorised by this tracker.

## Verified baseline

- Main Cloud CI run #1302 completed successfully on commit `f85eeef0b0567ffb2b943ed0ea81c7ef9864b52b`.
- P6 runtime currently contains 6,400 P6 Standard questions across eight microtopics; there is no generated P6 Foundation runtime bank.
- Current P6 scope map: 14 Standard + 9 Foundation official-syllabus-aligned microtopics (23 total). Eight Standard microtopics have 800 drafts/runtime records each; six Standard and all nine Foundation microtopics remain unbuilt.
- The P6 release PR #85 preserves exact internal difficulty 1–10 in server-side metadata, removes it from student DTOs, adds runtime count/uniqueness tests and regenerates runtime artifacts in CI. The dedicated generation workflow has now refreshed the tracked evaluator artifact on the release branch; the latest generated-artifact commit is `43a3bbce3e1325a998d1f23a700a847ddd4d1e94`. The final Cloud CI must verify the clean committed artifact after regeneration.
- Open-source policy: question/evaluator source is public by design and is not confidential. Do not rely on answer secrecy for high-stakes assessment. The runtime must still keep answer/evaluator fields out of browser assets and student HTTP responses before submission.
- Existing beta readiness document says no real learner data or production deployment is authorised and identifies unfinished identity, guardian, publication, persistence and operations gates.

## P0 — required before real learner pilot

### 1. Curriculum and content completeness
- [ ] Reconcile all 14 P6 Standard and 9 P6 Foundation microtopics against the October 2025 MOE syllabus (P6 Standard pp.43–44; Foundation pp.49–50).
- [ ] Keep Standard and Foundation objectives, questions, evidence and recommendations separate.
- [ ] Build the six missing Standard microtopics: simple linear equations; circle area/circumference; composite circle measures; missing volume dimensions; composite geometry angles; mean/average relationships.
- [ ] Build all nine Foundation microtopics: fraction/division; fraction division; decimal multiplication/division/rounding; percentage/discount/GST/interest; triangle/composite area; volume/capacity; triangle geometry/angles; pie charts; mean/average.
- [ ] Ensure guided practice, independent check, transfer and retention check at every supported topic/difficulty cell.
- [ ] Validate mathematics, syllabus scope, representations, units, accepted answers, worked solutions, hints, distractors and language.
- [ ] Reject duplicate/near-duplicate prompts and correlated variants that could inflate independent evidence.
- [ ] Preserve source provenance; original generated content is not MOE-authored or MOE-endorsed.

### 2. Runtime delivery and evaluator integrity
- [ ] Prove actual student HTTP responses contain no canonical answers, evaluator specs, correct-option flags, hidden solutions or reviewer-only fields before submission.
- [ ] Prove answer evaluation is server-authoritative; client-supplied roles, answers or scores cannot grant authority.
- [ ] Publication fails closed for missing, unknown, quarantined, inactive or unpublished metadata.
- [ ] Inspect built browser assets and API payloads; helper-only tests are insufficient.
- [ ] Verify question banks are not imported into browser entry points or emitted in public bundles.

### 3. Learner journey and adaptive learning
- [ ] Verify first visit, learner context, diagnostic sampling, teaching, guided practice, independent verification, transfer, retention, pause/resume and return.
- [ ] Verify objective-first selection and explainable recommendation rationale.
- [ ] Verify retries/near-duplicates do not count as independent proof; guided success is not independent mastery.
- [ ] Verify WS02's eight learning states and twelve dimensions remain internal; no self-rating or global ability score.
- [ ] Verify student-facing difficulty is Basic / Medium / Expert only.
- [ ] Preserve Standard/Foundation context through onboarding, delivery, evaluation, SLP and parent summary.

### 4. Child data and access control
- [ ] Emulator tests prove owner isolation, guardian-child linkage, reviewer/admin boundaries, role-escalation denial and unauthenticated denial.
- [ ] Verify authentication and role assignment in actual isolated staging; source rules do not prove deployed controls.
- [ ] Verify consent, data minimisation, deletion, retention, audit and incident handling before real child data.
- [ ] Use synthetic learner data until safeguarding and access-control gates pass.

## P1 — required before stable production operation

- [ ] Configure separate staging and production environments/projects.
- [ ] Verify health/readiness checks, structured redacted logs, request IDs and error reporting.
- [ ] Add rate limits and abuse protection for authentication, answer evaluation and AI endpoints.
- [ ] Complete backup/restore drill and reproducible rollback/redeploy from a tagged commit.
- [ ] Test network interruption, expired authentication, timeout and evaluator-unavailable recovery.
- [ ] Complete mobile/desktop usability and accessibility review.
- [ ] Document monitoring, cost limits and operational ownership.
- [ ] Prepare open-source licence, contribution/security reporting guidance, provenance and third-party notices.

## Explicit non-claims

- P6 is not production-ready.
- 6,400 Standard runtime questions do not equal full P6 syllabus coverage.
- No P6 Foundation runtime bank is present.
- CI success does not prove live deployment, live Firebase configuration, real-account authentication, backups, restore, or real-world usability.
- No production or live learner-data writes have been performed in this workstream.

## Execution order

1. Complete P6 curriculum/objective crosswalk and runtime coverage validator.
2. Complete and validate remaining P6 Standard content.
3. Complete and validate P6 Foundation content.
4. Harden student API and evaluator boundaries with end-to-end payload tests.
5. Close student/parent journey and pathway-isolation gaps.
6. Complete staging, security, monitoring, backup/restore and rollback.
7. Run full exact-head CI and issue gate-by-gate release decision.
8. Resume P5 only after P6 reaches its production acceptance gate.
