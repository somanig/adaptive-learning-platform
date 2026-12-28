# Master Development Roadmap

**Project:** Making Working Apps — Adaptive Learning Platform  
**Document:** Master Development Roadmap  
**Version:** 1.6  
**Date:** 29 December 2026  
**Status:** Working execution baseline — derived from the Workspace 00–10 specifications and current repository evidence  
**Controlling reference:** Workspace 00 remains the master product authority. Specialist workspaces retain their domain authority. This roadmap coordinates implementation; it does not replace, merge, rename, or supersede any workspace specification.

---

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

### 5.2 Later implementation direction — controlled reconciliation required

Subsequent project work generated a React/TypeScript application through Google AI Studio, synced it to the private GitHub repository, and adopted Firebase/Firestore in the working implementation. The Firebase project and Firestore database were created; a read-only connectivity check succeeded. On 28 December the product owner instructed: **“Continue coding. For now assume approved.”** This authorises proceeding with the Firebase/Firestore working baseline for current implementation, subject to the stated boundaries below.

Therefore:
- Do not revert the working application to Supabase merely because WS01 v1.0 predates the later implementation.
- Treat Firebase/Firestore as the active implementation direction for current code and synthetic-data development.
- Record this as an implementation-direction change requiring a versioned WS01 architecture decision/addendum and impact reconciliation across WS05, WS08, WS09 and WS10. Do not claim the original WS01 v1.0 has been formally replaced until that controlled update is completed.
- Hosting and API/server runtime remain unresolved. Do not silently decide between Firebase hosting/functions, Express/Node, Cloudflare Workers/Hono or another runtime.
- Reconcile authentication, storage, rules, server-side business logic, backup/recovery, monitoring and total cost before any live release.
- Keep the provider-independent AI boundary. Kaggle is for model experimentation/compute, not the system of record. GitHub `main` is the code source of truth.

### 5.3 Current safety and cost boundaries

- Target: no-cost development where practical; no paid service or tier upgrade without separate explicit approval.
- No production hosting deployment or production Firestore rules deployment as part of this roadmap's current development work.
- No real learner/child data, no production migration and no public pilot until required privacy, security and safeguarding gates are passed.
- CI passing does not prove live Firebase, production security, data isolation or operational readiness.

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

## Cloud CI and browser-runner checkpoint — 29 December 2026

