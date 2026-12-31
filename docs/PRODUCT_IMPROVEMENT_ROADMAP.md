Superseded by docs/ARCHITECTURE.md.
# Core Product Improvement Roadmap

**Product:** Adaptive Learning Platform  
**Date:** 28 December 2026  
**Version:** 1.1  
**Status:** Active execution plan  
**Authority:** Complements the Workspace 00–10 specifications and Master Development Roadmap. It does not silently replace approved workspace requirements.

## 1. North star

Build a learning system that helps each learner make meaningful, durable progress. The core loop is:

**Understand learner context → gather evidence → interpret the SLP cautiously → choose the next learning objective → deliver suitable instruction and practice → verify independently → revisit for transfer and retention → update the SLP and next recommendation.**

The platform must be adaptive in its decisions, not merely personalised in appearance. Every recommendation and meaningful SLP transition should be explainable from evidence.

## 2. Product priorities

| Priority | Improvement area | Outcome |
|---|---|---|
| P0 | End-to-end adaptive learning loop | A real lesson response changes evidence, SLP and the next appropriate learning action in a traceable way. |
| P0 | Evidence integrity and calibration | Guided, independent, transfer and retention evidence remain distinct; contradictions and uncertainty are handled conservatively. |
| P0 | Question-bank quality and coverage | Every delivered task is eligible, versioned, purpose-aligned and supported by adequate objective coverage. |
| P0 | Learner-safe experience | Students receive clear, encouraging guidance without ability labels, rankings, unsupported mastery claims or punitive treatment of pauses/skips. |
| P1 | Session continuity | Pause/resume restores the exact task, stage, draft, hints and relevant session state across supported devices once cloud rules are verified. |
| P1 | Parent learning insights | Parents see understandable objective-level progress, evidence trends, next steps and uncertainty—not raw internal scores or excessive diagnostic detail. |
| P1 | Reviewer quality workflow | Reviewers can inspect content quality, evidence provenance, flagged items and remediation status with auditable actions. |
| P1 | Admin governance | Admin controls for roles, content lifecycle, configuration, consent and audit are separated and permission-checked. |
| P1 | Security and privacy foundations | Authenticated, server-authoritative learner operations; least privilege; data minimisation; retention and safeguarding controls. |
| P2 | AI tutor quality | Contextual explanations and hints are safe, curriculum-aware, measurable and provider-independent, with deterministic fallback and cost limits. |
| P2 | Operational readiness | Reproducible environments, monitoring, backups, recovery, release controls and realistic cost model. |

## 3. Execution roadmap and exit criteria

### Phase A — Prove the adaptive learning loop (active; P0)

1. Prove the complete misconception lifecycle in the browser: provisional observation → supported practice → matching independent re-check → only the matched hypothesis clears.
2. Prove hints, retries, skips, incorrect responses and diagnostic attempts cannot clear a hypothesis or inflate independent evidence.
3. Prove transfer and retention remain separate and affect the SLP only under their defined evidence rules.
4. Prove an SLP update changes the next recommendation for the right reason while preserving objective-first curriculum priority.
5. Persist a machine-readable recommendation rationale: selected objective, evidence signals, prerequisite/curriculum constraints, task purpose, rejected alternatives and rule version.
6. Add deterministic longitudinal learner fixtures covering sparse evidence, conflicting evidence, stale evidence, recovery after misconception re-check and retention uncertainty.

**Exit gate:** browser-level synthetic journeys cover the full API-to-SLP-to-recommendation path; exact-head CI passes; no production data or deployment required.

### Phase B — Strengthen the learning model and content system (P0)

1. Audit the twelve SLP dimensions for task-tag coverage and evidence provenance.
2. Add recency and evidence-independence checks without using elapsed time or engagement as a learning proxy.
3. Audit prerequisite sequencing and objective coverage; expose content gaps instead of silently substituting unrelated tasks.
4. Introduce question-bank quality gates for ambiguity, duplicate/near-duplicate variants, answer/evaluator mismatch, unsafe hints, curriculum mismatch and missing transfer/retention coverage.
5. Keep quarantined and draft content unavailable to learners until reviewed and approved.

**Exit gate:** representative P1–P6 synthetic journeys have explainable objective/task choices; question-bank quality reports are repeatable and quarantine is enforced.

### Phase C — Complete the four workspaces (P1)

