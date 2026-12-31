# Master Development Roadmap

**Project:** Making Working Apps — Adaptive Learning Platform  
**Document:** Master Development Roadmap  
**Version:** 1.9  
**Date:** 30 December 2026  
**Status:** Working execution baseline — v0.1.0-alpha.1 source pre-release published; Cloudflare Workers/D1 P6 deployment is live; full P6 production-readiness gates remain open  
**Controlling reference:** Workspace 00 remains the master product authority. Specialist workspaces retain their domain authority. This roadmap coordinates implementation; it does not replace, merge, rename, or supersede any workspace specification.

---

## Release checkpoint — 29 December 2026

- Published public source-only pre-release: [v0.1.0-alpha.1 — P6 Technical Preview](https://github.com/somanig/adaptive-learning-platform/releases/tag/v0.1.0-alpha.1).
- Release commit: `5883e1e8c1ccb84abcab514a2cc7fa1c4955dede`.
- Exact release commit Cloud CI #1323 passed: [run 52519906923](https://github.com/somanig/adaptive-learning-platform/actions/runs/52519906923).
- ADR 0001 was the temporary Firebase/Express baseline for the source-only alpha. It was superseded for the live platform and forward P6 work by ADR 0002 on 30 December 2026: Cloudflare Workers/D1 is canonical, with Firebase Authentication permitted as the identity-token provider only.
- Cloud Run Singapore was the hosting candidate under the earlier Firebase/Express decision; it is not the current live-platform hosting decision.
- P6 production remains NO-GO: 8/14 Standard and 0/9 Foundation microtopics have runtime coverage. The other 15 topics have draft batches in the repository but remain excluded from runtime pending independent review; guardian access, privacy, safeguarding, backups and operational gates remain open.

## P6 production-readiness checkpoint — 29 December 2026

- PR #90 merged as `d39931d558f769aa0161f40eb2d26e7e0c35708a`; exact PR-head Cloud CI #1330 passed.
- Production readiness now includes a real read-only Firestore connectivity probe behind `/api/ready`; P6 HTTP delivery and post-build browser asset boundary tests were added.
- Main-merge Cloud CI #1331 was still running when this checkpoint was written.
- P6 remains NO-GO: 8/14 Standard and 0/9 Foundation microtopics have runtime banks; 15 microtopics remain.
- Exact authored difficulty 1–10 is stored server-side. PR #162 adds a provisional fine-grained P6 pilot selector using recent scored evidence within each pedagogical purpose; exact-head CI/review and educator/pilot calibration remain pending. The complete SLP/prerequisite-driven recommendation loop remains open.
- Guardian onboarding remains synthetic-only; no verified guardian-to-learner link exists. Staging, privacy/safeguarding, rate limiting, monitoring, backup/restore and rollback remain open.
- P5 work stays paused until the P6 acceptance gates are satisfied.

## 1. Purpose and decision rule

This roadmap is the single execution control point for development. Every code change, pull request and technical decision must map to a product requirement, an acceptance outcome and the owning workspace.

The platform is not being built to maximise screens, code volume, engagement or time spent in the application. It is being built to help a learner make meaningful progress through an evidence-based, continuously updated Student Learning Profile (SLP) and suitable next learning activities.

**Priority rule:** Prefer work that completes or validates the learner's end-to-end learning experience and the integrity of its evidence. Infrastructure work is necessary, but must be proportionate and tied to a product capability or release gate.

## 2. Product outcome — what must exist

The initial product is a responsive web application for a curated Singapore primary Mathematics pilot (P1–P6, with Standard/Foundation pathways where applicable). The student experience is primary. The platform also provides Parent/Guardian, Reviewer and Admin workspaces. Educator/classroom tooling and native mobile apps remain later-phase capabilities unless formally reprioritised.

A learner should be able to:
1. Enter with authorised learner context (school/class or grade, subject and curriculum context where available), without self-rating ability.
2. Complete short, low-pressure broad diagnostic sampling and targeted follow-up only where it can change the next learning action.
3. Receive a provisional objective-level SLP, with untested objectives explicitly remaining **Not assessed**.
4. Learn through explanation, examples, scaffolding and guided practice.
5. demonstrate learning through fresh independent checks, with guided success kept distinct from independent evidence.
6. Apply learning in transfer tasks and revisit it later through separate retention checks.
7. Pause and resume without penalty, with the same learning task and in-progress state restored.
8. Receive a suitable next activity selected objective-first, with a recorded reason.
9. See encouraging, accurate progress language—not internal diagnostic labels, ability scores or unsupported certainty.
10. Have relevant learning history available to an authorised parent/guardian, while Reviewer and Admin operations remain appropriately separated and permission-controlled.

## 3. Non-negotiable product and evidence guardrails

These rules apply to every workspace and must be reflected in code review and tests.

- Never ask a student to rate academic ability or choose a mastery level.
- Never create a global intelligence/ability score, peer ranking or student-facing internal SLP dimension/state.
- Treat the SLP as provisional and evolving, not a fixed student type.
- One or two responses cannot establish mastery, inability or a stable misconception.
- Preserve raw observations separately from interpretations and AI hypotheses; retain provenance and uncertainty.
- Missing evidence is not failure. Not assessed is distinct from not understood.
- Hints, retries, response speed, pauses, skips and unanswered tasks cannot independently become negative evidence.
- Guided practice and independent verification are different evidence purposes.
- Transfer and retention are distinct evidence types.
- Correlated retries or near-duplicate variants must not inflate independent evidence.
- No universal fixed percentage or answer-count mastery threshold. Use the objective-specific qualitative criteria in WS02 and validate calibration with educator/pilot evidence.
- Student-facing difficulty labels: Basic, Medium and Expert. Internal calibration stays hidden.
- Do not use time-on-app or engagement as a proxy for learning effectiveness.
- Use original or rights-cleared content. Do not claim MOE endorsement or verified official mapping without evidence.
- Use synthetic learner data until privacy, security and safeguarding approvals are complete.

## 4. Learning model that implementation must preserve

### 4.1 Eleven-level learning hierarchy

The product model must retain the full hierarchy, rather than flattening learning into a grade/topic score:

1. Curriculum framework
2. Education level / stage
3. Grade / year
4. Subject
5. Strand / domain
6. Topic
7. Subtopic
8. Learning objective
9. Knowledge component / concept
10. Skill / procedure
11. Observable competency / application

The learning objective is the primary unit for assessment and learning-state decisions. The hierarchy is configurable and must not be represented as an MOE-defined taxonomy unless official sources support that claim.

### 4.2 Twelve SLP dimensions

The SLP retains all twelve dimensions. A task is tagged only for dimensions it can reasonably evidence; these are not personality traits or a combined score.

1. Conceptual understanding
2. Knowledge retrieval
3. Procedural fluency
4. Problem interpretation
5. Representation skills
6. Strategy selection
7. Logical reasoning
8. Multi-step problem solving
9. Transfer of learning
10. Self-monitoring
11. Response to feedback
12. Knowledge retention

### 4.3 Eight objective-level internal learning states

1. Not assessed
2. Evidence gathering
3. Introduced / learning in progress
4. Developing with support
5. Approaching independent
6. Demonstrated independently
7. Retention check due / uncertain
8. Refresh / relearning needed

These are internal states, not labels to expose as student verdicts. State transitions must be based on sufficient, independent, varied and consistent evidence, appropriate reasoning and transfer where relevant, and no unresolved critical contradiction. No universal numeric mastery formula is approved.

### 4.4 Objective-first adaptation

The engine must select the learning objective needing attention before selecting the task. It must consider curriculum sequence, evidence quality and confidence, recency, coverage, prerequisites, task purpose and curriculum breadth. Each important selection and state decision must have an explainable machine-readable reason.

## 5. Architecture and implementation baseline

### 5.1 Original approved architecture (WS01 v1.0)

WS01 v1.0 records an approved baseline of:
- React + Vite + TypeScript; Tailwind CSS + shadcn/ui.
- Cloudflare Workers + Hono API.
- Supabase PostgreSQL, Supabase Auth and Supabase Storage.
- Cloudflare Pages hosting; GitHub source control.
- Vitest + Playwright testing.
- Provider-independent AI service layer, with local Ollama for development where practical.
- Modular monolith first; avoid premature microservices.

### 5.2 Current live implementation — Cloudflare Workers / D1

The product owner has confirmed that the platform is already live and has explicitly selected **Cloudflare Workers / D1 as the canonical backend** for the live P6 platform and all forward P6 development. This decision supersedes earlier roadmap wording that treated Firebase/Firestore as the active implementation baseline or Cloudflare as a separate pilot candidate.

Therefore:
- Preserve the existing live Cloudflare Workers application and D1 data. Do not migrate live users, content or review records to Firebase/Firestore.
- Keep the D1 database as the system of record for P6 topics, question content, review decisions, topic releases, attempts and progress.
- The current Cloudflare pilot uses Firebase Authentication for identity tokens; this does not make Firestore the content or application database. The Worker verifies Firebase ID tokens and enforces D1 role/enrolment records.
- Implement all P6 reviewer, admin, student and adaptive learning improvements in the Cloudflare Workers/D1 application.
- Reuse relevant concepts from the Firebase/Firestore code only by porting the required behaviour into the Cloudflare/D1 implementation. Do not run two production review or question stores.
- Apply D1 schema changes only through versioned Wrangler migrations, with a backup/recovery plan and exact deployed-commit evidence.
- Preserve the provider-independent AI boundary. GitHub `main` remains the code source of truth.

### 5.3 Current safety and cost boundaries

- Target: no-cost development where practical; no paid service or tier upgrade without separate explicit approval.
- Do not perform destructive live D1 changes, reset the database, reseed production content or modify live approval/release records as part of routine development.
- Use synthetic data for automated tests and end-to-end verification. Do not create fabricated human content approvals in the live database.
- Keep child privacy, account security, role isolation, monitoring, backup/recovery and safeguarding gates active. “Consider all approved” authorises engineering execution and routine technical decisions; it does not waive legal, child-safety, content-integrity or production data safeguards.
- CI passing does not prove that a live deployment is current or that live D1 data is correct.

## 6. Workspace authority and implementation ownership

| Workspace | Authority / owner | Roadmap responsibility |
|---|---|---|
| 00 — Product Vision & Master Requirements | Overall product direction | Owns product outcomes, non-negotiables, scope and master change control. |
| 01 — Product Architecture & Technology Decisions | Architecture and technology | Owns architecture decision records, interfaces, deployment boundaries and technology changes. |
| 02 — Student Learning Profile & Adaptive Intelligence | Learning intelligence | Owns hierarchy-to-SLP behaviour, evidence, objective states, diagnostic/adaptive logic, mastery and retention rules. |
| 03 — Singapore MOE Curriculum & Content | Curriculum and content | Owns source-backed curriculum mapping, pathways, content model, task/evaluator versions, QA and publication lifecycle. |
| 04 — UI/UX & Student Experience | User experience | Owns four workspace journeys, interaction design, responsive behaviour, accessibility and student-safe presentation. |
| 05 — Backend, Database & Login | Identity and data | Owns authentication, learner/guardian relationships, persistence contracts, APIs, authorization, consent and migrations. |
| 06 — AI Tutor & Recommendation Engine | AI behaviour | Owns provider abstraction, hints/explanations, recommendations, AI guardrails, evaluation and usage controls. |
| 07 — Development Training & Windows Setup | Developer workflow | Owns reproducible Windows setup, GitHub workflow, local testing and handover. |
| 08 — Testing, Security & Child Protection | Assurance and safeguarding | Owns test strategy, threat model, privacy/security review, child protection and release gates. |
| 09 — Deployment, Hosting & Mobile Apps | Delivery operations | Owns environments, CI/CD, hosting, monitoring, backup/recovery and future mobile decision. |
| 10 — Cost, Operations & Sustainability | Cost and operations | Owns free-tier validation, budgets, alerts, unit economics, support and sustainability. |

Workspaces 05–10 were registered as pending detailed specifications in the consolidated v1.0 reference. Their implementation responsibilities do not silently approve detailed designs that were not present in those source documents.

## 7. Development roadmap and exit criteria

This is a dependency-led sequence, not a calendar promise. Routine implementation choices are made by the technical/product lead; material product or commercial decisions remain open until explicitly resolved.

| Sequence | Workstream | Priority | Required outcome / exit criteria | Primary WS |
|---|---|---|---|---|
| 0 | Requirements and architecture control | P0 | This roadmap is versioned; WS00–WS10 traceability is maintained; Firebase working direction and unresolved hosting/runtime boundaries are recorded without silently superseding WS01. | 00, 01 |
| 1 | Finish bounded session recovery | P0 | Diagnostic and lesson sessions restore the exact task/question identity and order, current position, unsent input and relevant hints/answers; owner/learner isolation and legacy-session handling are tested. Pause/interruption creates no negative learning evidence. | 02, 04, 05, 08 |
| 2 | Complete student end-to-end journey | P0 | Synthetic learner can move from authorised context through broad sampling, targeted follow-up when useful, provisional SLP, teaching, guided practice, fresh independent check, transfer, retention and next-activity selection. Test the whole journey, not just screen loading. | 02, 03, 04, 05, 08 |
| 3 | Validate SLP and adaptive decisions | P0 | Tests cover all 12 dimensions, all 8 objective states, evidence provenance/groups, uncertainty, contradictions, prerequisite diagnosis, objective-first selection and decision explanations. No unsupported mastery thresholds. | 02, 03, 06, 08 |
| 4 | Establish content readiness | P0 | Reconcile every warning, quarantine and legacy mapping; confirm grade/pathway/objective coverage; validate marking, hints, solutions and student-safe payloads; publish only reviewed and approved versions. | 03, 04, 08 |
| 5 | Secure identity, persistence and role boundaries | P0 | Firebase working baseline has tested auth, learner/guardian relationships, server-enforced authorization, data minimisation, complete save/load contracts and cross-user isolation in a non-production test environment. | 01, 05, 08 |
| 6 | Complete Parent, Reviewer and Admin journeys | P0/P1 | Parent sees only linked learner information; reviewer can review and approve versioned content with audit history; admin actions are permission-checked and auditable. Educator/classroom dashboard remains deferred unless reprioritised. | 04, 05, 08 |
| 7 | Validate AI tutor and recommendation service | P0 | Provider-independent interface is exercised with a suitable test provider; hints are contextual and progressive; independent checks do not reveal answers; outputs are age-appropriate, mathematically checked, bounded, logged and safely fall back. Production provider remains an explicit decision. | 01, 06, 08, 10 |
| 8 | Complete privacy, security, accessibility and child-safety gates | P0 | Threat model, privacy/consent/retention/deletion, role isolation, accessibility and safeguarding scenarios are reviewed; critical findings are remediated; qualified external review is obtained where required. | 05, 08 |
| 9 | Resolve hosting, release and operations | P1 | Architecture decision fixes API runtime and hosting; separate environments, secrets, monitoring, backups, recovery, budget alerts and release approvals are tested. No deployment until separately authorised. | 01, 07, 09, 10 |
| 10 | Controlled synthetic-data pilot readiness | P0 gate | Full acceptance suite passes; content is approved; security/safeguarding and operating controls are signed off; rollback/support are ready; product owner explicitly authorises any pilot and data use. | 00–10 |

**Sequencing clarification:** Sequence 1 has code-level snapshot/restore implementation and a same-browser lesson resume path verified by PR #22. It remains open for Firestore emulator/rules round-trip, ownership isolation, refresh and cross-device verification. Sequence 2 now has two browser-verified synthetic slices: (a) a lesson pause/resume and learning-purpose stage path (PR #22), and (b) diagnostic evidence → provisional SLP → objective-first next activity (PR #24). The full diagnostic-to-updated-SLP journey still requires positive guided/independent/transfer/retention evidence transitions and subsequent SLP recalibration. Continue Sequence 2 while closing cloud verification as a bounded parallel task; do not expand session infrastructure beyond its acceptance criteria unless a new requirement or defect is evidenced.

## 8. Immediate execution slice

**Completed slices:** PR #20 implements exact diagnostic/lesson snapshots and deterministic restore tests; PR #22 verifies same-browser lesson resume and learning-purpose navigation; PR #24 verifies diagnostic evidence is recorded as provisional/non-independent, updates objective progress to `evidence_gathering`, and drives a matching “Continue” recommendation and next activity. The diagnostic task list is now stable while progress updates occur. All browser tests use synthetic data and test fixtures.

**Current execution position — Sequence 3: validate SLP and adaptive decisions.**

Sequence 1 has code-level exact task snapshot/restore and a browser-verified same-browser lesson resume path (PR #20/#22); cloud/emulator and cross-device verification remain open. Sequence 2 now has a browser-verified diagnostic-to-provisional-SLP-to-next-activity path (PR #24) and a positive guided/independent/transfer/retention evidence journey (PR #27/#28). PR #28 also stabilises the diagnostic browser test and adds edge-case coverage for unavailable evaluation, hint-assisted evidence and contradictory evidence.

**Next implementation slice: protect evidence interpretation and objective-first selection.**

1. Keep misconception hypotheses unresolved until a fresh independent task explicitly re-checks the same misconception code; unrelated correct answers must not clear them.
2. Ensure objective priority is determined by learner evidence, prerequisites and curriculum sequence before question-bank availability is considered. A content gap must not divert the learner to a lower-priority objective.
3. Add deterministic regression tests for targeted misconception resolution and objective-first selection when the highest-priority objective has no published task.
4. Continue validating evidence groups, independent consistency, transfer/retention separation, confidence and recency without introducing universal numeric mastery thresholds.
5. Update this roadmap and the gap register with exact code/test evidence; open a PR and merge only after all checks pass on the exact PR head.

Do not widen this slice into hosting, live Firebase deployment, production AI-provider selection or real learner data.

## 9. Definition of done for every pull request

Every PR must state:
- The originating requirement/workspace and roadmap sequence.
- The user-visible or product capability improved.
- The exact code paths and data contracts changed.
- Tests added/updated and results on the exact PR head.
- Security/privacy/child-safety implications and whether synthetic data only was used.
- Any change to architecture, assumptions, interfaces or unresolved decisions.
- What is explicitly not verified (e.g. live Firebase, deployed rules, production hosting).

A PR is not complete merely because code compiles, a page renders, a mock passes, or a helper exists. The acceptance outcome must be verified at the appropriate level.

## 10. Change control and roadmap maintenance

- Workspace 00 owns product direction; specialist workspaces own their domains.
- Any cross-workspace change must identify the exact source requirement, impact, owning workspace, recommendation, approval status and affected documents.
- A later implementation does not automatically rewrite an earlier approved architecture decision. Record the chronology and issue a versioned decision/addendum.
- Preserve prior documents and decisions; never silently overwrite or relabel a proposal as approved.
- Update this roadmap and `docs/VISION_BUILD_GAP_REGISTER.md` when a milestone, decision, test result or verified environment capability changes.
- Keep unresolved decisions visible: hosting/API runtime; Firebase-versus-original-WS01 service mapping; final pilot grade/objective scope; commercial model; diagnostic pacing calibration; production AI provider; data retention; native mobile timing; and any formal legal/security/safeguarding approvals.

## 11. Current baseline and known limitations (28 December 2026)

**Repository evidence:** PRs #12 and #13 established CI verification and desktop/mobile workspace smoke tests. PR #16 improved evidence persistence, consistency gating and student-facing wording. PR #17 added cloud paused-session retrieval. PR #18 recorded progress and limitations in the gap register.

**Code-level session snapshot/resume:** implemented and CI-verified in PR #20. PR #22 verifies same-browser lesson pause/resume, draft restoration and the learning-purpose stage path in a synthetic P1 example; PR #24 verifies diagnostic-to-provisional-SLP-to-next-activity wiring with a deterministic evaluator fixture and asserts diagnostic evidence remains non-independent. **Still not established:** positive guided/independent/transfer/retention evidence transitions end-to-end, longitudinal consistency/contradiction scenarios, SLP recalibration after those events, recommendation rationale across learner histories, Firestore emulator/live save-load and rules round-trip, refresh/cross-device recovery, verified 12-dimension SLP behaviour end-to-end, full question-bank readiness, live Firebase write/read and deployed rules, production auth and cross-account isolation, production AI quality, final hosting/API runtime, production deployment, backups, monitoring and cost controls, and independent privacy/security/safeguarding approval.

**Question-bank dry-run snapshot (not live database counts):** 444 extracted questions; 43 marked published/student-safe; 401 unpublished drafts; 35 quarantined; 64 warning-bearing. These figures must be refreshed before any migration/publication decision. No production migration is authorised by this roadmap.

---

**Sequence 3 note (28 December 2026):** PR #27/#28 complete the positive synthetic evidence path and stabilise the diagnostic browser journey. The active code slice now protects unresolved misconception hypotheses and prevents question-bank coverage from overriding learner-first objective priority. These are code-level checks only; no live learner data or production services are involved.\n\n**Roadmap maintenance owner:** Product/technical lead  
**Next review trigger:** Verify positive guided/independent/transfer/retention evidence and subsequent SLP recalibration in a synthetic longitudinal journey; keep Firestore emulator/rules verification as a bounded parallel task.


**Sequence 3 implementation note (28 December 2026):** PR #30 protects misconception hypotheses and objective-first selection. The next slice, `feat/wire-targeted-misconception-rechecks`, uses server-side comparison between the learner's existing hypothesis candidates and confidential question metadata. The API returns only opaque indexes, not confidential misconception codes; the lesson flow maps those indexes to the learner's existing hypotheses. Static fallback tasks cannot resolve hypotheses because they lack a verified confidential mapping. Exact-head CI is pending; this remains synthetic/code-level verification only.

**Next product validation:** exercise the complete sequence—observe a provisional misconception, select a matching independent task, verify that a correct unassisted response clears only its mapped code, and confirm that guided/hinted/incorrect/skipped/diagnostic responses do not. Then test the resulting recommendation and SLP confidence over multiple distinct evidence groups. Keep cloud persistence and Firestore emulator/rules validation as bounded parallel gaps; do not widen into deployment or real learner data.


**Sequence 3 update (28 December 2026):** PR #33 is merged and exact-head CI passed. Task-provenanced misconception re-check metadata now flows through the question-bank evaluator, client adapter and lesson attempt into the SLP update using bounded opaque match indexes. The next validation slice adds an injected-store test against the actual server repository evaluator and a longitudinal synthetic SLP progression covering misconception observation, supported practice, independent re-check, transfer and retention. After this, prioritise a browser-level proof of API-to-SLP propagation and recommendation recalibration. The public evaluation endpoint's candidate-code inputs and need for server-authoritative learner state remain a security design gap; do not treat opaque indexes as a complete privacy boundary.


## 12. Core product improvement roadmap — 28 December 2026

The prioritised execution plan is now maintained in `docs/PRODUCT_IMPROVEMENT_ROADMAP.md`. It organises product work into five phases: (A) prove the adaptive learning loop; (B) strengthen the learning model and question-bank quality; (C) complete the four workspace journeys; (D) verify durable services, security and privacy; and (E) AI quality and controlled pilot readiness.

**Current execution status:** PR #34 has now merged after exact-head CI run `52228427762` passed all steps, including typecheck, application verification, frontend/server build, Chromium installation and desktop/mobile browser smoke tests. PR #34 adds an injected-store test of the actual server question-bank evaluator and a longitudinal synthetic SLP progression. This is stronger server/engine contract evidence, but does not yet prove the complete browser API-to-SLP-to-recommendation path.

**Next P0 slice:** browser-level proof that the evaluation response reaches the lesson attempt, only the matching misconception is cleared by an eligible unassisted response, and the updated SLP changes the next recommendation for an evidence-led reason. Add longitudinal recency, confidence and contradiction tests after this path is proven.

**Parallel work:** question-bank coverage and quarantine audits, parent/reviewer journeys, and architecture/security documentation can proceed without waiting for laptop access. Firestore emulator/rules and cross-device recovery remain bounded workstreams, not a reason to pause synthetic product development.

**Non-negotiable boundary:** synthetic data and deterministic test fixtures only. No production deployment, rules deployment, live migrations, paid services or real learner data.


**Sequence 3 verification update (28 December 2026):** PR #35 merged as `c0b7f63f9d2ba7f110584f6604935c187ef625d2`. Exact-head Cloud CI run `52230182316` passed typecheck, the application verification suite, frontend/server build, Chromium installation and desktop/mobile browser tests. The new browser test proves candidate misconception hypotheses reach the lesson evaluation boundary, guided success leaves the hypothesis unresolved, and a matching correct independent response clears the hypothesis in the SLP. A deterministic engine test verifies the next recommendation moves from misconception remediation to a transfer check. This is synthetic browser/engine evidence, not a production security or learning-effectiveness claim.

**Sequence 6 implementation in progress:** a separate synthetic Parent workspace browser journey is being added to verify the guardian learning summary, evidence map, observed topic progress and synthetic consent revoke/restore controls. Parent identity linkage and consent persistence remain unverified in a live service.


**Workspace verification update (28 December 2026):** PR #37 Parent journey and PR #41 Reviewer/Admin journeys are merged after exact-head CI passed typecheck, verification suite, frontend/server build and desktop/mobile browser tests. PR #43 adds direct question-publication safety and lifecycle contract tests, including fail-closed handling of missing quarantine metadata; exact-head CI pending. This synthetic verification does not establish production guardian identity, consent persistence, server-enforced roles, immutable audit records or live safety efficacy.


---

## 11. Live repository checkpoint — 28 December 2026 (GitHub main)

This checkpoint supersedes stale PR sequencing/status statements in earlier sections where they conflict. It is based on the repository's current `main` and pull-request records at the time of this update.

- Repository: `somanig/adaptive-learning-platform`; default branch: `main`.
- Main head observed: `c48e8a3353bd86a4dc65230479da3bd37141b79a`.
- PRs #67, #61 and the earlier completed work in the PR history are merged. PR #67 records question-bank coverage and adaptive-recommendation proof for friend testing; PR #61 adds emulator-backed Firestore security regression tests.
- PR #69 is open: staging/production Firebase configuration hardening. It adds explicit environment resolution, rejects silent use of the development Firebase project, checks client/server project and database alignment, and makes production server startup fail closed when required configuration/Admin credentials are missing. It has not been merged at this checkpoint.
- PR #66 is open: verified sign-in required for answer evaluation. It sends Firebase ID tokens and returns an explicit unavailable/auth-required state when authentication is absent or rejected. It has not been merged at this checkpoint.
- PR #40 is open: question publication safety contract tests. It tests active/published/non-quarantined eligibility, missing quarantine metadata, legacy quarantine IDs and lifecycle mapping. It has not been merged at this checkpoint.
- The observed combined commit-status responses for the three open PR heads contained no status entries. Therefore this checkpoint does not claim their exact-head CI has passed. Recheck current workflow/check runs before merge decisions.

### Immediate execution order

1. Refresh exact-head workflow/check results for PRs #69, #66 and #40; do not merge on stale or absent status data.
2. Review PR #69 for environment fail-closed behaviour and ensure no production credentials or secrets enter the repository/client bundle.
3. Review PR #66 for server-side token verification and CI-only test bypass boundaries; confirm bypass cannot be enabled in staging/production.
4. Merge only after each PR's exact-head required checks and code review pass; then update this document with merge commit SHAs.
5. Continue with server-authoritative learner-state mutation, role/guardian ownership enforcement, Firestore emulator coverage, and objective/purpose-level question-bank coverage.
6. Keep private beta blocked until isolated staging, identity/role controls, content review, safeguarding, recovery and release approval gates are evidenced.

**Status discipline:** open PR is not merged; a merged PR is not automatically deployed; CI is not production security certification; synthetic browser success is not real learner effectiveness. No production deployment, production rules deployment, real child data or paid-service commitment is authorised by this checkpoint.


---

## 12. Family MVP path — 28 December 2026

The immediate release objective is a **single-learner family MVP**, ideally hosted on an isolated managed environment from day one. A local laptop instance is retained for owner-only synthetic testing and troubleshooting; it is not the preferred child-facing environment.

Current checkpoint:
- Main's latest documentation-only commit has a successful Cloud CI run; this is not evidence of a fresh hosted application release.
- PR #66 Cloud CI passed, but its separate Phase 5 Reviewer/Admin validation failed; PR remains open.
- PR #69 Cloud CI failed; PR #40 Cloud CI failed. Both remain open and require diagnosis.
- PRs #25 and #31 have successful Cloud CI runs but remain open; PR #32 remains open. Their adaptive evidence changes need integration and reconciliation.
- `firebase.json` currently defines Firestore only, not Firebase Hosting. No hosted staging URL or successful deployment is evidenced.
- `.env.example` still references the existing development Firebase project/database. A separate family/staging Firebase project and runtime are not verified.

### MVP go/no-go gates

1. Separate family/staging Firebase project and database; matching client/server configuration.
2. Verified authentication and learner ownership for all learner-specific operations.
3. Minimal learner profile and no sensitive child details in logs/feedback.
4. Reviewed grade/topic content and representative marking checks; quarantine enforced.
5. End-to-end diagnostic → teach → guided practice → independent check → feedback → progress → resume journey verified against the actual deployment.
6. HTTPS, server-side secrets, owner-only admin, rollback and basic data recovery.
7. Parent-visible progress and a working account disable/delete path.

### Execution order

1. Diagnose CI failures for PRs #69, #40 and the separate Phase 5 failure on PR #66.
2. Reconcile adaptive-learning PRs #25, #31 and #32 with main and merge after exact-head checks pass.
3. Implement isolated managed hosting and backend runtime; provision a separate Firebase family/staging project.
4. Deploy and verify all critical journeys on the real hosted URL.
5. Enable one family learner account only after release-owner verification.

**Release position:** not yet approved for daughter-facing hosted use. Do not equate a green documentation-only CI run with application release readiness.


## 13. CI remediation checkpoint — 28 December 2026

Retrieved job logs now identify three concrete blockers: PR #69 has one browser diagnostic journey timeout after 10/11 browser tests passed; PR #66 has stale unauthenticated-evaluation assertions after verified sign-in was introduced; PR #40 has a test fixture using a quarantine enum value that does not exist. Test-only corrections have been committed to PR #69 (536f685418c5f4da27457dbfea202696e7b47e33) and PR #40 (f56a4b47c5e86977b1050389a9c125f66ace2c2e). PR #66 remains open and unapproved pending safe test correction. Exact-head CI must pass before merging. This checkpoint does not change family MVP no-go status.


---

## 12. Engineering checkpoint — 28 December 2026, 15:05 SGT

This checkpoint supersedes earlier status statements above where they conflict; historical notes are retained for traceability.

### PR status refreshed from GitHub

| PR | Current head | Observed status | Decision |
|---|---|---|---|
| #25 prerequisite-aware recommendations | `4a5dbab754738aae1d16c9a4f6dc73121785585e` | Cloud CI run 52223082578 passed; PR reports mergeable=false | Do not merge until base conflict is reconciled. |
| #32 roadmap/gap-register documentation | `32fbbf5b67c52b7792dcb1b01d3c3fdda84df7db` | Cloud CI run 52226963540 passed; PR reports mergeable=false | Do not merge stale documentation branch; reconcile against current main. |
| #40 publication safety contract | `14821a079c97efe0d2b2fe83b1d9c3261fdf6c33` | No PR or push workflow run returned for this exact head; no combined status entries | CI is absent, not passed. Investigate workflow trigger/branch state before merge. |
| #66 authenticated answer evaluation | `242756048ff5f6a162e5320fb1ddfa3ef2da82ea` | No PR or push workflow run returned for this exact head; no combined status entries | Test correction is committed, but exact-head CI is absent. Authentication implementation remains intact. |

PR #31 and PR #69 were merged in the earlier checkpoint. The release-readiness document records their merged status separately; this does not imply hosted release readiness.

### Technical interpretation

- PR #25 adds prerequisite bridging for unresolved direct prerequisite states, including evidence gathering, supported development and approaching independent. Its synthetic regression test and prior exact-head Cloud CI passed. Merge conflict remains the blocker.
- PR #40 makes student-delivery eligibility fail closed unless the record explicitly has `quarantineStatus: none`, and adds tests for missing metadata, quarantine IDs/aliases, human-review flags and lifecycle mapping. Its latest head has no observed Actions run; the test and policy change are not accepted as CI-verified.
- PR #66 adds verified-auth middleware to deterministic answer evaluation, sends the Firebase ID token as a Bearer token, and returns `auth_required` when no token is available or the server rejects it. The latest commit updates stale tests and keeps the anonymous browser fixture exception behind an explicit CI-only Vite flag. This flag must remain unset for staging/production. No exact-head workflow run has yet been observed for the latest test correction.

### Next execution order

1. Diagnose why PR #40 and #66 exact heads have no Actions run; inspect workflow triggers and branch event history. Do not fabricate a green result or merge without required checks.
2. Reconcile PR #25 against current main without force-pushing or overwriting unrelated branch work; rerun exact-head CI.
3. Reconcile PR #32 documentation changes with this current main checkpoint or close it as superseded after preserving useful material.
4. Once CI is triggered and passes, merge PR #40 and #66 using expected-head SHA checks.
5. Continue the end-to-end recommendation recalibration and session-recovery work; then update the release gate evidence.

**Release boundary unchanged:** no hosted staging URL, isolated family Firebase project, hosting/runtime decision, secrets, backup/restore proof or release-owner approval is established by this checkpoint. Do not invite children or enter real learner data.


**Follow-up (28 December 2026, 15:10 SGT):** PR #25's two changed files were reconciled by rebuilding them from current `main` content and reapplying the prerequisite-state guard plus its synthetic regression test. New PR head: `43df677d8ebf17ca7f8fdb40f4f004ce368df381`. The PR still reports mergeable=false and no exact-head workflow run is yet visible. This is not a completed rebase or a passing validation; do not merge. The workflow file is configured for `pull_request` targeting main, `push` to main, and manual dispatch, so investigate why branch updates via the connected GitHub write path have not produced an Actions run. No manual dispatch action is currently exposed in the connected toolset.


## 11. Question-bank scale requirement — 28 December 2026

The product owner has set a minimum of 20 distinct student-safe questions per official syllabus topic at each of the three difficulty bands (foundational/Basic, standard/Medium, stretch/Expert). The current `MOE_SYLLABUS_TOPICS` catalogue contains 92 topics, including separately represented P5/P6 Standard and Foundation topics. The minimum target is therefore 5,520 questions (92 × 3 × 20), not approximately 10,000.

The verified catalogue baseline is 43 published, active, non-quarantined records across 11 official topic IDs: 12 foundational, 22 standard and 9 stretch. No topic currently meets 20 questions in every band. The other 81 official topic IDs have no eligible mapped question in the catalogue. See `docs/QUESTION_BANK_COVERAGE_AND_EXPANSION_PLAN.md` for the per-topic baseline, authoring rules and acceptance criteria.

A topic-by-topic gap report is available at `scripts/report-question-bank-topic-coverage.ts`. Content is not complete merely because records exist: every item must be unique, correctly mapped, answer/evaluator validated, hint-leak checked, and reviewed before publication. Keep guided, independent, transfer and retention evidence purposes separate. AI-generated items remain drafts until reviewed.

**Status:** requirement and baseline recorded; coverage-report script added. The 5,520-question target is not yet met, and no claim of full curriculum question coverage is approved.


## Question-bank target correction — 28 December 2026

The product owner clarified that the minimum is **20 questions for each required purpose**, not 20 split across purposes. The four pools are guided practice, independent competency check, transfer/application and retention check. Each pool must contain 20 distinct eligible questions for every microtopic at each of the 10 internal difficulty levels (1–10). This is **80 per microtopic per internal level**, or **800 per microtopic**. Students continue to see only Basic/Medium/Expert; internal levels remain hidden and evidence-calibrated.

The prior researched working taxonomy was 132 granular Mathematics entries (128 MOE-aligned, 3 textbook-supported extensions, 1 enrichment candidate). On that planning taxonomy the full target is **105,600 questions** (102,400 MOE-aligned; 2,400 extensions; 800 enrichment). This is not a claim that the 132-entry taxonomy is currently present as a canonical repository dataset. Main currently has 92 official MOE topic records and 43 eligible static questions across 11 official topic IDs. All 43 lack the explicit 1–10 difficultyLevel field and therefore cannot be credited to a calibrated level/purpose cell. No topic is certified complete under the clarified rule.

The detailed plan is `docs/QUESTION_BANK_COVERAGE_AND_EXPANSION_PLAN.md`; the topic/outcome × 10-level × 4-purpose coverage report is `scripts/report-question-bank-topic-coverage.ts`. The taxonomy reconstruction, research source registry, microtopic IDs, and actual question authoring remain open content work. Do not count one item in multiple purpose pools, promote near-duplicates, or publish unreviewed generated content.


## Question-bank taxonomy implementation follow-up — 28 December 2026

Correction to the prior note: the 132-entry researched taxonomy was already committed in `src/data/mathTopicCatalog.ts` (128 MOE-aligned, 3 textbook-supported extensions, 1 enrichment candidate). A missing P5 Standard remaining-fraction/unit-method microtopic has now been added as a fourth textbook-supported extension, taking the working taxonomy to 133 entries. The clarified requirement is 20 questions in each of four purpose pools at each of ten internal levels (800 per microtopic; 106,400 total across 133 entries). Question records now carry `microTopicId`, and retrieval/delivery preserve it. The current 43 questions are mapped across 12 microtopics and remain a very small seed. Legacy difficulty levels are mechanically derived from the nine-axis vector and need editorial re-calibration. The 133-entry coverage report is `scripts/report-question-bank-topic-coverage.ts`.


**Question-bank content progress — 28 December 2026:** The first 80-item draft batch is committed for P1 Number Bonds, internal Level 1, with exactly 20 questions in each required purpose. It remains unpublished and does not count toward student-eligible coverage. Draft validation tooling and a CI step have been added. The full 133-microtopic target remains 106,400 questions.


**P1 Number Bonds content milestone — 28 December 2026:** 480 draft questions are authored across internal Levels 1–6, with 20 questions per each of four purposes at each level. Cross-batch duplicate/hint/evaluator checks passed in the authoring review. The content is unpublished; curriculum, mathematical and editorial review remains outstanding. Levels 7–10 remain to complete this microtopic's 800-question target.


## 17. Question-bank execution checkpoint — 28 December 2026, 16:25 SGT


The P1 Mathematics authoring stream now has 5,600 unpublished draft questions across seven microtopics, 10 internal difficulty levels and four separate purpose pools. Each of the 70 level files contains 80 items: 20 guided practice, 20 independent check, 20 transfer and 20 retention. The exact inventory and file paths are in `docs/QUESTION_BANK_COVERAGE_AND_EXPANSION_PLAN.md`.

This is an authoring count only. It does not change the 43-question published/eligible static catalogue baseline. The 5,600 draft items remain unpublished and are not available for student delivery. File presence, JSON parsing, per-file count and purpose counts were verified through repository file retrieval. The full Bun validator has not yet been run in a repository runtime; mathematical correctness, cross-file semantic uniqueness, curriculum fit, difficulty calibration, hint safety and human review remain outstanding.

**Priority next:** run the repository validator in CI or a Bun-capable workspace; repair every finding without weakening the rules; add a semantic/near-duplicate review pass; independently verify answers, distractors, worked solutions and hints; then enrich the first seven microtopics where repeated templates or shallow level progression are found. Continue with the next P1 microtopic only after the first seven have had a quality review pass. Do not publish or count drafts as approved.


## 18. P1 addition-concept batch — 28 December 2026, 16:40 SGT


Added 800 draft questions for `sg-math-p1-add-concept` across Levels 1–10 (20 each in guided practice, independent check, transfer and retention). The batch is grounded in MOE P1 Whole Numbers outcomes 2.1–2.2 and uses publisher contents only to discover finer instructional distinctions. The authoring scope separates joining, adding-on, story-to-equation mapping and forward number-line movement; it does not absorb the separately mapped number-bond, mental-addition or algorithm objectives.

A focused post-revision pass found 80 unique normalized prompts per level, correct equation arithmetic, numeric answer/evaluator agreement, unique answer-choice labels and complete hint ladders. The repository Bun validator and independent human review are still outstanding. The total first-pass P1 corpus is now 6,400 unpublished draft questions across eight microtopics. The published/eligible catalogue remains unchanged at 43.


## 19. P1 subtraction-concept batch — 28 December 2026, 17:05 SGT


Added 800 unpublished draft questions for `sg-math-p1-sub-concept` across Levels 1–10, with 20 each for guided practice, independent check, transfer and retention at every level. Research followed MOE P1 Whole Numbers outcomes 2.1–2.3 and used Primary Mathematics 1A contents and an NIE teaching reference only as secondary instructional-granularity aids. Subtopic coverage includes take-away, missing-part, comparison and backward number-line situations.

A focused deterministic pass found 80 unique normalized prompts per level, correct numeric arithmetic, correct comparison keys, unique option labels and evaluator agreement. The repository Bun validator and independent human review remain outstanding. Total first-pass P1 corpus is now 7,200 unpublished drafts across nine microtopics; the published/eligible catalogue remains 43.


## 20. P1 mental calculation content — 28 December 2026, 17:30 SGT


Completed 800 unpublished draft questions for each of `sg-math-p1-add-within20` and `sg-math-p1-sub-within20`. The first covers count-on, known facts, make-ten, doubles/near-doubles and adding three one-digit numbers; the second covers count-back, count-up, bridge-through-ten, inverse addition facts and missing-number equations. Both are aligned to MOE P1 Whole Numbers outcomes 2.3, 2.4 and 2.7 as applicable. Secondary publisher and IXL sources were used for instructional granularity only.

Focused deterministic checks verified 80 questions per level, 20 per purpose, unique normalized prompts, numeric arithmetic/evaluator agreement and correct difficulty-band mapping. The repository Bun validator and human review remain outstanding. The first-pass P1 corpus now totals 8,800 unpublished drafts across 11 microtopics; the eligible catalogue remains 43.


## 21. P1 two-digit operation batch and taxonomy refinement — 28 December 2026, 18:00 SGT


Added 800 unpublished draft questions for `sg-math-p1-addsub-100` across ten levels and four purposes. The pool covers two-digit addition/subtraction within 100, renaming/non-renaming, tens-and-ones models, written algorithms and one-step contexts. Focused deterministic checks passed for per-level/purpose counts, unique normalized prompts, numeric arithmetic/evaluator agreement and difficulty-band mapping.

The taxonomy now also separates `sg-math-p1-mental-2digit` for MOE outcome 2.7 (two-digit number with ones without renaming, and two-digit number with tens) from the 2.5–2.6 within-100 algorithms topic. The taxonomy is now 134 entries (129 MOE-aligned, 4 textbook-supported extensions, 1 enrichment candidate), implying a current planning estimate of 107,200 draft slots at 800 per microtopic. This estimate is dynamic. The new mental-two-digit topic has not yet been authored.

Cumulative first-pass P1 corpus: 9,600 unpublished drafts across 12 microtopics. Published/eligible count remains 43. Repository Bun validation and human content approval remain outstanding.


## 22. P1 mental two-digit and multiplication batches — 28 December 2026, 18:20 SGT


Added 800 draft questions for `sg-math-p1-mental-2digit` and 800 for `sg-math-p1-mult-groups`. The former covers the P1 mental two-digit number plus/minus ones without renaming and plus/minus tens outcome (2.7); the latter covers equal groups, repeated addition, multiplication notation, arrays and products within 40 (3.1–3.3).

Focused deterministic checks passed for 80 unique normalized prompts per level, 20 questions per purpose, arithmetic/evaluator agreement, no-renaming conditions for the mental two-digit bank, multiplication products within 40 and choice-key consistency. Repository Bun validation and human review remain outstanding.

First-pass P1 corpus: 11,200 unpublished drafts across 14 microtopics and 140 level files. Current taxonomy: 134 entries (129 MOE-aligned, 4 extensions, 1 enrichment), dynamic 107,200-slot planning estimate. Published/eligible catalogue remains 43.


## 23. P1 division concepts batch — 28 December 2026, 18:45 SGT


Added 800 unpublished draft questions for `sg-math-p1-div-share`, covering equal sharing, equal grouping, pictorial situations and multiplication checks within 20. Research follows MOE P1 outcomes 3.1 and 3.4; publisher contents, IXL and an older NIE reference were used only as secondary subtopic aids.

Focused deterministic checks passed for 80 unique normalized prompts per level, 20 questions per purpose, correct share-size/group-count answers, multiplication-check keys, option uniqueness and evaluator agreement. Repository Bun validation and human review remain open. The first-pass P1 corpus is now 12,000 unpublished drafts across 15 microtopics/150 level files; the eligible catalogue remains 43.


## 24. P6-first authoring priority and first Standard fraction batch — 28 December 2026, 19:05 SGT


The active content production priority is now P6 Standard and Foundation first. The 2021 MOE syllabus updated October 2025 applies to P6 from 2026. The platform taxonomy contains 14 P6 Standard and 9 P6 Foundation microtopics (23 total); at 800 drafts per microtopic, official P6 scope target is 18,400. The detailed sequence and scope map is in `docs/P6_QUESTION_BANK_RESEARCH_AND_COVERAGE_MAP.md`.

Completed `p6s-fraction-division`: 800 unpublished drafts across ten internal levels, 20 per purpose per level (guided, independent, transfer, retention). Focused checks passed for counts, prompt uniqueness, deterministic fraction answer/evaluator agreement, multiple-choice reciprocal keys and operand-scope constraints. Repository Bun validation, schema integration, semantic duplicate review and independent educator review remain open.

All-grade draft count at checkpoint: 13,200 (P1 12,400 including a 400-question partial P1 Money bank; P6 800). Published/eligible catalogue remains 43. No draft is approved for student delivery.


## 25. P6 Standard progress: ratios, percentages and algebra — 28 December 2026, 20:10 SGT


Added 4,800 unpublished P6 Standard drafts across six microtopics: ratio basics, ratio sharing, ratio relationships, reverse percentage, percentage change and algebra unknowns. Each bank has ten levels and 20 questions in each of four purposes per level (800 total). Combined with the earlier P6 Standard fraction-division bank, 7/23 P6 microtopics are complete (5,600 drafts); 16 remain. Full research and coverage map: `docs/P6_QUESTION_BANK_RESEARCH_AND_COVERAGE_MAP.md`.

Focused deterministic validation passed for all 60 level files: per-level/purpose counts, unique normalized prompts, answer/evaluator agreement and topic-specific checks (ratio order/scale/share/fraction conversion; reverse-percent and percent-change calculations/reference base; algebra answer-choice keys). Full Bun/schema integration, cross-topic semantic duplicate analysis and educator reviews remain open.

Cross-grade drafts: 18,000 total (P1 12,400; P6 5,600). Published/eligible baseline remains 43.


## 26. Automated question publication — product-owner decision, 28 December 2026

Routine manual review of every generated question is not feasible and is no longer a release prerequisite. Build an automated publication pipeline that converts authoring batches into canonical platform records, validates them with the existing question-bank validator and deterministic evaluator, checks answer/hint leakage, curriculum scope, safety, IDs, duplicates, purpose and difficulty coverage, and separates public DTOs from confidential answer/evaluator data. Passing records are automatically published; failing or ambiguous records are quarantined with reason codes and excluded from student delivery. Bounded automated repair/retry is allowed only followed by full revalidation.

Important implementation finding: content/drafts/question-bank/**/level-*.json uses question-authoring-draft-v1, not the runtime PracticeItem / LearningObjective schema. Status flips alone do not integrate the questions. Build and test a deterministic converter/ingestion path before changing publication status. Never weaken isQuestionEligibleForStudentDelivery, expose answer keys, or write to live Firestore without explicit operational approval.

Current 5,600 P6 authoring records remain source batches; published eligible count remains 43 until canonical conversion and execution prove otherwise. The pipeline must be tested locally/CI with synthetic fixtures, then migration dry-run reconciled; no production database write is authorised.

## 27. P5–P6 bank completion baseline — 28 December 2026

The current granular taxonomy has 33 official P5 microtopics (16 Standard, 17 Foundation) and 23 official P6 microtopics (14 Standard, 9 Foundation). At 800 questions per microtopic, the official P5 target is 26,400 and P6 is 18,400; combined target 44,800. P5 and P6 textbook-supported extensions are tracked separately and are not included in the official target.

P6 source bank: 6,400 authoring records across eight completed P6 Standard microtopics; 15 microtopics (12,000 questions) remain. The algebra-simplification level-10 file was added and passed file-level structural checks. P5 has curriculum lesson seeds but no comprehensive 800-per-microtopic bank found in the expected P5 authoring directories; P5 generation remains outstanding. Published/eligible catalogue remains 43 until canonical conversion, automated publication gates and end-to-end delivery checks pass.

Execution order: complete P6 Standard and Foundation, then P5 Standard and Foundation. Keep the four required purposes separate, maintain 20 per purpose per internal level, and keep the 5,000-new-question reporting cadence. Manual review is exception-based only; deterministic passing items are to be published automatically after canonical integration.

## 29 December 2026 — Guided Practice blocker and P6 integration

Root cause: the LessonPlayer empty state is driven by the published/eligible question repository, not by the presence of authoring JSON. The client static fallback previously exposed only 43 published questions; the 6,400 P6 Standard source records were not connected to the student repository or server evaluator. The UI therefore showed “Practice questions for this topic are being prepared” despite the existing source bank.

PR #70 now contains a canonical P6 generation and integration path: eight P6 Standard topic objectives are generated from the curriculum taxonomy; each question is passed through the canonical bundle builder, deterministic evaluator smoke check and publication/quarantine policy; public student records and private answer/evaluator records are emitted separately; the student curriculum, client fallback and server fallback are wired to those outputs. Generation is run before development, lint, tests and build. Internal difficulty levels are not included in generated public records. Only eligible validated records are emitted.

Quality repairs: six P6 banks had duplicate prompt bodies across purpose pools and/or levels and have been corrected; focused checks now show 800 unique normalized prompts for each. The two algebra banks were also checked and have no cross-level prompt duplicates. Two percentage-change hint mismatches were corrected. These changes are committed to PR #70 but are not yet merged or verified in the running app. Exact-head CI and a real student Guided Practice journey remain the next acceptance gates. No Firestore production write or deployment is authorised by this work.

### 29 December 2026 — delivery wiring and generated-bank execution evidence

The generated student catalogue is now connected to the default `QuestionRepository` through `questionBankClientAdapter`. Public question content is retrieved from the validated static catalogue; answer submission posts only the question ID, learner input and bounded misconception recheck codes to the same-origin `/api/question-bank/evaluate` endpoint. The server evaluates against its server-only confidential map. The server lookup now falls back to a validated static record when Firestore has no matching ID, while a matching unpublished Firestore record still suppresses the static copy.

The generator was executed in Cloud CI and reported **6,400 source questions, 6,400 published, zero blocked**, with exactly 1,600 questions in each of guided, independent, transfer and retention pools. Eight generated objectives are added to the student curriculum. Topic-specific worked examples are separate from the live question pool, so the answer to the first Guided Practice item is not shown immediately before that same item. Visual models are selected by topic strand. The P6 fraction-division batch target was corrected to canonical taxonomy ID `sg-math-p6-fraction-divide`.

Typecheck and the 58 application verification checks passed in the last completed Cloud CI attempt. The full workflow then failed in the separate P1 draft validator on a duplicate in P1 Addition Concept; this was corrected in the branch. A subsequent exact-head Cloud CI run is in progress. Do not describe the overall PR as CI-green or merged until the full workflow, browser smoke tests and Firestore emulator checks complete successfully.

### Release-scope clarification

The CI draft validator now runs with `--scope=p5-p6`, so the release gate covers P5/P6 banks rather than unrelated P1 authoring material. The explicit `question-bank:validate-all-drafts` command remains available for the wider repository audit. Existing P1 draft banks are not part of this P6 publication and have not passed the all-drafts audit; they remain unpublished. The current P6 Standard release contains eight topic banks (6,400 questions). P5 question-bank authoring is not yet represented in this branch and remains a separate next phase; P6 totals must not be presented as P5/P6 combined coverage.

## 28. Integrated project review and current release posture — 29 December 2026

This checkpoint reconciles repository evidence, open pull requests, the P6 Standard authoring work and the latest cloud verification. It distinguishes verified code from work that remains unmerged or unprovisioned.

### Current verified baseline

- **Main branch remains unchanged by the open work:** the P6 content and associated hardening are on PR #70, not yet merged.
- **Cloud CI evidence:** run [#52409631558](https://github.com/somanig/adaptive-learning-platform/actions/runs/52409631558), on commit `ec233b1348c84d1a0d5f9a1e4d0c9f0a` (PR #70's earlier head), passed typecheck, application verification, P5/P6 draft validation (80 files / 6,400 questions), frontend/server build, Chromium installation, desktop/mobile Playwright smoke tests and Firestore Emulator rules tests (8/8). This is a verified earlier head, not the current PR head.
- **Current PR #70 head:** `25619563365a9557a3dceda84808798f6b8fe3b6`. New exact-head workflows are queued/running after the subsequent auth, workspace-isolation and generated-objective parity fixes. Do not call the current head green until those runs finish.
- The latest successful generator report at the earlier verified head produced 8 P6 Standard topic objectives and 6,400 eligible public questions, with 0 blocked; 1,600 questions per purpose across guided practice, independent check, transfer and retention.

### Completed or implemented on PR #70 (not yet merged)

1. **P6 Standard question-bank slice:** eight of fourteen P6 Standard microtopics have 800 questions each (10 levels × 20 questions × 4 purposes), totalling 6,400 source questions across 80 level files. The six remaining P6 Standard microtopics and all nine P6 Foundation microtopics remain open. This PR does not complete P5.
2. **Learner-visible prompt uniqueness:** authoring validation now removes the purpose label before comparing stems, because the generator removes that label before student delivery. The eight P6 Standard banks have been scanned for distinct learner-facing stems; the P6 reverse-percentage bank was also repaired with fresh purpose variants and cross-level duplicate fixes.
3. **Question generation and publication gate:** deterministic schema/evaluator/curriculum/hint/duplicate checks generate 6,400 student-safe public records and separate confidential evaluator records. The generated content is AI-authored and syllabus-mapped, not MOE-authored or MOE-endorsed.
4. **Client/server curriculum parity:** the 94 baseline source objectives remain distinct from eight additional generated P6 Standard microtopic objectives. The generator now writes those eight objective metadata records for both client and server catalogs, bringing both runtime catalogs to 102 and preventing server-side SLP lookup from missing the new objective IDs.
5. **Account-switch isolation:** every auth transition resets role/workspace state, filters cloud learner profiles and sessions to the current UID, and guards asynchronous loads against stale account responses. Cloud learner display aliases use the synthetic alias rather than the account display name.
6. **Workspace visibility:** signed-in users see only their assigned workspace; admins retain all-workspace access; anonymous local synthetic demo mode retains the workspace preview.
7. **Answer-evaluation boundary:** local development retains anonymous synthetic evaluation. Staging/production evaluation routes require a verified authenticated identity; the browser adapter sends the Firebase ID token and fails closed when no token is available. CI's anonymous browser fixture is explicitly enabled only in the test build.
8. **Cloud browser infrastructure:** the workflow installs Chromium on GitHub Actions, runs desktop/mobile Playwright smoke tests, uploads diagnostics, and runs Firestore Emulator rules tests. This is a shared GitHub cloud runner; it does not install Chromium inside ChatGPT or Google AI Studio.
9. **Validator compatibility:** draft topic IDs may use either the canonical `sg-math-...` ID or the short taxonomy key. Duplicate/empty learner-facing prompts are reported with source file/question references.

### Remaining product and release work

- Complete the remaining 6 P6 Standard and 9 P6 Foundation microtopics, then complete P5 Standard/Foundation coverage. P1 drafts are outside the current PR #70 P5/P6 validation scope and must receive their own full-corpus validation.
- The 6,400 generated P6 records are currently generated into a static client fallback and server-only confidential file during build. **They have not been migrated to live Firestore.** The static client bundle is large and produces a Vite chunk-size warning; Firestore-backed delivery and code-splitting/performance work remain required.
- Provision and verify isolated staging Firebase resources, server credentials, production rules and an API/hosting runtime. No live Firestore write, hosting deployment or public test URL has been created.
- Complete route-by-route authorization, learner/guardian ownership, reviewer/admin separation, consent, data minimisation, retention/deletion, audit and incident-response checks. The emulator's 8/8 rules tests are useful regression evidence, not a full security audit.
- Firestore rules still contain a hard-coded bootstrap-admin email while server role resolution uses environment configuration. Replace this with a server-provisioned admin marker/custom claim and test it before staging or real learner data.
- Complete cross-device session recovery and the full diagnostic → teaching → guided → independent → transfer → retention → recalibrated SLP journey, including parent/reviewer/admin end-to-end acceptance.
- Select and evaluate the production AI provider, usage limits, fallback, quality monitoring and operating-cost controls.
- Accessibility, safeguarding and privacy release gates remain open. No real child data or public friend-testing invitation is authorised yet.

### Pull-request disposition

| PR | Scope | Current disposition |
|---|---|---|
| #70 | P6 Standard question bank, generator, validation and associated hardening | Primary integration PR; open. Merge only after every required workflow passes on the exact current head and final review is complete. |
| #71 | Cloud CI ordering/diagnostics, topic-key and prompt validation fixes | Its code changes have been ported into PR #70. Treat as superseded after PR #70 is verified/merged; do not merge both independently. |
| #66 | Authenticated answer evaluation | Its core auth behavior has been ported into PR #70 with development-only anonymous behavior preserved. Reconcile/close as superseded after PR #70 is verified. |
| #40 | Question publication contract tests | Still open and not included in the current integration; rebase and verify after PR #70. |
| #32 | Documentation follow-up | Open/stale; reconcile with this checkpoint and close or rebase. |
| #25 | Adaptive-cycle follow-up | Open/stale/non-mergeable; rebase and reassess after the current integration. |
| #69 | Firebase environment isolation | Merged. |

**Release decision:** not production-ready and not yet ready for external child testing. The current work materially improves P6 content and cloud verification, but Firestore migration, staging, full authorization/privacy/safeguarding and end-to-end acceptance remain release gates.


## 28. Project state audit — 29 December 2026

A comprehensive repository audit has been added at [`docs/PROJECT_STATE_AUDIT_2026-12-29.md`](PROJECT_STATE_AUDIT_2026-12-29.md). It records the verified implementation baseline, branch-only P6 Standard content integration, open PRs, exact CI evidence, defects repaired during this audit, and the remaining release gates.

Key corrections recorded:
- P6 Standard integration on PR #70 adds eight objectives, taking the working objective count from 94 to 102. The deterministic verification expectations were updated accordingly; exact-head CI rerun remains required.
- P6 Algebra Unknown now has no duplicate normalized prompts across its 800 questions after focused scan of all ten levels.
- PR #71 includes fixes for local synthetic learner selection being reset on reload and for SLP progress being calculated from a potentially stale learner snapshot. Exact-head browser verification remains pending.
- Cloud Chromium installation and browser execution are proven on GitHub Actions; this does not mean Chromium is installed inside ChatGPT or Google AI Studio.
- Private-beta status remains **NO-GO**. No real learner data, production deployment, production rules deployment or live Firestore writes are authorised.

Do not merge PR #70 or #71 until every required check passes on the exact current head and branch-base reconciliation/review is complete.


### Verification follow-up — 29 December 2026

PR #71 head `94dc5e7` passed typecheck, application verification, build and Chromium installation; 10/11 browser tests passed. The only remaining browser failure was a localStorage assertion racing React's persistence effect. The test now waits for the persisted state before asserting (PR #71 commit `e7e8aac`); exact-head rerun is queued.

PR #70 head `062e3a7` passed typecheck but application verification still found four stale completeness totals after the objective-count expectation was changed to 102. Those four totals were corrected in `37c0545`; the latest run includes that correction and is pending. The audit document tracks the exact run evidence and remaining gates.


## 2026-12-29 verification checkpoint

- PR #70 merged as `23f09b813e8373f478991d187ddba75fc108e6ed` after exact-head Cloud CI passed. P6 Standard delivery now includes eight microtopics and 6,400 generated-source questions; P6 coverage remains 8/23 microtopics and P5 authoring remains outstanding.
- PR #71 Cloud CI passed typecheck, application verification, production build and Chromium installation. Browser tests ran 11 cases: 10 passed and one failed because the test read localStorage before React's persistence effect completed.
- PR #72 adds a persistence wait to the failing regression test and retains Playwright diagnostics for 14 days. Full exact-head CI is required before merge.
- The failed PR #71 run skipped Firestore emulator and draft validation after the browser failure. These are not counted as verified on that run.

### Production release gates
1. Full exact-head CI green: typecheck, application verification, build, desktop/mobile browser tests, Firestore emulator and draft validation.
2. Server-authoritative learner identity and progress writes; verified evaluator access; trusted role provisioning.
3. Firestore ownership, guardian-linkage and reviewer/admin access rules verified in emulator tests.
4. Consent, privacy, retention/deletion, audit, backup/restore and incident-response controls reviewed.
5. Final hosting/API runtime, environment separation, secrets, monitoring and cost limits documented.
6. Curriculum and question-bank coverage/quality gates completed; generated source totals must not be represented as reviewed published content.

Production deployment and real learner data remain blocked until these gates have evidence. Passing CI alone is not production certification.

## 2026-12-29: verified answer-evaluation boundary

The deterministic answer-evaluation endpoint requires Firebase authentication and verified email in every environment. The browser client sends its Firebase ID token as a Bearer token and fails closed when no token is available. Anonymous evaluation is allowed only when the explicit `VITE_E2E_ALLOW_ANONYMOUS_EVALUATION` CI fixture flag is set; it is not enabled merely because the app is running in development. This does not certify the remaining identity, role-provisioning, learner-ownership, privacy or deployment controls.

## 2026-12-29: prerequisite evidence bridge and misconception re-check integration

The current lesson flow already carries targeted misconception re-check evidence: `LessonPlayer` passes the learner's provisional misconception tags to the question repository, the server intersects them with the delivered question's mapped misconception IDs, and only the evaluator's matched indexes are translated back into explicit `resolvesMisconceptionCodes` for the SLP update. Unrelated, incorrect, skipped, unavailable, or unverified responses do not clear hypotheses. This path has synthetic regression coverage.

PR #77 ports the remaining prerequisite-selection gap onto current `main`: direct prerequisites in `evidence_gathering`, `developing_with_support`, or `approaching_independent` are treated as unresolved, and prerequisite bridging is checked even when the dependent objective has no misconception tag. A deterministic test verifies that a dependent objective is not advanced while its prerequisite remains in evidence gathering. Exact-head CI is pending; no live learner data or writes are involved.

## 2026-12-29: server-only P6 runtime and fast default commands

PR #81 merged as `5d0028ee7c466c756b77d8015574c2fb16d9c163` after exact-head Cloud CI run `52447451807` passed typecheck, application verification, build, all TypeScript regression suites, Chromium/desktop/mobile Playwright, Firestore rules emulator, legacy P6 audit and P5/P6 draft validation. The generated 6,400-question P6 Standard public and confidential banks are now tracked as server-only JSON under `server/data/`; no P6 question array is imported into `src/`. Async lesson selection requests server questions when the lightweight client fallback does not contain the selected task, and the repository fetches each pedagogical purpose separately to preserve complete coverage under the server page limit.

The tracked JSON blobs are 16,953,535 bytes (public) and 18,544,901 bytes (confidential). PR #81's exact-head build measured browser JavaScript at 1,690.86 kB / 422.68 kB gzip and `server.js` at 978.7 kB, compared with the previous 18,643.40 kB / 1,050.42 kB gzip browser bundle and 34.9 MB server bundle. The exact-head browser tests also passed with the real Node API server and Playwright Chromium.

The P6 JSON/objective artifacts were refreshed on main by generation workflow run `52448043068` and commit `0e872161981bf5049f05a874c3cc8442bbe4886`. Standard `dev`, `build`, `lint` and `test` no longer run the P6 generator; regeneration is explicit via `bun run question-bank:generate-p6`. Playwright is a locked development dependency and CI invokes the locked runner rather than installing an untracked package.

PR #75 merged the dedicated server-provisioned admin marker/role hardening; PR #77 merged prerequisite evidence bridging. The answer evaluator requires authenticated, verified identity. These changes do not constitute a production certification or establish a complete guardian-child relationship model.

**Current repository corpus boundary:** GitHub contains 240 draft JSON files / 19,200 questions: 160 P1 files / 12,800 questions and 80 legacy P6 files / 6,400 questions. The canonical eight `sg-math-p6-*` counterparts from the separate Google AI Studio status are absent from this snapshot, so the field-by-field legacy-vs-canonical diff is incomplete and no archival/deletion is allowed. The stated 560-file / 44,800-question AI Studio corpus and publisher pipeline are not yet reconciled into GitHub.

Strict all-scope P1 diagnostic found 861 duplicate normalized learner-facing prompt groups and 2,787 duplicate records beyond the first. These are substantive repeated question stems, often with the same answer, solution and hints across difficulty levels. The duplicate guard remains strict; P1 publication is blocked pending source-level generator repair/reconciliation. P2–P4 and P5 Foundation breadth also remain incomplete. Do not equate passing P5/P6-scope CI with complete curriculum validation.

Production release remains blocked on end-to-end learner/guardian ownership and guardian linkage, consent/privacy lifecycle, retention/deletion, backup/restore, incident response, staging/production environment separation, hosting/API operations, monitoring/cost ceilings, and independent child-safety/security review. No production Firestore writes, rules deployment, or hosting deployment were performed.


### 29 December 2026 — PR #84 repair safety and CI execution blocker

PR #84 is still open. Its repair script was consolidated after structural corruption was found. A new deterministic filter now rejects generated variants whose numeric operands, results, worked-solution values or single-choice option values exceed an explicit ceiling stated in the source question's difficulty calibration note. A regression test covers the P1 level-1 “within 5” ceiling.

The latest exact-head checks (P1 preflight run #29 and Cloud CI run #1250 on `0801509`) failed before runner setup: GitHub reports `runner_id=0`, zero executed steps, no artifacts and unavailable job logs (`BlobNotFound`). Retrying produced the same runner-less failure. Treat this as an unresolved GitHub Actions runner/provisioning or account-capacity blocker; the code tests have **not** been executed by these runs. The code/test changes are implemented but unverified.

No question-bank JSON or live Firestore data has been changed. Keep PR #84 unmerged until the runner executes the unit tests, full-corpus dry-run and strict all-scope validator successfully, and the proposed hint/evaluator metadata remains semantically consistent.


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

### 29 December 2026 — public repository / CI runner recovery

Repository visibility is now public (confirmed by GitHub API). The hosted-runner allocation issue is resolved: workflow jobs are now assigned runners and execute setup/checkout. First execution surfaced a genuine TypeScript syntax error in the P1 duplicate repair script at the dollar-note prompt template (around line 674), which also caused Cloud CI typecheck to stop. The latest branch fix is commit `ed4e0c7`; its exact-head CI is awaiting verification. Earlier failures are code-level failures, not runner provisioning failures.

PR #84 stays open and unmerged. Do not write or publish question-bank changes until the P1 template tests, 2,787-record dry-run, field-level review and strict all-scope validation pass. No question JSON or Firestore data has been changed by this repair work. Public-repository secret review so far is limited to current default-branch tracked files; continue monitoring GitHub secret scanning and inspect history if any credential is flagged.

### 29 December 2026 — runner recovery and full CI verification

Repository visibility is public; GitHub-hosted runner allocation is working again. PR #84 head `dab8015` passed the P1 repair preflight (run #63): 6/6 targeted tests passed and a non-writing dry-run checked 12,800 questions, planning 2,787 repairs across 861 duplicate groups. The plan yields 12,800 unique prompts and would change 69 files. No question JSON was written.

Cloud CI run #1284 passed end to end: 73 application verification checks, typecheck, build, all TypeScript test suites, Playwright runner verification, Chromium installation, 15 desktop/mobile Playwright tests, 9 Firestore rules emulator tests, and P5–P6 draft validation (6,400 questions across 80 files, minimum 20 per purpose).

Important remaining P6 blocker: the legacy audit found 6,400 questions in 80 files across eight topics, but all eight canonical folders are missing. Comparison is incomplete, no legacy topic is safe to archive, and the legacy files remain untouched. Do not treat the P5–P6 schema/purpose validator as proof of canonical migration.

Next: produce/apply the P1 repair only with a full field-level audit artifact, run strict all-scope validation to confirm zero duplicates, then merge PR #84 after review. Separately reconcile the eight legacy P6 topic folders to canonical topic IDs without loss; no archival/deletion until exact field-level comparison is complete. No live Firestore writes or production deployment occurred.

### 29 December 2026 — P1 duplicate repair applied on PR branch

After the 2,787-record dry-run passed, the deterministic repair was applied on the PR branch (not main) and a full field-level audit report was committed. 69 P1 question files were updated, with 2,787 records audited across 861 duplicate groups. All 12,800 P1 prompts are now unique.

Post-apply verification passed: 6/6 repair tests, 5/5 grammar tests, strict P1 validation (160 files / 12,800 questions), and strict all-scope validation (240 files / 19,200 questions). An automated grammar correction updated 163 prompts across 38 files; a follow-up scan found no remaining singular/plural issues of the `1 + plural noun` form. The make-ten invariant-answer exception is limited to prompts explicitly asking for a make-ten fact and is covered by a regression test.

These changes are still in PR #84 and are not on main. They remain draft authoring content; no Firestore writes or production publication occurred. Next verify Cloud CI against the latest branch head, then review/merge PR #84. P6 canonical folder reconciliation remains separate and blocked: 6,400 legacy questions across eight topics have no corresponding canonical folders; preserve all legacy files.

### P6 runtime status clarification — 29 December 2026

P6 Standard runtime publication is verified on main: 6,400 public questions, 800 per canonical topic across eight topics; all 6,400 IDs and prompts unique; all published and active; none quarantined or awaiting human review. The P6 generator maps legacy `p6-*` / `p6s-*` source-folder aliases to canonical topic IDs before producing runtime JSON. The separate audit's missing canonical source folders are a non-blocking source-layout debt, not a student-availability blocker. Keep legacy source files intact; defer any folder reorganisation until a separate migration has exact parity evidence.

### P5 question bank is the next build priority — 29 December 2026

Correction: the CI scope labelled P5–P6 validated 80 files / 6,400 questions, but the repository contains no P5 question-bank JSON files; those 80 files were P6 only. Do not report P5 question-bank coverage as complete.

Current P5 seed state:
- Standard: 8 lesson objectives / 32 question seeds (2 guided, 1 independent, 1 transfer per lesson).
- Foundation: 14 lesson objectives / 56 question seeds (same purpose split).
- No retention seed questions.
- Catalog: 16 official Standard micro-topics plus one textbook-supported extension; 17 Foundation micro-topics. Six Standard and three Foundation topics are not represented in the current lesson batches.
- No P5 question-bank JSON or P5 public runtime bank exists.

Next: fill the six missing Standard and three missing Foundation lesson areas, then generate and validate P5 question-bank records across the approved 10–20 questions per topic per difficulty level target. Preserve Standard/Foundation separation, four purpose coverage, answer/evaluator consistency, and student-safe hint ladders.


## 29 December 2026 — P6 production readiness is the release priority

The product owner has redirected the next execution phase: **do not continue P5 authoring until P6 is production-ready**. This supersedes the earlier P5-next checkpoint below; historical entries are retained as decision history.

Verified current state:
- The current P6 runtime has 6,400 P6 Standard questions across eight of 14 Standard micro-topics. Six Standard topics and all nine Foundation topics have no generated runtime bank.
- The 6,400 public records match 6,400 confidential records by ID; IDs and normalized prompts are unique; records are marked published/active/non-quarantined; four practice purposes each have 1,600 records overall.
- CI #1302 on main passed 78 application checks, build, 15 Chromium Playwright tests and 9 Firestore rules emulator tests. This is not staging/production evidence.
- The generator currently discards the exact source `internalDifficultyLevel` 1–10; it must be preserved server-side while student-facing labels remain Basic / Medium / Expert.
- The GitHub repository is intentionally public for the open-source direction; question/evaluator source files are inspectable by design and are not confidential. The runtime delivery boundary remains mandatory: evaluator fields must not appear in browser assets or student HTTP responses before submission. Do not rely on source secrecy for high-stakes assessment.
- No production host, isolated staging Firebase, live Firestore migration, guardian relationship verification, privacy/consent sign-off, backup/restore or incident response certification is evidenced.

Execution sequence: (1) contain the public-repository answer-key exposure and design private content storage/history handling; (2) restore exact 1–10 calibration; (3) complete the remaining six Standard and nine Foundation P6 topics; (4) validate all P6 content and public/private parity; (5) provision isolated staging Firebase and migrate with rollback; (6) verify authentication, roles, guardian ownership and learner persistence; (7) deploy staging with monitoring, backups and recovery; (8) complete privacy, consent, child-safety and accessibility reviews. No real child data or production deployment before all P0/P1 gates pass.

Full evidence and acceptance criteria: `docs/P6_PRODUCTION_READINESS_AUDIT_2026-12-29.md`. P5 remains paused.


## 30 December 2026 — verified current-state correction

This correction supersedes older status/count statements above where they conflict. Earlier entries are retained as historical records, not current state.

- Canonical main is `05821c90e6bdd69a3272fa227306714aca0af9e6`; exact main Cloud CI [#52675620356](https://github.com/somanig/adaptive-learning-platform/actions/runs/52675620356) passed all configured stages, including 64 app verification checks, TypeScript suites, Cloudflare Worker dry-run build, desktop/mobile Playwright, Firestore rules emulator, legacy P6 audit and draft validation.
- Current P6 runtime generation is **1,600 records across 8 topics**, not 6,400 runtime records. The 6,400 figure is source-candidate questions in 80 legacy-named batch files. The generator selects 16–20 runtime questions per internal difficulty level, 10 levels per topic, with student-facing bands Basic / Medium / Expert.
- The P5–P6 draft validator passed **230 files / 8,800 questions**. This is draft validation, not educator approval, publication, or learner delivery.
- Corrected legacy audit found **80 files / 6,400 candidate questions / 0 duplicate legacy IDs**. Eight folders are source aliases mapping to canonical IDs; there are no missing canonical IDs within those eight alias pairs. There is no second copy for field-level comparison, and all source folders remain preserved/non-archivable.
- Only 8 of 23 P6 Standard/Foundation topic templates currently generate runtime records. The other 15 do not have generated runtime banks. Live D1 remains 23 topic records, 0 released topics, 8,800 declared questions.
- P5 authoring remains paused. No real learner data, student onboarding or public release is approved.
- The GitHub repository is public and includes source/draft/private question-bank artifacts. Canonical answers/evaluator data must be moved behind a private content boundary before a real production pilot; browser response isolation does not protect public Git history.