- **Verified baseline:** GitHub Actions run [#884](https://github.com/somanig/adaptive-learning-platform/actions/runs/52371473525) on commit `74852a74247e7f975e5970946f1e446bee2d9336` passed typecheck and all 56 application verification checks, then failed in `question-bank:validate-drafts` before build, Playwright installation, Chromium installation, or browser tests could run.
- **Root cause from the job log:** the validator indexed `SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG` by `topic.id`, but the canonical catalog uses `topic.key`. The first affected batch was `p6-algebra-simplify/level-01.json`; its `microTopicId` correctly matched the catalog key.
- **Fix prepared on branch:** `fix/cloud-ci-topic-key-validation` changes the validator map and consistency check to use `topic.key`. This preserves the question taxonomy and does not alter or publish question content.
- **Cloud browser boundary:** Playwright config and browser journey tests already exist. The workflow installs a pinned temporary Playwright runner and Chromium on an Ubuntu GitHub Actions runner. ChatGPT and Google AI Studio do not share a locally installed browser; GitHub Actions is the shared cloud execution environment and source of browser-test evidence.
- **Status:** validator fix committed to the branch; full workflow rerun and browser execution are still pending. Do not mark Chromium/cloud browser tests verified until the Actions run shows the install and test steps succeeded and the test results are inspected.
- **Next:** run the full Cloud CI workflow, address any newly exposed validator/content or browser journey failures, retain Playwright traces/results as artifacts, and only then merge.


### Follow-up CI correction — 29 December 2026

The first PR workflow run (#885, head `d74cf951`) exposed a second issue in the attempted validator correction: `MathMicroTopic` has an `id` field, not a `key` field. The source taxonomy rows use short keys, and the exported catalog transforms these into IDs prefixed with `sg-math-`. The validator now maps each exported topic by removing that prefix, so draft `microTopicId` values resolve to the canonical catalog record. This correction is committed as `c71a1456c8ada7bb5ddb515f42846c2b15ce3fb9` on the same PR branch. The corrected head has not yet produced a new Actions run; typecheck, draft validation, Chromium installation and browser tests remain unverified.


### CI follow-up — equivalent unassisted policy wording (29 Dec 2026)
- Cloud run #932 on PR #71 confirmed the taxonomy-key correction works: TypeScript and all 56 application verification checks passed.
- The next validator stop was wording-only: an independent/retention draft used “no hints before submission”, while the validator accepted only the literal word “unassisted”.
- Updated the validator to accept explicit equivalent policy phrases (“unassisted”, “no hints”, “without hints”) without weakening the requirement that independent and retention checks begin without hints.
- Correction commit: `de15107be430878fa6c7ca031d384ff490c2cdd5`.
- Pending: fresh cloud CI must validate all draft batches, build, install Chromium, execute desktop/mobile Playwright tests, and run Firestore rules tests. No browser verification is claimed until those steps complete.


### CI content-quality finding — duplicate prompts across difficulty levels (29 Dec 2026)
- Run #933 (PR #71 head at that time) passed typecheck and all 56 verification checks, then failed draft validation at P6 Algebra Simplify level 04: `draft_p6s_algsimplify_l04_gp_02` duplicated a prompt already present at level 01.
- Investigation of all nine P6 Algebra Simplify difficulty batches found repeated prompt text across multiple levels (for example, level 01 vs level 04, level 02 vs level 05, and level 03 vs level 09). This is a real content-quality/calibration defect, not a validator wording problem.
- Do not weaken or scope away the global duplicate-prompt check just to make CI green. The affected question batches need genuine varied prompts and mathematically correct answers/options/solutions consistent with their target difficulty.
- Next work: audit all draft batches for cross-level prompt duplication, remediate repeated question variants with mathematically validated content, then rerun the complete cloud pipeline. Browser/Firestore checks remain unexecuted because the draft validation step fails first.


### P6 Algebra Simplify duplicate-prompt remediation — 29 Dec 2026
- Audited all nine P6 Algebra Simplify draft levels (720 questions) after cloud CI run #933 surfaced a cross-level duplicate prompt.
- Reworded repeated prompt variants in levels 04–09 while preserving each item’s existing answer choices, answer key, worked solution, purpose, and curriculum mapping. The revised prompts retain the same mathematical task and use clearer alternative question framing; this is a wording-level remediation, not evidence that the underlying skill progression is fully calibrated.
- Re-fetched all nine files from the PR branch and independently normalized their prompt text: **0 duplicate prompts across 720 questions**.
- This focused audit does not establish repository-wide uniqueness across the other 230 draft files. Continue with the cloud validator, then broaden the content audit and review difficulty progression, answer correctness, distractor quality, and hint leakage before publication.
- Status: prompt uniqueness verified for P6 Algebra Simplify levels 01–09; mathematical correctness and progression still require automated/content checks. Do not mark these drafts as published or human-reviewed.


### P6 Algebra Unknown duplicate-prompt remediation — 29 Dec 2026
- Cloud CI run #52399383077 passed TypeScript and all 56 application verification checks, then correctly stopped at draft validation: level 02 contained prompts repeated from level 01.
- Audited all nine P6 Algebra Unknown batches (720 questions). Found 184 repeated prompt instances across levels. Updated the contextual scenarios in levels 02–09, including aligned wording in answer choices and worked solutions, so repeated questions now use distinct concrete contexts rather than merely adding suffixes or relaxing validation.
- Re-fetched all nine batches and normalized prompts using the validator's normalization rules: **0 duplicate prompts across 720 questions**.
- This is a prompt/context uniqueness fix only. It does not establish that the nine internal difficulty levels represent a sound progression; mathematical answer correctness, distractor quality, context appropriateness, and calibration remain separate checks before any publication decision.
- Status: focused prompt uniqueness verified for P6 Algebra Unknown levels 01–09; awaiting full Cloud CI rerun.


### Follow-up: P6 Algebra Unknown level 10 included in validator scope — 29 Dec 2026
- The next CI attempt exposed that this topic has ten files (levels 01–10), not nine. Level 10 repeated the same prompt patterns as earlier levels.
- Extended the context remediation to level 10 and re-audited all ten files: **800 questions, 0 duplicate prompts** under the validator's normalization rules.
- The prior nine-level check was therefore incomplete; this correction supersedes it. Awaiting the next full CI run, which will reveal whether other topic batches contain similar cross-level duplicates.

### Cloud CI follow-up — P6 percentage-change hint leakage

- Corrected the L2 hint wording in `content/drafts/question-bank/p6-percentage-change/level-01.json` across all 80 questions. The previous generic hint contained the literal number `100`, which collided with a numeric answer and triggered the validator's direct-answer-leak guard.
- The revised hint describes the comparison method without stating a numeric result. The validator has not yet rerun against this commit; production build, Chromium/browser smoke tests, and Firestore emulator tests remain unverified until the full workflow completes.
- The next CI attempt exposed the same numeric-hint collision in P6 Percentage Change level 09; corrected the L2 hint across all 80 questions in that batch as well. Revalidation is still required.


### Cloud CI rerun follow-up — P6 percentage-change level 09 duplicate prompts
- Latest-head run #52401846425 passed TypeScript and all 56 application verification checks, then stopped at draft validation because level 09 reused two amount-of-decrease prompts already present in level 03 across guided practice, independent check, transfer, and retention variants.
- Updated the eight affected level-09 prompts with distinct real-world contexts while preserving the arithmetic, answer, worked solution, and evaluator.
- Commit: `e00b8131500ad2d98e8093f97b543e2e088d340a`.
- Browser/Chromium and Firestore emulator checks remain unverified because the workflow stops at draft validation. Re-run CI on the updated branch head before treating this as resolved.

- Correction: the first follow-up commit (`e00b813`) did not actually alter the question file; the suffix match was incorrect. The effective prompt changes are in `d6e049a565484d6f9d22135dd902f561d7aa7936`. The earlier run therefore correctly failed against unchanged content. This is now corrected and must be revalidated.


## 27. Cloud CI Chromium verification and question-bank validation — 29 December 2026

The latest observed Cloud CI run for branch head `3b678ae8f720dc3f74a4f094007b81e156a99335` is [run #959](https://github.com/somanig/adaptive-learning-platform/actions/runs/52406984605). The run completed with failure, but the failure is isolated to the final draft-batch validator step.

**Verified on this exact head:**
- Dependency installation and typecheck passed.
- Application verification suite passed.
- Frontend and server build passed.
- Playwright runner installation passed.
- **Chromium installation on the GitHub-hosted Ubuntu runner passed.**
- Desktop and mobile workspace Playwright smoke tests passed.
- Firestore Rules Emulator tests passed: **8/8**.
- The final question-authoring draft validation step failed.

**Current validator failure:** `content/drafts/question-bank/p6-percentage-reverse/level-04.json`, question `draft_p6s_percentreverse_l04_ic_04`, reported “Duplicate or empty prompt”. This confirms that the earlier Level 04 guided-practice duplicate was fixed, but another duplicate remains in the same level. The validator compares normalized prompts globally across draft files, so fixing one reported item at a time may reveal additional collisions.

**Interpretation:** the original cloud-browser objective is now verified: Chromium is installed and the desktop/mobile browser smoke tests execute successfully in shared cloud CI. This does not mean Chromium is installed inside ChatGPT or Google AI Studio; those environments can use the shared GitHub repository and inspect Actions evidence. The overall Cloud CI workflow is still red because draft validation has not passed.

**Next actions:**
1. Scan all ten P6 reverse-percentage level files using the validator's exact prompt-normalization rules and repair all duplicate prompts in a coherent batch, updating worked solutions and evaluator units when contexts change.
2. Re-run the complete draft validator and continue resolving any further global collisions in other draft topics.
3. Re-run Cloud CI on the new exact PR head; inspect Chromium/browser and Firestore steps as well as the final validator.
4. Update this checkpoint with the new run ID and exact commit. Keep PR #71 open and do not merge until all required checks pass on its current head.

No production deployment, live Firestore write, real learner data use or publication of these draft batches is implied by this CI result.