1. Student: first visit, diagnostic, lesson, progress, next activity, pause/resume and accessible help.
2. Parent: learner-linked summaries, objective progress, what is developing, what has been independently demonstrated, what needs revisiting and practical support guidance.
3. Reviewer: queue, item-level review, provenance, issue resolution, version history and audit trail.
4. Admin: role assignment, configuration, content lifecycle, consent records, audit and safe operational controls.

**Exit gate:** each workspace has role-specific browser journeys, permission tests, mobile and accessibility checks, and no cross-role data leakage.

### Phase D — Durable services and security (P1 release gate)

1. Verify Firebase Auth and Firestore with emulator-based integration tests.
2. Verify Firestore rules for ownership, role separation, field allowlists, create/update behaviour and query compatibility.
3. Make learner-state mutations server-authoritative; do not trust client-supplied misconception candidates or progress updates as an authority.
4. Verify exact session restoration and progress round-trip across reload and a second browser/device using synthetic accounts.
5. Define data minimisation, retention/deletion, consent, audit, incident response and safeguarding controls.
6. Reconcile architecture documentation with the active Firebase implementation while preserving the historical WS01 approval and recording any required formal decision/addendum.

**Exit gate:** security review and rules/emulator tests pass; architecture and operational decisions are approved; no real child data until separately authorised.

### Phase E — AI, operations and controlled pilot readiness (P2 / gated)

1. Evaluate provider-independent tutor quality against reviewed tasks and safe-hint criteria.
2. Add rate limits, timeouts, deterministic fallback, prompt/version provenance and cost ceilings.
3. Establish hosting, environments, secrets, monitoring, backups, recovery and rollback.
4. Validate content and curriculum claims with appropriate sources and review.
5. Complete independent privacy, security and child-safeguarding review.

**Exit gate:** product owner authorises a defined pilot only after all approvals. No automatic production deployment or real-data use is implied by this roadmap.

## 4. Current work order

1. Complete the browser-level API-to-SLP misconception re-check proof.
2. Add recommendation recalibration and rationale tests after the SLP changes.
3. Add longitudinal recency, confidence and contradiction scenarios.
4. Audit question-bank objective/purpose coverage and quarantine behaviour.
5. Complete parent and reviewer end-to-end journeys.
6. Complete Firestore emulator/rules and exact cloud-session recovery.
7. Reconcile architecture and operational documentation.
8. Proceed to AI-provider and pilot-readiness work only after the P0 learning loop is proven.

Independent workstreams may proceed in parallel where they do not create dependencies or weaken verification. A blocked cloud or laptop task must not stop synthetic tests, code review, documentation or local-independent engineering.

## 5. Product quality gates

- No student self-rating or self-selected mastery.
- No global ability score, peer ranking or fixed learner label.
- No mastery conclusion from one or two responses.
- Missing evidence is not failure.
- Hints, retries, speed, pauses, skips and unanswered tasks are not negative evidence on their own.
- Guided and independent evidence remain distinct; transfer and retention remain separate.
- Only a fresh, correct, unassisted, explicitly mapped re-check may clear the corresponding misconception hypothesis.
- Recommendation objective selection precedes question availability; content gaps must be surfaced.
- Internal SLP states, confidence and diagnostic codes are not exposed as student verdicts.
- All tests use synthetic learners and deterministic fixtures unless separately approved.
- CI success is not evidence of live Firebase, production security, learning effectiveness or pilot readiness.

## 6. Reporting format

Each milestone update must state: shipped change, product outcome, PR/commit, exact-head CI result, tests and coverage, remaining risks, and the next highest-value slice. Keep verified, implemented-but-unverified and proposed capabilities clearly separated.


