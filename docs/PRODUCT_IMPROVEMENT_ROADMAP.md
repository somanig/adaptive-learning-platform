# Core Product Improvement Roadmap

**Product:** Adaptive Learning Platform  
**Date:** 28 December 2026  
**Version:** 1.0  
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

## 6. Execution status — 28 December 2026

| Slice | Status | Verified result / limitation |
|---|---|---|
| Adaptive SLP re-check propagation | Merged PR #35 | Exact-head CI passed; synthetic browser fixture verifies guided guard and matched independent SLP update. Engine test verifies next purpose changes to transfer. Full browser assertion of post-update recommendation remains open. |
| Parent learning summary and consent controls | Merged PR #37 | Exact-head CI passed including desktop/mobile browser suite. Synthetic UI only; no live guardian identity or consent persistence claim. |
| Reviewer and Admin governance journeys | PR #41 in progress | Typecheck, application verification and build passed; browser suite running. |
| Question publication fail-closed policy | PR #42 in progress | Requires explicit `quarantineStatus: none`; missing metadata now fails closed. Deterministic tests and exact-head CI pending. |
| Session recovery and cloud persistence | Open | Existing synthetic browser recovery coverage is not a live Firestore round-trip or cross-device proof. |
| Server-authoritative SLP and access policy | Open / security-critical | Evaluation endpoint candidate inputs and client-side learner state remain security boundaries. |

### Updated next work order

1. Finish and merge PR #41 and PR #42 only after exact-head CI passes.
2. Add an end-to-end browser assertion that recommendation rationale and next activity change after the SLP re-check, not merely the engine output.
3. Add longitudinal synthetic scenarios for recency, retention decay/review scheduling, confidence calibration and contradictory evidence.
4. Audit question-bank coverage by objective, pathway and pedagogical purpose; surface content gaps without changing objective priority.
5. Strengthen authenticated server-authoritative learner-state updates, evaluator input validation and role enforcement.
6. Complete exact session restoration, Firestore emulator/rules coverage and cross-device synthetic persistence when laptop access is available.

This status supersedes the earlier work-order sequence below; it does not change the product quality gates.

## 7. Reporting format

Each milestone update must state: shipped change, product outcome, PR/commit, exact-head CI result, tests and coverage, remaining risks, and the next highest-value slice. Keep verified, implemented-but-unverified and proposed capabilities clearly separated.