**Private-beta feedback capture (PR #47 in progress):** adds a structured local feedback report for bug, usability, learning-quality, content and suggestion categories. The report is not automatically submitted or stored; the tester must copy and share it. The form warns against entering personal data. This supports controlled friend testing but does not replace an authenticated feedback service.


**Friend-testing preparation (PR #48 in progress):** added a practical guide for invited adult testers covering the synthetic learner journey, workspace-specific checks, reliability checks, feedback reporting and privacy boundaries. The guide is staged documentation only; no external testing link or account has been created.


**Private-beta P0 security and session safeguards (PR #51 in progress):** Firestore public question reads require explicit non-quarantine metadata for both get and list. Cloud session reads accept only documented session type/stage/status combinations, rejecting malformed or cross-type state. Static regression tests cover these rules. This is source-level validation only; Firestore Emulator authorization tests and approved deployment remain release gates.


**Firebase environment isolation (PR #58 in progress):** the client now requires explicit Firebase settings for staging/production and refuses to fall back to the repository development project. Development retains the existing config. A separate staging project and secure server-side credentials still need to be provisioned and verified; no Firebase environment or deployment has been created by this code change.


---

## 8. Current execution checkpoint — 28 December 2026

The following status is taken from the current GitHub repository rather than older roadmap notes:

| Item | Current status | Product significance / next action |
|---|---|---|
| Question-bank coverage and adaptive recommendation proof (PR #67) | Merged | Adds coverage/recommendation evidence for synthetic friend-testing readiness; does not certify full curriculum coverage or learning efficacy. |
| Firestore Emulator security regression suite (PR #61) | Merged | Adds automated rules regression checks against an emulator; does not certify production project configuration or all server authorization paths. |
| Isolated Firebase environment configuration (PR #69) | Open | Prevents staging/production from silently reusing development Firebase configuration; exact-head checks and review still required. |
| Verified sign-in for answer evaluation (PR #66) | Open | Closes anonymous access to answer evaluation when merged and verified; review token verification and CI-only fixture bypass. |
| Question publication contract tests (PR #40) | Open | Strengthens fail-closed publication eligibility regression coverage; exact-head checks still required. |

### Next priorities (ordered)

1. Refresh exact-head CI and review PRs #69, #66 and #40. Do not infer success from empty status responses.
2. Complete server-authoritative SLP and misconception-state mutation; clients must not be trusted to assert learning outcomes or clear hypotheses.
3. Verify role and learner ownership boundaries across student, parent, reviewer and admin API operations.
4. Expand curriculum/question-bank coverage by grade, pathway, objective and pedagogical purpose; retain quarantine and human-review distinctions.
5. Prove complete browser journey from learner context through diagnostic, instruction, guided practice, independent verification, transfer/retention and explainable next recommendation.
6. Verify exact session restoration and cloud persistence under interruption, expiry and duplicate submission.
7. Complete isolated staging and controlled friend-testing gates before issuing invitations.

**Release boundary:** current work remains synthetic-data development. No real learner records, production deployment, production rules deployment or claim of production readiness is authorised by this checkpoint.

## Current integrated review — 29 December 2026

### Highest-priority execution order

1. Finish PR #70 exact-head verification after the latest server/client objective parity, production answer-evaluation auth, account isolation and workspace-access fixes. Merge only when all required workflows pass on the exact head.
2. Migrate the 6,400 validated P6 Standard records into a non-production Firestore environment through the migration tool; verify idempotency, public/confidential separation, rollback and server-authoritative evaluation. No live write is authorised by the current PR.
3. Replace the generated static client fallback as the primary P6 delivery path with Firestore-backed delivery and bounded lazy loading. The current static fallback increases the client bundle and emits a chunk-size warning.
4. Complete the remaining six P6 Standard and nine P6 Foundation microtopics; then author/validate P5 Standard/Foundation. Run a full P1 validation separately—the current PR #70 validator scope covers only the 80 P6 Standard level files.
5. Rebase and verify PR #40 publication contract tests. PR #66's verified-answer-evaluation behavior is now included in PR #70; close the old PR once the integrated change is merged.
6. Complete route-by-route auth/role/learner/guardian isolation, bootstrap-admin provisioning, cross-device session recovery and all four workspace acceptance journeys.
7. Complete privacy, consent, data retention/deletion, safeguarding, accessibility, support/incident and cost controls before any friend pilot.
8. Resolve hosting/API runtime and isolated staging deployment; no public registration or real child data until release gates are signed off.

### Bugs fixed in the current integration branch

- Duplicate question stems were previously treated as unique when only the purpose label differed. Validation now compares the learner-visible prompt, and the P6 Standard banks have purpose-specific variants.
- P6 Standard generated objective IDs were present in the client catalog but missing from the server catalog. The generator now writes server-side objective metadata as well.
- Account changes could leave the previous role/workspace and cloud learner/session data visible while asynchronous loads were still running. State is now reset, filtered by UID and guarded against stale async responses.
- Signed-in non-admin users could navigate to privileged workspaces. Workspace navigation is now filtered by assigned role.
- Answer evaluation is now verified-auth protected in staging/production while local synthetic development remains friction-free.
- Draft topic lookup now supports both canonical IDs and short taxonomy keys; duplicate diagnostics are more actionable.

These fixes remain on PR #70 until merged and exact-head checks complete.
