# Vision vs Build Gap Register

**Product:** Adaptive Learning Platform (Singapore primary mathematics)
**Repository:** `somanig/adaptive-learning-platform`
**Register version:** 0.4 — active implementation assessment
**Assessment date:** 28 December 2026
**Baseline commit:** `10d77088b4a8d85e6d19c2589dc36b7f812a7af6`
**Status:** Living repository-based assessment; detailed requirement-by-requirement traceability remains in progress.

## 1. Purpose and assessment rules

This register compares the intended product in the WS00–WS10 specifications with what is present and verifiable in the repository. It is the working source of truth for prioritising remaining product work.

A feature is not considered complete merely because a screen, interface, type, mock, seed record or helper function exists. Completion requires the intended end-to-end behaviour and appropriate verification in the environment where it will operate.

### Status definitions

| Status | Meaning |
|---|---|
| **Implemented and verified** | The capability exists and relevant automated or end-to-end evidence verifies the required behaviour. |
| **Implemented, not yet verified** | Code or configuration exists, but the full workflow or target environment has not been verified. |
| **Partially implemented** | Some parts exist; important functional, operational or quality requirements remain. |
| **Not started** | No meaningful implementation evidence found in the reviewed repository. |
| **Blocked** | Work depends on infrastructure, a decision, external approval or another prerequisite. |

**Evidence confidence:** High means directly supported by inspected code or a passing test; Medium means the implementation is visible but end-to-end behaviour is not established; Low means the item is inferred from the current repository review and needs a detailed specification/code trace.

## 2. Executive assessment

The repository contains a substantial application and learning-engine foundation: four workspaces, a structured curriculum and question bank, evidence-based learning-state logic, question-delivery controls, reviewer/admin workflows, Firebase integration code, and a CI pipeline.

It is **not yet a live, production-ready service**. The current application still has synthetic/demo data paths and local browser persistence. Firebase configuration, cloud persistence, deployment, production AI, real-user onboarding, and operational/privacy controls have not been verified end-to-end.

### Confirmed engineering baseline

- PR #12 — verification suite added to Cloud CI — merged.
- PR #13 — desktop and mobile browser smoke tests for all four workspaces — merged on 28 December 2026 after the complete CI job passed.
- The PR #13 CI job passed typecheck, the 30-check application verification suite, production frontend/server build, Chromium installation, and desktop/mobile workspace smoke tests.
- This is evidence of a build/test baseline, **not** evidence of production deployment, live Firebase connectivity, real AI operation, or readiness for children’s real data.

## 3. WS00–WS10 summary

| Specification | Scope | Baseline status | Main remaining gap |
|---|---|---|---|
| WS00 Product Vision & Master Requirements | Product outcomes, users, principles and non-negotiables | Partially implemented | Formal acceptance criteria and end-to-end product validation against every master requirement. |
| WS01 Product Architecture & Technology Decisions | Application architecture and technology choices | Partially implemented | Verify production architecture, environments, reliability, observability and deployment. |
| WS02 Student Learning Profile & Adaptive Intelligence | Evidence, learner model, adaptation and progression | Partially implemented | Validate full learner lifecycle, calibration, longitudinal evidence and robust adaptive decisions. |
| WS03 Singapore MOE Curriculum & Content | Curriculum taxonomy, question bank and content quality | Partially implemented | Reconcile mappings, resolve warnings/quarantine, expand verified content coverage and publication. |
| WS04 UI/UX & Student Experience | Student, parent, reviewer and admin experience | Partially implemented | Validate complete user journeys, accessibility, real-device behaviour and non-demo account flows. |
| WS05 Backend, Database & Login | Identity, persistence, APIs, data model and permissions | Partially implemented | Configure and verify live Firebase, durable data, role provisioning, rules and isolation. |
| WS06 AI Tutor & Recommendation Engine | Tutor, hints, explanations, recommendations and safeguards | Partially implemented | Connect a production-appropriate provider and validate contextual quality, safety and cost controls. |
| WS07 Development Training & Windows Setup | Developer setup and repeatable engineering workflow | Implemented, not yet verified | Confirm reproducible setup and handover instructions against a clean Windows environment. |
| WS08 Testing, Security & Child Protection | QA, privacy, security, safeguarding and governance | Partially implemented | Expand automated coverage and complete independent privacy/security/safeguarding review before real children’s data. |
| WS09 Deployment, Hosting & Mobile Applications | CI/CD, hosting, release, mobile and operations | Partially implemented | Hosting/deployment pipeline, environment configuration, monitoring, backup/recovery and release validation. |
| WS10 Cost, Operations & Sustainability | Cost model, limits, operations and sustainability | Partially implemented | Verify actual free-tier limits, budgets/alerts, AI usage controls, operating procedures and scale assumptions. |

These are provisional WS-level ratings. The detailed rows below are the actionable baseline and must be updated as evidence is gathered.

## 4. Detailed gap register

### A. Product vision and architecture — WS00 / WS01

| ID | Capability / acceptance outcome | Current evidence | Status | Priority |
|---|---|---|---|---|
| V-001 | Product principles and non-negotiables are reflected in implementation decisions. | Product requirements and safeguards are represented in code comments, state logic and UI copy; a full traceability audit is outstanding. | Partially implemented | P0 |
| V-002 | All four workspaces load and navigate on desktop and mobile. | Browser smoke tests passed in CI for all four workspaces. | Implemented and verified | P1 |
| V-003 | A complete user journey works from first visit through sustained learning and parent/reviewer operations. | Workspace smoke tests verify navigation, not complete role-specific journeys. | Partially implemented | P0 |
| V-004 | Architecture supports separate development/test/production environments and controlled releases. | CI build/test exists; environment and release separation not verified. | Partially implemented | P1 |
| V-005 | Architecture decisions and actual implementation remain aligned. | WS01 specification exists; detailed decision-to-code traceability not yet completed. | Partially implemented | P1 |

### B. Student Learning Profile and adaptive intelligence — WS02

| ID | Capability / acceptance outcome | Current evidence | Status | Priority |
|---|---|---|---|---|
| L-001 | Build a provisional Student Learning Profile from school/class/grade/subject context and learning evidence, without asking students to self-rate. | Learner and evidence types plus adaptive-engine logic exist. Full onboarding-to-profile journey needs validation. | Partially implemented | P0 |
| L-002 | Record attempts, reasoning/response events, retries, hints, misconceptions and evidence groups with appropriate provenance. | Domain types and state-update logic exist. Full event completeness and persistence need testing. | Partially implemented | P0 |
| L-003 | Distinguish guided practice from independent verification. | Separate task purposes and progress counters are present. | Implemented, not yet verified | P0 |
| L-004 | Transfer and retention evidence contribute separately to learning-state decisions. | Separate transfer/retention counters and state logic are present. | Implemented, not yet verified | P0 |
| L-005 | A single answer, retry, hint, pause, skip or missing observation cannot independently establish mastery or inability. | Engine comments and transition logic address several of these safeguards; edge-case test coverage must be expanded. | Partially implemented | P0 |
| L-006 | Correlated retries do not inflate independent evidence; contradictions and confidence are handled conservatively. | Evidence-group and confidence logic exists. Longitudinal and contradiction scenarios need stronger tests. | Partially implemented | P0 |
| L-007 | Adaptation chooses an appropriate next activity using learner evidence, curriculum prerequisites and purpose. | Adaptive selection logic exists; end-to-end recommendation quality has not been demonstrated. | Partially implemented | P0 |
| L-008 | Learner profile updates persist and restore across devices and sessions. | Cloud sync functions exist, but live Firebase persistence is not configured/verified. | Blocked | P0 |
| L-009 | Internal learning states and confidence are not exposed as student-facing ability scores or peer rankings. | Student-facing labels and UI copy exist; full UI/API leakage audit remains. | Partially implemented | P0 |

### C. Curriculum and content — WS03

| ID | Capability / acceptance outcome | Current evidence | Status | Priority |
|---|---|---|---|---|
| C-001 | Curriculum taxonomy represents intended grades, strands, topics, objectives and pathways. | Curriculum data and P1–P6 pathways exist. Official mapping reconciliation remains. | Partially implemented | P0 |
| C-002 | Question inventory is traceable to objective, grade/pathway, purpose, difficulty and source. | Question-bank schema and repository exist. Inventory validation and metadata completeness remain. | Partially implemented | P0 |
| C-003 | Content is separated into guided, independent, transfer and retention purposes. | Dry-run inventory reports 162 guided, 94 independent, 94 transfer and 94 retention questions. | Implemented, not yet verified | P0 |
| C-004 | Only reviewed, approved and student-safe questions are delivered to students. | Public query paths filter for published content; server-side and deployed-rule validation remain. | Partially implemented | P0 |
| C-005 | Warnings, duplicates, legacy mappings and hint/answer leakage are resolved or quarantined. | Dry run found 64 warning-bearing questions, 35 quarantined questions, six duplicate source-ID groups and one near-duplicate prompt. | Partially implemented | P0 |
| C-006 | Question quality and coverage are sufficient across every grade, pathway and topic. | 444 extracted questions; 43 marked published/student-safe in the dry-run report. Adequacy has not been established. | Partially implemented | P0 |
| C-007 | Content changes have a governed author-review-approval-publication lifecycle. | Reviewer workflow and lifecycle types exist; production permissions and complete workflow need validation. | Partially implemented | P1 |
| C-008 | No unsupported claim of official endorsement or verified syllabus alignment is made. | UI explicitly labels the content synthetic and not MOE-approved. | Implemented, not yet verified | P0 |

**Question-bank dry-run baseline (read-only; no Firestore writes performed):**

- 444 extracted questions; 0 invalid in the reported dry run.
- 43 published/student-safe; 401 unpublished drafts.
- 35 quarantined for review; 64 warning-bearing.
- Quarantine reasons included hint leakage, legacy mapping and human review.
- Source reconciliation and hash checks were reported as successful.
- One legacy P5 Standard ratio mapping was flagged as likely belonging to P6 Standard and requires an explicit curriculum decision.

These figures are a snapshot of the dry run, not live database counts or a declaration that the content is ready.

### D. User experience and workspaces — WS04

| ID | Capability / acceptance outcome | Current evidence | Status | Priority |
|---|---|---|---|---|
| U-001 | Student can enter a lesson, answer questions, receive feedback and continue to the next suitable activity. | Student workspace and lesson components exist; complete journey needs browser-level acceptance tests. | Partially implemented | P0 |
| U-002 | Student receives clear, encouraging feedback without internal ability labels or self-rating prompts. | Student-facing status labels and workspace copy exist; full content/UI audit remains. | Partially implemented | P0 |
| U-003 | Learning content uses suitable interactive visual representations and accessible interaction. | UI components exist; systematic accessibility and interaction audit remains. | Partially implemented | P1 |
| U-004 | Parent can securely link to the correct child and understand progress and next steps. | Parent workspace exists with synthetic learner context; real account linking is not verified. | Partially implemented | P0 |
| U-005 | Reviewer can inspect, amend, assess and approve content with traceable decisions. | Reviewer workspace and review records exist; complete persistence and permission tests remain. | Partially implemented | P1 |
| U-006 | Administrator can manage authorised users, configuration and operational controls. | Admin workspace exists; production RBAC and server-enforced administrative actions need verification. | Partially implemented | P0 |
| U-007 | Workspaces are usable on supported phone, tablet and desktop sizes. | Desktop/mobile smoke tests passed; broader device, browser, accessibility and usability testing remains. | Partially implemented | P1 |

### E. Backend, identity and persistence — WS05

| ID | Capability / acceptance outcome | Current evidence | Status | Priority |
|---|---|---|---|---|
| B-001 | Users can authenticate through the intended sign-in method. | Firebase Auth integration code and redirect flow exist; live project/provider/domain setup not verified. | Blocked | P0 |
| B-002 | Each account receives only its authorised role and permitted learner relationships. | Role-fetching and server authorization code exist; production IAM/rules and adversarial tests remain. | Partially implemented | P0 |
| B-003 | Learner profiles, attempts, sessions, consent and preferences persist reliably in Firestore. | Firestore sync functions exist; Firebase project connection and live read/write verification are outstanding. | Blocked | P0 |
| B-004 | Student APIs return only eligible published questions and safe fields. | Public repository methods and sanitisation exist; deployed API and rules tests remain. | Partially implemented | P0 |
| B-005 | Confidential answer keys, reviewer evaluation and administrative data remain server-side. | Separate reviewer routes and public sanitisation are present; end-to-end leakage tests remain. | Partially implemented | P0 |
| B-006 | Cross-learner data access is prevented. | Security architecture and authorization checks exist; systematic isolation tests and live rules validation remain. | Partially implemented | P0 |
| B-007 | Writes are validated, authorised, auditable and resilient to retries. | Audit and sync helpers exist; idempotency, failure recovery and authorization need validation. | Partially implemented | P1 |

### F. AI tutor and recommendation engine — WS06

| ID | Capability / acceptance outcome | Current evidence | Status | Priority |
|---|---|---|---|---|
| A-001 | Tutor can use a provider-independent interface with bounded inputs/outputs and cancellation/timeouts. | AIProviderPort contract and deterministic mock adapter exist. | Implemented, not yet verified | P1 |
| A-002 | Student receives genuinely contextual hints and explanations based on the question and their work. | Static/mock provider and safe fallback path are present; production contextual AI is not established. | Partially implemented | P0 |
| A-003 | Tutor does not reveal answers during independent checks. | Deterministic answer-leak prevention pipeline exists; broader adversarial and multilingual tests required. | Partially implemented | P0 |
| A-004 | AI output is age-appropriate, mathematically correct, schema-validated and safe. | Pre-screen, structured response contracts and fallback mechanisms exist; real-provider evaluation remains. | Partially implemented | P0 |
| A-005 | AI provenance, provider/model version, fallback and usage are recorded. | Provenance types and Firestore save helper exist; live persistence and completeness need verification. | Partially implemented | P1 |
| A-006 | AI recommendations use accumulated learner evidence rather than engagement or unsupported assumptions. | Adaptive engine and recommendation structures exist; quality evaluation and decision audit remain. | Partially implemented | P0 |
| A-007 | Provider costs, quotas, retention and data-sharing constraints are enforced. | Provider capability metadata exists; production provider, budget controls and contractual review are not established. | Not started | P1 |

### G. Developer workflow — WS07

| ID | Capability / acceptance outcome | Current evidence | Status | Priority |
|---|---|---|---|---|
| D-001 | Repository has repeatable dependency installation, typecheck, tests and production build. | Locked dependency install and CI typecheck, verification and build pass. | Implemented and verified | P1 |
| D-002 | A new developer can set up the project on Windows from written instructions. | Setup specification and project scripts exist; clean-machine rehearsal not verified. | Implemented, not yet verified | P2 |
| D-003 | Secrets and environment variables are configured without committing credentials. | Firebase configuration abstraction exists; production secret configuration and rotation process remain. | Partially implemented | P0 |
| D-004 | Development, test and production workflows are clearly documented. | CI exists; full environment and release runbook needs completion. | Partially implemented | P1 |

### H. Testing, security and child protection — WS08

| ID | Capability / acceptance outcome | Current evidence | Status | Priority |
|---|---|---|---|---|
| S-001 | Typecheck, application verification and production build run automatically. | CI passes all three checks. | Implemented and verified | P1 |
| S-002 | All four workspaces pass desktop and mobile browser smoke tests. | PR #13 CI passed the browser smoke-test step. | Implemented and verified | P1 |
| S-003 | Adaptive-state edge cases and evidence safeguards have comprehensive regression tests. | Verification suite has 30 checks; full scenario coverage not established. | Partially implemented | P0 |
| S-004 | Student, parent, reviewer and admin roles are isolated, including cross-learner boundaries. | Some role/security tests exist; full negative-permission matrix is outstanding. | Partially implemented | P0 |
| S-005 | Published/unpublished content, hints, solutions and confidential evaluation are protected. | Code-level access controls exist; add adversarial API and deployed-rules tests. | Partially implemented | P0 |
| S-006 | Consent, privacy, retention, deletion and incident processes are operational. | Consent records and UI concepts exist; complete operational/legal review not verified. | Partially implemented | P0 |
| S-007 | Safeguarding and distress handling are appropriate and tested. | A tutor pre-screen exists; qualified review and scenario coverage remain. | Partially implemented | P0 |
| S-008 | Independent security/privacy review is completed before real children’s data is used. | No evidence of completed independent review in the repository. | Not started | P0 |

### I. Deployment, hosting and mobile — WS09

| ID | Capability / acceptance outcome | Current evidence | Status | Priority |
|---|---|---|---|---|
| O-001 | A production-like build can be generated reproducibly. | CI production build passes. | Implemented and verified | P1 |
| O-002 | The application is deployed to an accessible hosted environment. | No verified production hosting/deployment in the current baseline. | Not started | P0 |
| O-003 | Firebase Authentication, Firestore, indexes and security rules are configured in the target project. | Configuration and setup documentation exist; live setup/deployment has not been verified. | Blocked | P0 |
| O-004 | CI/CD deploys only approved commits to the correct environment. | CI validates code; deployment workflow is not established. | Not started | P1 |
| O-005 | Monitoring, error reporting, backup and recovery are operational. | No verified production operating controls. | Not started | P1 |
| O-006 | Mobile web experience is validated on real devices and later native app needs are assessed. | Browser smoke tests cover mobile viewport; real-device validation and native app work remain. | Partially implemented | P2 |

### J. Cost, operations and sustainability — WS10

| ID | Capability / acceptance outcome | Current evidence | Status | Priority |
|---|---|---|---|---|
| F-001 | Initial hosting and database operation can stay within an approved free-tier/low-cost envelope. | Free-tier approach discussed; actual project configuration, quotas and billing status not verified. | Blocked | P0 |
| F-002 | Budget alerts, usage limits and protection against unexpected spend are configured. | No verified budget/alert controls. | Not started | P0 |
| F-003 | AI usage is bounded by per-user/per-task limits and provider cost controls. | Provider contract includes capability metadata; operational limits not established. | Not started | P1 |
| F-004 | Support, incident, backup, restore and routine maintenance procedures exist. | Not verified in repository. | Not started | P1 |
| F-005 | Capacity, growth assumptions and ongoing operating costs are measured. | No verified production usage baseline. | Not started | P2 |

## 5. Priority roadmap

This is a dependency-led sequence, not a calendar commitment. Dates and staffing have not been specified and are intentionally left open.

| Sequence | Workstream | Main deliverable / exit condition | Priority |
|---|---|---|---|
| 1 | Baseline and traceability | Complete line-by-line WS00–WS10 requirement mapping; attach code/test evidence and owners. | P0 |
| 2 | Cloud foundation | Firebase Auth and Firestore configured; secure rules/indexes deployed; test read/write and cross-account isolation. | P0 |
| 3 | Student end-to-end journey | Automated synthetic learner journey covers onboarding, diagnostic, practice, independent check, transfer, retention and resume. | P0 |
| 4 | Adaptive intelligence assurance | Edge-case tests demonstrate conservative evidence handling, calibrated confidence and appropriate next-task selection. | P0 |
| 5 | Content readiness | Resolve quarantine/warnings/mappings; publish only approved safe content; prove coverage by grade/pathway/objective. | P0 |
| 6 | Production AI tutor | Connect a suitable provider only after data, safety, privacy and cost controls are agreed; pass quality and leakage evaluations. | P0 |
| 7 | Parent/reviewer/admin operations | Validate account linking, permissions, review lifecycle, audit trail and operational actions. | P1 |
| 8 | Security and safeguarding | Complete privacy/security threat review, child-safety review, deletion/retention process and remediation. | P0 |
| 9 | Hosting and operations | Deploy controlled environment; configure monitoring, backups, recovery, budgets and release process. | P1 |
| 10 | Controlled pilot readiness | Complete acceptance checklist and approvals; use synthetic data until all required approvals are in place. | P0 |

## 6. Mandatory product guardrails

These requirements apply to all future work and must be included in acceptance tests:

1. Students must not self-rate ability or select a mastery level.
2. Do not create global intelligence/ability scores, peer rankings or student-facing internal SLP states.
3. One answer or a small number of answers must not establish mastery, misconception or inability.
4. Hints, retries, response speed, pauses, skips and missing evidence must not independently be treated as negative learning evidence.
5. Missing evidence is not failure. Guided success is not proof of independent mastery.
6. Transfer and retention are distinct forms of evidence and must be tracked separately.
7. Student-facing difficulty labels remain Basic, Medium and Expert; internal calibration stays hidden.
8. Do not use time-on-app or engagement as a proxy for learning effectiveness.
9. Do not use real children's data before appropriate privacy, security and safeguarding approvals.
10. Do not claim MOE endorsement or verified official curriculum alignment without evidence.
11. Use original instructional content or material with clear rights to use.
12. Upstream product decisions must not be silently changed; material changes require documented review.

## 7. Verification evidence required before declaring completion

For every register row, add:
- Exact specification section and requirement ID.
- Relevant source files, functions, APIs or UI screens.
- Automated test name and CI run or manual acceptance evidence.
- Environment tested (local, CI, staging or production).
- Known limitations, owner and next action.
- Date and reviewer who confirmed the status.

A passing build is not evidence that a business workflow is complete. A passing browser smoke test is not evidence that permissions, data persistence, learning quality or child-safety controls work in production.

## 8. Immediate next actions

1. Read and map the exact requirement statements in the ten source specifications and master project specification to the IDs in this register.
2. Expand the tests for learner journey, adaptive evidence rules, content delivery and role/data isolation.
3. Complete Firebase setup only when desktop access and project permissions are available; verify configuration before any migration.
4. Keep the question-bank migration in dry-run mode until authentication, Firestore rules, IAM, connectivity and rollback/recovery have been checked.
5. Keep all test data synthetic until required privacy and safeguarding approvals are obtained.

## 9. Explicitly out of scope for this baseline

This document does not certify legal compliance, MOE approval, production security, production deployment, real AI quality, database readiness, or readiness for real children. Those require separate evidence and qualified review.

---
**Maintenance rule:** Update this register whenever a requirement changes, code is added, a test passes/fails, an environment is configured, or a decision is approved. Never upgrade a status based only on code presence.

---

## 10. Evidence-led amendment — architecture and learning-evidence findings

**Assessment update:** 28 December 2026  
**Compared against:** Consolidated Project Specification v1.0 (Workspaces 00–10), repository main at the post-PR-14 baseline.  
**Purpose:** Record material mismatches and defects discovered after the initial repository-only baseline. These findings take precedence over any broader provisional wording above where they are more specific.

### 10.1 Architecture evolution — later Firebase implementation direction identified; formal reconciliation outstanding

| ID | Source requirement / later evidence | Repository and conversation evidence | Status | Priority | Required action |
|---|---|---|---|---|---|
| ARCH-GAP-001 | WS01 v1.0 (27 Dec 2026) records Cloudflare Workers + Hono, Supabase PostgreSQL/Auth/Storage and Cloudflare Pages as the approved baseline. | Subsequent project activity shows a material implementation direction change: on 27 Dec the user confirmed that the Google AI Studio-generated React/TypeScript/Firebase application was synced to the private GitHub repository and ran locally; on 28 Dec the user confirmed Firebase CLI/Google authentication, a Firebase project and Firestore database, and a successful read-only Firestore connectivity check. The current repository uses Firebase client/Admin SDKs, Firestore rules and indexes, and an Express/Node server. | **Implementation direction adopted in practice; architecture documentation not reconciled** | P0 | Treat Firebase as the current implementation target, not as an unapproved accidental substitution. Do not revert the working application to Supabase/Cloudflare on the basis of WS01 v1.0 alone. Prepare a controlled WS01 revision/decision record documenting the later implementation direction, rationale and consequences. Explicitly settle whether Firebase/Firestore replaces Supabase database/auth/storage and what hosting/API runtime is intended. Propagate the decision to WS05, WS08, WS09 and WS10. |

**Chronology and interpretation:** The 26 Dec zero-cost proposal preceded the 27 Dec approved WS01 v1.0 baseline. The 27 Dec Google AI Studio/Firebase application and 28 Dec Firebase project setup and Firestore connectivity are later implementation evidence. The user also directed the team to proceed with the Firestore question-bank migration after its dry-run; that is clear operational authorisation for the migration task, but the available record does not contain a single explicit, version-controlled statement that replaces every ARCH-003 to ARCH-005 choice. Therefore this is a documentation/governance reconciliation gap—not evidence that Firebase adoption was accidental or that the user must choose from scratch.

The current evidence establishes Firebase/Firestore as the active implementation direction. It does not yet establish whether the final hosting and API runtime are Firebase services, Cloudflare, or another arrangement. Do not deploy, migrate production data, or incur paid services until those boundaries, costs and security controls are documented.

### 10.2 Learning-evidence persistence mismatch

| ID | Source requirement | Repository evidence | Status | Priority | Required action |
|---|---|---|---|---|---|
| PERSIST-GAP-001 | WS01 §3.3 and WS02 §§4–7: preserve original learning events and objective-level evidence, including separate guided, independent, transfer and retention evidence, evidence groups, confidence and history. | src/lib/adaptiveEngine.ts calculates transfer/retention counters, evidence-group IDs, criteria, historical demonstration and state history. However, saveCloudProgressAndAttempt in src/lib/firestoreSync.ts writes only a subset of those fields. loadCloudProgressForProfile attempts to read several omitted fields and defaults them to zero/empty. The isValidObjectiveProgress schema and progress rules in firestore.rules also allow only a restricted subset. | **Partially implemented — persistence contract incomplete** | P0 | Reconcile the progress document schema, writer, reader and Firestore rules as one versioned contract. Add round-trip tests proving all required evidence survives save, reload and resume. Preserve immutable attempt/event records; do not silently overwrite history. |

**Risk:** If this current write/read path is used, evidence not included in the persisted progress document can be lost from the restored learning profile. In particular, transfer/retention counters and evidence-group metadata are not fully round-tripped by the reviewed implementation.

### 10.3 Mastery consistency criterion is calculated but not enforced

| ID | Source requirement | Repository evidence | Status | Priority | Required action |
|---|---|---|---|---|---|
| SLP-GAP-001 | WS02 v0.7 §4.5 requires sufficient evidence, independence, variety, coverage, consistency, appropriate transfer where relevant and no unresolved critical contradiction. | evaluateEvidenceCriteria in src/lib/adaptiveEngine.ts calculates consistencyMet, but the demonstrated_independently transition condition does not include criteria.consistencyMet. | **Partially implemented — acceptance condition missing** | P0 | Add explicit regression cases with mixed independent outcomes and ensure the mastery transition cannot occur while the required consistency criterion is unmet. Confirm any rule change against WS02 and preserve its qualitative, objective-specific approach; do not introduce universal numeric mastery thresholds. |

### 10.4 Student-facing copy exposes an internal learning-state label

| ID | Source requirement | Repository evidence | Status | Priority | Required action |
|---|---|---|---|---|---|
| UX-GAP-001 | WS02 and WS04 require internal learning-state labels and diagnostic states to remain separate from student-facing progress language. | studentFacingStateLabel in src/lib/adaptiveEngine.ts returns the exact internal state wording “Demonstrated independently” for that state, despite its comment stating that raw internal states must not be exposed. | **Partially implemented — copy/guardrail mismatch** | P1 | Replace with neutral, encouraging, age-appropriate progress language and add a test that no internal state names or confidence labels appear in student-facing UI. |

### 10.5 What current automated evidence does and does not establish

- The merged CI workflow verifies typecheck, the application verification suite, production build, and desktop/mobile workspace smoke tests.
- The repository includes Firebase Admin/authentication tests and security-isolation tests. The reviewed tests use injected verifiers, synthetic fixtures and in-memory question-bank adapters in important paths.
- These tests do not establish that the target Firebase project is connected, that production Firestore rules are deployed, that real cross-account isolation has been tested against the live service, or that cloud persistence is complete.
- A browser smoke test establishes that a workspace loads and basic browser interaction works; it does not establish the full learning lifecycle, safeguarding approval, production authorization, or durable cloud recovery.

### 10.6 Revised dependency order

1. Resolve the WS01 architecture conflict before any cloud deployment or database migration.
2. Reconcile the chosen backend/database architecture and define one authoritative persistence contract.
3. Correct and test evidence persistence, mastery consistency and student-facing state copy.
4. Complete requirement-to-code-to-test traceability against the controlling WS00–WS04 specifications and the registered WS05–WS10 requirements.
5. Only then proceed to environment configuration, integration testing and a controlled synthetic-data deployment.
6. Keep real children's data out of the system until privacy, security and safeguarding reviews and required approvals are complete.

**Decision status:** ARCH-GAP-001 is intentionally left open. No architecture replacement is approved by this amendment.
### 10.7 Cloud pause/resume does not preserve the complete learning session

| ID | Source requirement | Repository evidence | Status | Priority | Required action |
|---|---|---|---|---|---|
| SESSION-GAP-001 | WS04 UX-AC-007 and screen STU-11 require a learner to pause, leave and restore the last saved session state under the WS05 persistence contract. | LearningSession in src/types/domain.ts includes draftInput, hintsRevealed, diagnosticAnswers and startedAt. saveCloudLearningSession in src/lib/firestoreSync.ts persists only session identity, learner, type, objective, stage, status, currentIndex and updatedAt. The reviewed sync module has no corresponding loadCloudLearningSession function. App.tsx keeps paused sessions in local application state and calls the cloud save function for cloud learners. | **Partially implemented — cloud recovery incomplete** | P0 | Define and implement a complete, authorised session save/load contract. Preserve the minimum state needed to resume accurately, including answer draft and diagnostic progress where applicable. Add tests for browser refresh, interrupted connection, sign-in on another device, and ownership isolation. Do not claim cross-device resume until verified. |

**Risk:** A cloud pause record currently cannot, by itself, reconstruct all the state represented by the LearningSession type. Local browser storage may preserve a same-browser demo session, but that is not equivalent to durable cloud recovery or cross-device resume.

### 10.8 Implementation progress — learning integrity and cloud session recovery

**Assessment update:** 28 December 2026  
**Evidence:** PR #16 and PR #17 merged into `main`; automated CI passed on each exact PR head.

| ID | New implementation evidence | Updated assessment | Remaining limitation |
|---|---|---|---|
| PERSIST-GAP-001 | PR #16 expands cloud objective-progress writes/reads to include transfer and retention counters, evidence-group metadata, criteria, historical demonstration, review date and state history. Firestore source rules were expanded for these fields. | **Improved; still partially implemented and not live-verified.** | No live Firestore round-trip or deployed-rules test has been established. Confirm backward compatibility and every writer's schema. |
| SLP-GAP-001 | PR #16 adds `criteria.consistencyMet` to the independent-demonstration transition gate and adds a regression test for mixed independent evidence. | **Code-level fix implemented; CI verified.** | Broader longitudinal and contradiction scenarios still need coverage. |
| UX-GAP-001 | PR #16 changes the student-facing demonstrated state label to neutral wording and adds a regression test preventing the raw internal label from appearing. | **Code-level fix implemented; CI verified.** | Complete student-facing UI leakage audit remains. |
| SESSION-GAP-001 | PR #16 adds cloud session fields and an owner-checked single-session loader. PR #17 adds owner-scoped retrieval of paused sessions and connects it to sign-in bootstrap in the student app. | **Partially implemented; code-level CI verified.** | Diagnostic pause currently does not capture all draft/answer state or the exact task set. Live Firestore rules, save/load round-trip, refresh and cross-device recovery remain unverified. |
| B-003 | Session and progress persistence helpers are connected to application flows. | **Partially implemented; not live-verified.** | Firestore rules remain source-only and have not been deployed. No production data or production deployment. |

**Merged changes:**
- PR #16 — learning evidence integrity, expanded progress/session persistence fields, owner-checked session loading, Firestore source-rule updates, and regression tests.
- PR #17 — owner-scoped paused-session retrieval and student-workspace restoration after sign-in.

**Verification boundary:** Passing CI verifies the repository's automated checks, not live Firebase persistence, deployed Firestore rules, real cross-account isolation, or cross-device recovery. The application continues to use synthetic learner data for this work. No rules deployment, hosting deployment, paid service, or real-child-data migration was performed.

**Next implementation priority:** complete the diagnostic and lesson session snapshot contract, including exact question/task identity and in-progress input state; add deterministic save/restore tests; then run Firebase Emulator rules and persistence tests without deploying production rules.


## 10.9 Master development roadmap established

**Assessment update:** 28 December 2026  
**Roadmap:** `docs/MASTER_DEVELOPMENT_ROADMAP.md` — Version 1.0.

A controlling execution roadmap has been added without replacing Workspace 00 or specialist workspace authority. It restores product-outcome-led sequencing and explicitly maps the original 11-level learning hierarchy, 12 SLP dimensions, 8 objective-level states, four workspaces, architecture chronology, guardrails and release gates to implementation work.

**Execution control:**
- The current active slice is bounded completion of exact diagnostic/lesson session recovery.
- The next product priority is the complete synthetic student learning journey: learner context → diagnostic → provisional SLP → teaching/guided practice → independent verification → transfer → retention → objective-first next activity.
- Subsequent work is sequenced around SLP/adaptive assurance, content readiness, identity/persistence/role isolation, parent/reviewer/admin journeys, AI tutor quality, privacy/security/safeguarding, and only then hosting/release/operations and controlled pilot readiness.
- Every PR must identify its originating requirement, product capability, tests, safeguards and unverified boundaries.

**Architecture reconciliation:** The roadmap records Firebase/Firestore as the active working implementation direction following the later Google AI Studio/Firebase implementation and the product owner's 28 December instruction to proceed assuming approval. It does not claim that WS01 v1.0 has already been formally superseded. Hosting and API runtime remain unresolved; no production deployment, paid service, production rules deployment or real-child-data use is authorised.

The roadmap is a working execution baseline, not a claim that any additional capability has been implemented or verified.


## 10.10 Exact diagnostic and lesson session snapshot implementation

**Implementation branch:** `fix/exact-session-recovery`  
**Roadmap sequence:** Master Development Roadmap §7 Sequence 1  
**Status:** Code-level implementation merged in PR #20; exact-head Cloud CI passed on 28 December 2026.

| Area | Implementation added | Verification boundary |
|---|---|---|
| Diagnostic task identity | Save ordered question ID, immutable task-version ID, objective ID and broad/targeted stage for every selected task. Restore the exact sequence from published questions. | If any exact question/version is unavailable, show a safe fresh-activity path; do not substitute another question. |
| Diagnostic in-progress state | Save/restore current index, current input draft, retry count, uncertainty count, delivery timestamp, break prompt state and the session's completed-answer summary. | Previously submitted learning evidence continues through the existing attempt/progress persistence path; pause itself creates no evidence. |
| Lesson question identity | Save/restore the active question ID and task-version ID. Resume only when that exact published version can be retrieved. | Legacy practice-stage sessions without exact identity, or versions no longer available, fail safely instead of silently selecting a new question. |
| Lesson interaction state | Save/restore input draft, revealed safe hints, retries, submitted feedback state, exposed question IDs, variant-family history, formats and session counters. | Does not claim cross-device/live Firestore behaviour until rules and persistence are tested in an emulator or authorised test environment. |
| Cloud contract | Extend the shared LearningSession type and Firestore save/load/paused-session mapping with bounded snapshot fields. Extend source Firestore rules to allow and bound the new fields. | Firestore rules remain source-only and have not been deployed. No live writes or real learner data. |
| Regression tests | Added deterministic tests for ordered exact diagnostic restoration, task-version mismatch rejection and safe handling of legacy snapshots. | Exact-head Cloud CI run #30 passed typecheck, the application verification suite, frontend/server build, Chromium installation, and desktop/mobile workspace smoke tests. |

**Remaining work after this implementation slice:** live Firestore/emulator save-load and rules round-trip, refresh/cross-device verification, and compatibility review of all session writers remain outstanding. Source Firestore rules have not been deployed. The next product workstream is the complete synthetic student learning journey (Roadmap Sequence 2).


## 10.11 Student learning-journey browser acceptance and neutral skip correction

**Implementation:** PR #22 — merged 28 December 2026.  
**Exact-head verification:** Cloud CI run #45 passed on PR head `cf839537c920a1ed7d3ec5480fecea2c147564f9`.

| Capability | Evidence added | What this establishes | What remains unverified |
|---|---|---|---|
| Lesson entry and teaching | Browser test opens P1 Number Bonds to 10, completes the visual concept and worked example. | A real synthetic student UI path can enter a topic and move from visual teaching to a worked example. | Does not establish complete coverage across P1–P6 or every objective. |
| Exact lesson resume | Test enters the guided question draft, pauses, resumes and verifies the same question stem and draft value. | Same-browser local session restoration is verified for this synthetic lesson path. | Does not establish live Firestore save/load, refresh, sign-in restoration or cross-device recovery. |
| Learning-purpose progression | Test moves through guided, independent, transfer and retention stages, then reaches the summary. | Stage navigation and the session completion path are browser-verified for this objective. | Independent, transfer and retention use neutral skips in this test; this does not prove positive independent/transfer/retention evidence or SLP state transitions. |
| Neutral skip behaviour | PR #22 changes `QuestionRepository.evaluateSubmittedAnswer` so skip returns a verified neutral result before invoking the remote evaluator. A regression test confirms the evaluator is not called for a skip. | A remote answer-evaluator outage can no longer block a learner from skipping; skip remains distinct from incorrect evidence. | Live service integration and the full diagnostic-to-SLP journey remain separate tests. |
| CI | Typecheck, application verification suite, frontend/server build, Chromium setup and all desktop/mobile browser tests passed. | The repository test pipeline verifies this browser scenario on the exact merged PR head. | CI does not certify production readiness, real data safety or live cloud persistence. |

**Roadmap interpretation:** Sequence 1 has code-level session snapshot/restore and a browser-verified same-browser lesson resume path. It remains open for Firestore emulator/rules round-trip, ownership isolation against the test service, refresh and cross-device verification. Sequence 2 has its first browser-verified synthetic lesson path, but the full diagnostic → provisional SLP → objective-first adaptation → independent evidence → transfer → retention → updated SLP journey is not yet verified.

**Next product priority:** extend synthetic end-to-end verification to diagnostic completion, evidence recording, objective-level SLP updates, recommendation reasoning and the next activity. Use correct/incorrect outcomes only when the test can rely on the verified evaluator; use skips only to test neutral handling and navigation. Do not treat this journey test as proof of learning effectiveness.


## 10.12 Diagnostic-to-provisional-SLP-to-next-activity browser acceptance

**Implementation:** PR #24 — merged 28 December 2026.  
**Exact-head verification:** Cloud CI run #59 passed on PR head `d75bfaa812be1078516eb04ad0cf1d617b576247`.

| Area | Implementation / test evidence | Assessment |
|---|---|---|
| Diagnostic task sequence stability | DiagnosticFlow no longer replaces the active task list whenever parent progress changes. A diagnostic keeps its selected sequence stable until completion; a new diagnostic selects a fresh sequence on a new component/session. | Code-level fix implemented and browser-tested. |
| Diagnostic provenance | Diagnostic attempt `independenceFlag` now uses the evidence bundle's derived value, which is false for diagnostic mode. | Code-level fix implemented; browser test asserts every diagnostic attempt remains non-independent. |
| Diagnostic completion | Synthetic P3 learner completes the initial diagnostic using a deterministic Playwright-only evaluator fixture and the vetted static question catalogue. | Browser path verified; evaluator and question source are test fixtures, not live services. |
| Provisional SLP update | Test verifies diagnostic attempts are recorded, sampled objectives enter `evidence_gathering`, and `independentTotal` remains zero. | Verifies the app wiring for provisional diagnostic evidence; does not establish mastery. |
| Next activity | Test verifies the recommendation is “Continue” for an objective with diagnostic evidence and that Start activity opens that same objective. | Objective-first recommendation handoff verified for the synthetic P3 scenario. |
| CI | Typecheck, application verification, frontend/server build, Chromium setup, and desktop/mobile browser suite passed on the exact PR head. | Repository-level automated verification passed. |

**Additional defect corrected:** progress updates during a diagnostic previously changed the inputs used to recalculate `initialTasks`; an effect then replaced the active task list. The diagnostic now retains its initial sequence, preventing a mid-session reset or premature termination.

**Verification boundary:** This is a synthetic browser test with a deterministic evaluator fixture and static sample content. It does not establish production evaluator correctness, live Firebase persistence, cross-device recovery, or learning effectiveness.

**Next product priority:** verify positive guided, independent, transfer and retention evidence as distinct event types; confirm only sufficient independent evidence can satisfy the consistency/coverage criteria; verify transfer and retention are tracked separately; then verify the SLP and recommendation change after those events. Continue to treat diagnostic evidence as provisional and non-independent.


## 10.13 SLP contradiction handling and objective-first recommendation validation

**Implementation branch:** `fix/slp-contradiction-and-objective-priority`  
**Roadmap sequence:** Master Development Roadmap §7 Sequence 3  
**Status:** Merged in PR #30; exact-head CI passed. PR #30 established the engine contract and objective-first behaviour. The application wiring is implemented in PR #33 using opaque match indexes; no confidential misconception mapping is returned to the client.

| Area | Finding / change | Acceptance test |
|---|---|---|
| Misconception hypotheses | A correct independent answer previously removed the first stored misconception tag, even when the new task did not test that misconception. This could erase unresolved evidence without a valid re-check. The engine now accepts explicit resolution codes; current application/task metadata does not yet populate them. | An unrelated independent success must leave the hypothesis unresolved; only an explicitly identified re-check of that exact code may clear it. Wire reviewed task metadata to this field before relying on automatic resolution in a learner journey. |
| Objective-first adaptation | The recommendation scorer added a large fixed boost for objectives with any published question. That availability boost could outrank a higher-priority learner need and divert the learner to a different objective. | A target with an unresolved misconception remains the selected objective even when its question pool is empty and another objective has published content. The selected objective may return a content-unavailable fallback rather than silently switching objectives. |

**Safety and verification boundary:** Synthetic progress fixtures only. No real learner data, Firestore writes, rules deployment, production hosting or paid services. Passing tests will establish deterministic engine behaviour, not curriculum effectiveness or live question-bank readiness.


## 10.14 Wiring task-provenanced misconception re-checks into the learner journey

**Implementation branch:** `feat/wire-targeted-misconception-rechecks`  
**Roadmap sequence:** Master Development Roadmap §7 Sequence 3  
**Status:** Merged in PR #33; exact-head CI passed. The API returns only opaque indexes into caller-supplied candidate hypotheses, not the confidential task mapping.

| Area | Implementation | Acceptance / boundary |
|---|---|---|
| Task-to-misconception provenance | The server compares the learner's existing hypothesis candidates against the confidential question mapping only after a correct, non-skipped independent-check, transfer or retention evaluation. It returns bounded indexes into the submitted candidate list, never the confidential code list itself. | Client does not infer codes from the answer or expose them in student-facing copy. |
| SLP integration | Lesson attempt payload maps verified indexes back to the learner's existing hypotheses and passes only those matched codes into `updateObjectiveLearningState`; the engine still requires a correct unassisted independent attempt before clearing them. | Guided, hinted, incorrect, skipped, invalid and unavailable responses cannot clear hypotheses. Diagnostic responses cannot clear them. |
| Fallback behaviour | Static fallback evaluation returns no re-check codes because it has no separately verified confidential mapping. | A fallback task cannot silently clear a stored misconception. |
| Verification | Added a deterministic verification test for propagation and sanitisation of opaque match indexes; existing engine tests cover exact-code clearing and unrelated-success preservation. | CI must pass on the exact PR head. Server-backed live Firestore evaluation and real learner data remain untested and out of scope. |

**Follow-up:** PR #34 adds an isolated injected-store test of the actual server repository evaluator and a longitudinal SLP transition test. These tests verify the code contract; they do not replace a browser journey using real question-bank API semantics. Do not use real learner data or deploy production services.


## 10.15 Server-to-SLP re-check contract and longitudinal evidence validation

**Implementation branch:** `test/longitudinal-slp-recheck-journey`  
**Roadmap sequence:** Master Development Roadmap §7 Sequence 3  
**Status:** Merged in PR #34; exact-head CI run 52228427762 passed all steps.

| Area | Implementation | Acceptance / boundary |
|---|---|---|
| Server evaluation contract | Exercise `QuestionBankRepository.evaluateQuestionSubmission` with the static synthetic corpus behind an injected store. | Correct independent-check task returns only indexes for matching candidate hypotheses. Incorrect, skipped and guided-practice responses return no indexes. |
| Response privacy shape | Assert the result has no `resolvedMisconceptionCodes` field and only contains bounded indexes into the caller-provided candidate list. | This limits direct disclosure of task mappings. It is not a substitute for server-authoritative learner state or an authenticated per-learner evaluation policy; the endpoint remains a public deterministic evaluation route. |
| Longitudinal SLP journey | Synthetic progression: misconception observation → supported practice → matching independent re-check → transfer → retention. | Misconception clears only after the correct unassisted re-check; guided evidence does not count as independent; independent, transfer and retention counters remain separate; evidence groups remain distinct. |
| Verification boundary | Deterministic unit/integration-style checks using the static corpus and injected in-memory store. | No live Firestore, real learner data, production auth, live API deployment or learning-effectiveness claim. |

**Next product priority:** add a browser-level synthetic test that proves the evaluation response is carried from the API adapter through the lesson attempt and into the persisted learner progress, then test recommendation recalibration after the updated SLP. Keep privacy review of public candidate-code inputs and server-authoritative SLP updates visible as a security design gap.


## 10.16 Core product improvement roadmap and current execution baseline

**Roadmap:** `docs/PRODUCT_IMPROVEMENT_ROADMAP.md` — Version 1.0.  
**Master coordination:** `docs/MASTER_DEVELOPMENT_ROADMAP.md` — Version 1.3.  
**Assessment date:** 28 December 2026.

The new product roadmap prioritises five phases: adaptive learning loop; learning-model and question-bank quality; four-workspace completion; durable services/security; and AI/operations/pilot readiness. The immediate priority remains P0: prove the full browser-level chain from server evaluation to SLP update and subsequent recommendation recalibration.

| Area | Current evidence | Assessment | Next acceptance outcome |
|---|---|---|---|
| Server-provenanced misconception re-check | PR #33 wires bounded opaque match indexes through the question-bank adapter and LessonPlayer into SLP updates. PR #34 tests the actual server repository evaluator with an injected synthetic store and tests longitudinal SLP transitions. Exact-head CI run 52228427762 passed. | Implemented and server/engine contract tested; full browser propagation not yet verified. | Browser test proves a matching correct unassisted task clears only its mapped hypothesis; guided, hinted, incorrect, skipped and diagnostic paths do not. |
| Longitudinal evidence | PR #34 covers guided support, independent re-check, transfer, retention and distinct evidence groups. | Synthetic engine-level journey verified. | Browser-level journey and recommendation change after updated evidence. |
| Recommendation recalibration | Objective-first selection and misconception-aware scoring are covered by engine tests. | Partially verified. | Test that changed SLP selects the appropriate next objective and preserves curriculum/prerequisite priority; capture explainable rationale. |
| Session continuity | Exact local snapshot and same-browser resume paths are tested; cloud paused-session retrieval exists. | Partially implemented; live cloud round-trip not verified. | Firestore emulator/rules test for owner isolation and exact restore, including diagnostic answers/drafts and task identity. |
| Four workspaces | Desktop/mobile navigation smoke tests pass. | Navigation verified; complete parent/reviewer/admin workflows remain partial. | Role-specific synthetic browser journeys and access-boundary tests. |
| Architecture/security | Firebase is active implementation direction; historical WS01 baseline is preserved. Public candidate-code evaluation and client-authoritative progress remain security concerns. | Not production-ready. | Versioned architecture reconciliation, server-authoritative learner-state design, emulator/rules tests and independent review. |

**PR #34 verification:** Cloud CI run `52228427762` completed successfully on head `51acfd10f6b00c537fca52fa946f57b8a3ca1019`. All job steps passed, including Chromium installation and desktop/mobile browser smoke tests. PR #34 was merged as commit `c42d1525b459b50c1eba71f7a0407e323177f571`.

**Boundary:** all new evidence uses synthetic corpus/fixtures. CI does not establish live Firebase, deployed rules, production security, real learner effectiveness or pilot readiness.


## 10.17 Browser-level misconception-to-SLP propagation and recommendation recalibration

**Implementation:** PR #35 — merged 28 December 2026.  
**Merge commit:** `c0b7f63f9d2ba7f110584f6604935c187ef625d2`.  
**Exact-head CI:** run `52230182316` passed all steps.

| Area | Evidence | Assessment |
|---|---|---|
| API candidate propagation | Synthetic browser test confirms the current learner hypothesis is included in the evaluation request for guided and independent lesson attempts. | Browser-level client/API-boundary contract verified with a deterministic fixture. |
| Guided evidence guard | A correct guided response leaves the misconception hypothesis unresolved and does not increment independent evidence. | Browser-level synthetic verification passed. |
| Independent targeted re-check | A correct independent response with the matching opaque index clears the corresponding hypothesis; SLP contradiction criterion becomes clear. | Browser-level synthetic client-to-SLP propagation verified. The evaluator response is a Playwright fixture, not a live server request. |
| Recommendation recalibration | Engine test verifies the recommendation changes from misconception remediation to a transfer check after the matched hypothesis is resolved by an independent response. | Deterministic engine-level verification passed. A full browser assertion of the subsequent recommendation is still outstanding. |
| Architecture and roadmap | Added Product Improvement Roadmap v1.0 and Architecture Implementation Baseline; Master Development Roadmap v1.3 and this register updated. | Documentation baseline established; formal WS01 architecture addendum remains open. |

**Remaining security boundary:** the public deterministic evaluation endpoint still accepts caller-supplied candidate codes, and learner-state updates are not yet fully server-authoritative. Opaque indexes and browser tests do not resolve these issues. No real learner data or production services were used.


## 10.19 Reviewer/Admin workspace verification completed

**PR #41 — merged 28 December 2026.** Exact-head CI passed all steps, including typecheck, application verification, frontend/server build, Chromium installation and desktop/mobile browser tests.

- Reviewer: official source registry, lifecycle review form, author/approver governance messaging, no-MOE-approval-claim safeguard, synthetic review acknowledgement and Question Bank Control Centre navigation.
- Admin: no-self-rating, simulated-AI disclosure and no-MOE-validation disclaimer defaults; RBAC, governance audit and AI provenance views; requirements traceability and answer-leak / safety pre-screen guardrail navigation.

**Boundary:** browser coverage verifies synthetic UI behaviour only. It does not prove backend-enforced role access, author/approver separation, immutable audit storage or live safety efficacy.

## 10.20 Fail-closed question publication policy (PR #43 in progress)

- Student delivery now requires explicit `quarantineStatus: none`; missing metadata fails closed.
- Deterministic tests cover published/active status, explicit quarantine state, quarantined question IDs and legacy aliases, human-review distinction and lifecycle-to-publication mapping.
- Static catalogue inventory contains explicit quarantine status on all 487 question records.
- Exact-head CI pending.

**Boundary:** no production publication changes or live data writes. This is an application policy and test improvement, not a replacement for server-side access controls or Firestore rules.


## 10.23 Private-beta feedback capture (PR #47 in progress)

- Adds a header entry point available across workspaces.
- Captures bounded category, screen, summary, reproduction steps, expected result and actual result.
- Warns testers not to include real children's or other personal information.
- Generates a report locally; nothing is automatically transmitted or persisted.
- Browser test covers report preparation and non-submission disclosure.

**Boundary:** this is a manual feedback handoff, not a hosted ticketing or feedback backend. A build/version identifier and a secure central feedback service remain future work if needed.


## 10.24 Friend tester guide (PR #48 in progress)

- Adds a controlled private-beta guide for invited adult testers.
- Covers first impressions, Student, Parent, Reviewer and Admin workspace checks, reliability and structured feedback.
- Explicitly limits testing to synthetic data and prohibits entering real child or other sensitive information.
- Explains known simulation, curriculum, SLP and cloud-security limitations.
- Does not create test accounts, publish a staging link or authorise external access.


## 10.26 Firestore publication and cloud session guards (PR #51 in progress)

- Student reads of public question records require explicit `quarantineStatus: none` for both document get and list.
- Cloud session restoration validates session type, stage and lifecycle status combinations.
- Invalid or cross-type session records are ignored rather than used to reconstruct UI state.
- Static regression assertions cover Firestore publication and session-stage restrictions.

**Boundary:** these are source and static-test improvements. Firestore Emulator tests, live authorization verification and approved rules deployment remain mandatory before friend testing against shared Firebase resources.


## 10.30 Firebase environment isolation guard (PR #58 in progress)

- Client Firebase config supports explicit development/staging/production selection.
- Staging/production builds require complete explicit client config and cannot reuse the repository's development project ID.
- Environment variables are documented as public client configuration; server credentials remain server-side.
- Unit tests cover development fallback, separate staging config and invalid/incomplete config.

**Boundary:** no staging Firebase project or credentials have been provisioned, no OAuth domains have been changed, and no rules have been deployed. Emulator authorization tests and isolated staging validation remain release blockers.


---

## Current GitHub checkpoint — 28 December 2026

This checkpoint is additive and does not erase earlier gap history.

### Newly evidenced / improved (merged)

- **Question-bank coverage and adaptive recommendation proof — PR #67 merged.** Evidence improves visibility of available question-bank coverage and recommendation behaviour for synthetic friend-testing scenarios. It does not prove full curriculum coverage, content correctness across all grades or real-world learning effectiveness.
- **Firestore Emulator security regression tests — PR #61 merged.** Checked-in Firestore rules have automated emulator-backed regression coverage. This does not prove production Firebase configuration, server-side role enforcement, guardian relationship correctness or full route-level authorization.

### Still open / not yet accepted as completed

- **PR #69 — Firebase staging/production configuration hardening:** open; exact-head CI not verified in the latest status response.
- **PR #66 — verified sign-in for answer evaluation:** open; exact-head CI not verified in the latest status response.
- **PR #40 — question publication contract tests:** open; exact-head CI not verified in the latest status response.

### Priority gaps remain

1. Server-authoritative learner evidence and SLP state transitions, including task provenance and protection against client-asserted misconception resolution.
2. Complete route-level authentication, role and learner/guardian ownership enforcement with negative cross-user tests.
3. Exact cloud session restoration, idempotency and recovery under auth expiry/network interruption.
4. Question-bank coverage and quality by grade, pathway, objective and pedagogical purpose, with human review and quarantine safeguards.
5. Isolated staging environment and operational release controls; no production deployment or real learner data.
6. Independent privacy, security, safeguarding and curriculum/content review before real-child use.

**Evidence rule:** PR open ≠ implemented on main; merged ≠ deployed; CI ≠ production assurance; synthetic test pass ≠ learning efficacy. No production readiness claim is made here.


---

## Family MVP readiness gap — 28 December 2026

**Decision:** a one-learner family MVP is a reasonable next milestone, but current GitHub evidence does not support declaring it ready for daughter-facing hosted use.

| Area | Evidence at checkpoint | Remaining gap |
|---|---|---|
| Core adaptive product | Multiple adaptive/diagnostic changes exist; PR #25 and #31 Cloud CI passed but remain open; #32 remains open | Reconcile and merge branches; verify the full visible learner journey on main |
| Authentication | PR #66 Cloud CI passed | Separate Phase 5 Reviewer/Admin workflow failed; PR remains open; verify every learner API read/write and ownership check |
| Firebase environment | PR #69 proposes fail-closed staging/production configuration | Cloud CI failed; no isolated family/staging project evidenced |
| Content publication | PR #40 adds direct publication tests | Cloud CI failed; diagnose; confirm student delivery is fail-closed |
| Hosting | Current `firebase.json` defines Firestore only | No checked-in Firebase Hosting target or verified hosted staging URL; backend runtime/deployment path unresolved |
| Operations | CI pipeline exists | No evidenced deployed build, rollback test, backup/recovery proof or owner runbook for family use |
| Child privacy | Synthetic test controls and prior guardrails exist | Minimise learner data and verify account/guardian ownership before real learner records |

The immediate path is not to build every Workspace 00–10 capability. It is to close the above blockers for a tightly scoped one-learner release, while preserving the full product vision and keeping broader friend testing gated.


## 6. CI blocker evidence — 28 December 2026

Verified from GitHub Actions job logs: (1) PR #69: browser diagnostic journey cannot locate the skip action for one format; test now attempts the unambiguous single generic input first (commit 536f685418c5f4da27457dbfea202696e7b47e33); (2) PR #66: tests still expect anonymous answer evaluation to succeed despite the new verified-sign-in requirement; tests need alignment, not weaker authentication; (3) PR #40: invalid test fixture value `quarantined` corrected to `quarantined_hint_leak` (commit f56a4b47c5e86977b1050389a9c125f66ace2c2e). Exact-head CI pending. Hosted family MVP remains gated.


---

## 10.31 Engineering checkpoint — 28 December 2026, 15:05 SGT

This additive checkpoint refreshes the current state from GitHub. It supersedes older status statements above where they conflict, while retaining the historical record.

| Work item | Current evidence | Remaining gap |
|---|---|---|
| PR #25 prerequisite-aware recommendation bridge | Head `4a5dbab754738aae1d16c9a4f6dc73121785585e`; Cloud CI run 52223082578 passed | GitHub reports mergeable=false. Reconcile branch/base conflict and rerun exact-head CI. |
| PR #32 roadmap/gap-register update | Head `32fbbf5b67c52b7792dcb1b01d3c3fdda84df7db`; Cloud CI run 52226963540 passed | PR reports mergeable=false and its snapshot is stale relative to later main changes. Reconcile or supersede. |
| PR #40 publication safety contract | Head `14821a079c97efe0d2b2fe83b1d9c3261fdf6c33`; fail-closed policy and deterministic tests are in the PR diff | No Actions run or combined status entry observed for this exact head. CI verification remains pending. |
| PR #66 authenticated evaluation | Head `242756048ff5f6a162e5320fb1ddfa3ef2da82ea`; server requires verified auth; client sends Bearer token; stale anonymous-test expectations corrected | No Actions run or combined status entry observed for this exact head. CI verification remains pending. |

### Updated priority gaps

1. Reconcile the open PR branches against current main without force-overwriting unrelated work.
2. Obtain exact-head CI for publication safety and authenticated evaluation before merging.
3. Verify the CI-only anonymous evaluator fixture flag cannot enter staging or production build configuration.
4. Continue integrated SLP/recommendation validation, exact cloud session recovery, and server-authoritative learner evidence.
5. Keep isolated hosting, Firebase environment, secrets, backups, privacy and safeguarding as release blockers.

**Evidence boundary:** PR #25/#32 CI success is tied to the recorded heads and does not resolve merge conflicts. Absence of a workflow run for #40/#66 is not a pass. Merged code is not deployed code; synthetic CI does not prove curriculum efficacy or production security.


**Follow-up (28 December 2026, 15:10 SGT):** PR #25 was updated with current-main versions of its two touched files plus the prerequisite bridge changes and regression test. Head is now `43df677d8ebf17ca7f8fdb40f4f004ce368df381`; mergeability remains false and no exact-head Cloud CI run is visible. This remains open and unverified. PR #40 and #66 likewise have no exact-head Actions run observed. The Cloud CI workflow declares pull-request and main-push triggers plus workflow_dispatch; no manual-dispatch connector action is available in this session.


---

## 10.32 Question-bank coverage gap — 28 December 2026

The product owner requires at least 20 distinct eligible questions per official topic at each of the three bands (foundational/Basic, standard/Medium, stretch/Expert). The current syllabus catalogue contains 92 topics, so the minimum is 5,520 questions.

Verified current baseline from `src/data/curriculumCatalog.ts`: 43 published, active, non-quarantined questions across 11 official topic IDs (12 foundational, 22 standard, 9 stretch). No topic meets the new minimum in all three bands; 81 official topic IDs currently have no eligible mapped questions. The full per-topic table and authoring/validation rules are in `docs/QUESTION_BANK_COVERAGE_AND_EXPANSION_PLAN.md`. The gap report is `scripts/report-question-bank-topic-coverage.ts`.

This is a content-coverage blocker for broad curriculum testing. Do not present the 43-question catalogue as broad syllabus coverage. Build and validate one official topic at a time; do not auto-publish unreviewed AI-generated content. Preserve separate guided-practice, independent-check, transfer and retention evidence purposes.


## Question-bank target correction — 28 December 2026

The product owner clarified that the minimum is **20 questions for each required purpose**, not 20 split across purposes. The four pools are guided practice, independent competency check, transfer/application and retention check. Each pool must contain 20 distinct eligible questions for every microtopic at each of the 10 internal difficulty levels (1–10). This is **80 per microtopic per internal level**, or **800 per microtopic**. Students continue to see only Basic/Medium/Expert; internal levels remain hidden and evidence-calibrated.

The prior researched working taxonomy was 132 granular Mathematics entries (128 MOE-aligned, 3 textbook-supported extensions, 1 enrichment candidate). On that planning taxonomy the full target is **105,600 questions** (102,400 MOE-aligned; 2,400 extensions; 800 enrichment). This is not a claim that the 132-entry taxonomy is currently present as a canonical repository dataset. Main currently has 92 official MOE topic records and 43 eligible static questions across 11 official topic IDs. All 43 lack the explicit 1–10 difficultyLevel field and therefore cannot be credited to a calibrated level/purpose cell. No topic is certified complete under the clarified rule.

The detailed plan is `docs/QUESTION_BANK_COVERAGE_AND_EXPANSION_PLAN.md`; the topic/outcome × 10-level × 4-purpose coverage report is `scripts/report-question-bank-topic-coverage.ts`. The taxonomy reconstruction, research source registry, microtopic IDs, and actual question authoring remain open content work. Do not count one item in multiple purpose pools, promote near-duplicates, or publish unreviewed generated content.


## Question-bank taxonomy implementation follow-up — 28 December 2026

Correction to the prior note: the 132-entry researched taxonomy was already committed in `src/data/mathTopicCatalog.ts` (128 MOE-aligned, 3 textbook-supported extensions, 1 enrichment candidate). A missing P5 Standard remaining-fraction/unit-method microtopic has now been added as a fourth textbook-supported extension, taking the working taxonomy to 133 entries. The clarified requirement is 20 questions in each of four purpose pools at each of ten internal levels (800 per microtopic; 106,400 total across 133 entries). Question records now carry `microTopicId`, and retrieval/delivery preserve it. The current 43 questions are mapped across 12 microtopics and remain a very small seed. Legacy difficulty levels are mechanically derived from the nine-axis vector and need editorial re-calibration. The 133-entry coverage report is `scripts/report-question-bank-topic-coverage.ts`.


**Question-bank content progress — 28 December 2026:** 80 original P1 Number Bonds Level 1 items are now in draft review (20 per purpose). They are not published and do not count toward the eligible bank. Draft validation tooling is in place; full content coverage remains a major gap.


**Content build update — 28 December 2026:** The first microtopic, P1 Number Bonds and Part-Whole Relationships, now has 480 unpublished draft questions across internal Levels 1–6 (20 per purpose per level). Manual batch checks found no exact prompt duplicates, missing hints, evaluator mismatches or direct numeric answer cues in guided/transfer hints. This is not human approval and none of the drafts count as published eligible questions. Levels 7–10 remain open; other 132 microtopics have not yet received equivalent draft coverage.


## 10.33 P1 question-bank authoring checkpoint — 28 December 2026, 16:25 SGT


Seven P1 Number and Algebra microtopics now have complete first-pass draft files for internal levels 1–10: counting, tens and ones, number names, comparing/ordering, sequences, ordinal position and number bonds. Repository inventory confirms 70 files × 80 questions = **5,600 unpublished draft questions**, with 20 items in each of guided practice, independent check, transfer and retention per level.

This is not a content-quality pass or a release approval. The published eligible catalogue remains 43 items. The full Bun draft validator has not been executed in a repository runtime; cross-file semantic duplicates, mathematical correctness, distractor quality, curriculum and pathway alignment, meaningful 10-level progression, hint leakage/usefulness and human review remain open. The sequence bank in particular requires a difficulty-progression audit because the initial generator reuses the 0–100 number space across levels. See the exact per-microtopic status and quality gates in `docs/QUESTION_BANK_COVERAGE_AND_EXPANSION_PLAN.md`.

Next action is quality assurance and improvement of these first seven microtopics before broadening the authored scope. Draft count must never be presented as approved or student-safe coverage.


## 10.34 P1 addition-concept content update — 28 December 2026, 16:40 SGT


P1 `sg-math-p1-add-concept` now has 800 unpublished draft questions across ten internal levels and four separate purposes. The subtopic design was researched against MOE P1 outcomes 2.1–2.2 and cross-checked against publisher contents and an NIE teaching reference; MOE remains the only curriculum authority. A focused structural/arithmetic pass after revising repeated prompt frames found no exact normalized prompt duplicates within any level and no keyed equation arithmetic, numeric evaluator or option-label errors. This does not establish semantic uniqueness or human curriculum approval. Total first-pass draft corpus: 6,400 across eight P1 microtopics. Published/eligible question count remains 43.


## 10.35 P1 subtraction-concept content update — 28 December 2026, 17:05 SGT


P1 `sg-math-p1-sub-concept` now has 800 unpublished drafts across ten internal levels and four purposes. The research-led task taxonomy separates take-away, missing-part, comparison and backward number-line representations under MOE P1 Whole Numbers outcomes 2.1–2.3. Focused deterministic checks found no exact normalized prompt duplicates within each level and no numeric arithmetic, comparison-key, option-label or evaluator errors. Human curriculum/math/hint review and the repository Bun validator remain outstanding. Cumulative first-pass P1 corpus: 7,200 draft questions across nine microtopics; published/eligible count remains 43.


## 10.36 P1 mental-calculation content update — 28 December 2026, 17:30 SGT


P1 mental addition and mental subtraction each now have 800 unpublished drafts across ten levels and four purposes. The addition pool covers count-on, known facts, make-ten, doubles/near-doubles and three one-digit addends. The subtraction pool covers count-back, count-up, bridge-through-ten, related addition facts and missing-number equations. Focused deterministic checks found 80 unique normalized prompts per level, correct arithmetic/evaluator agreement and correct difficulty bands. The repository Bun validator and human curriculum/math/hint review remain open. Total first-pass P1 draft corpus: 8,800 across 11 microtopics; eligible published count remains 43.


## 10.37 P1 within-100 operations and taxonomy update — 28 December 2026, 18:00 SGT


P1 `sg-math-p1-addsub-100` now has 800 unpublished drafts across ten levels and four purposes, with focused deterministic checks passing for per-level counts, unique normalized prompts, arithmetic/evaluator agreement and difficulty-band mapping. Research follows MOE outcomes 2.5–2.6 and uses publisher/IXL topic maps only as secondary granularity aids.

Taxonomy refinement separated MOE outcome 2.7 mental calculation with a two-digit number and ones/tens into new microtopic `sg-math-p1-mental-2digit`; its question bank is still open. Working taxonomy now has 134 entries (129 MOE-aligned, 4 extensions, 1 enrichment), with a dynamic 107,200-slot estimate. First-pass P1 corpus is 9,600 unpublished drafts across 12 microtopics. The Bun validator, human review and publication approval remain open; eligible published count remains 43.


## 10.38 P1 mental two-digit and multiplication content update — 28 December 2026, 18:20 SGT


P1 mental two-digit calculation (`sg-math-p1-mental-2digit`) and multiplication as equal groups (`sg-math-p1-mult-groups`) each now have 800 unpublished drafts across ten levels and four purposes. The first is aligned to MOE outcome 2.7; the second to 3.1–3.3. Focused checks found 80 unique normalized prompts per level, correct arithmetic/evaluator agreement, no-renaming compliance and multiplication products within 40. Human review and the repository Bun validator remain open. Cumulative P1 draft corpus: 11,200 across 14 microtopics/140 level files. Taxonomy: 134 entries, dynamic 107,200-slot estimate. Eligible published count remains 43.


## 10.39 P1 division concept content update — 28 December 2026, 18:45 SGT


P1 `sg-math-p1-div-share` now has 800 unpublished drafts across ten levels and four purposes. Scope separates equal sharing, grouping into equal-sized sets, pictorial interpretation and multiplication checks, with totals within 20 and no remainders in this introductory pool. Focused checks found unique normalized prompts per level and correct answer/evaluator/option keys. The repository Bun validator and human review remain outstanding. Cumulative P1 draft corpus: 12,000 across 15 microtopics/150 files; eligible published count remains 43.


## 10.40 P6-first content priority and fraction division batch — 28 December 2026, 19:05 SGT


The user has prioritised P6 Standard and Foundation before lower-primary continuation. Current MOE October 2025 syllabus applies to P6 from 2026. Platform taxonomy has 23 official-syllabus-aligned P6 microtopics (14 Standard, 9 Foundation); target is 800 per microtopic = 18,400 drafts. One is complete: `p6s-fraction-division`, 800 unpublished drafts. Focused checks passed for 80 per level, 20 per purpose, unique prompts, deterministic answers/evaluators, reciprocal-choice keys and proper-fraction operand scope. Full Bun validation, semantic duplicate review and independent curriculum/mathematics/hint review remain gaps. Full P6 coverage map: `docs/P6_QUESTION_BANK_RESEARCH_AND_COVERAGE_MAP.md`. Cross-grade draft count 13,200; eligible published count remains 43.


## 10.41 P6 Standard ratios, percentages and algebra draft completion — 28 December 2026, 20:10 SGT


Six additional P6 Standard microtopics now each have 800 unpublished drafts: ratio notation/equivalence, ratio sharing, ratio relationships, reverse percentage, percentage change and algebra unknowns. Together with fraction division, 7/23 P6 microtopics are complete (5,600); 16 remain. Focused validation passed for all level files and topic-specific deterministic checks. Full repository validation, cross-topic semantic duplicate review, educator curriculum/mathematics review and hint-leak review remain open. P6 coverage map: `docs/P6_QUESTION_BANK_RESEARCH_AND_COVERAGE_MAP.md`. All-grade draft count is 18,000; eligible published count remains 43.


## 10.42 Automated question publication pipeline — 28 December 2026

Product-owner decision: per-question manual review is not feasible. Replace manual approval as a routine publication gate with automatic publication for questions that pass deterministic/canonical automated validation; quarantine failures and ambiguous cases. Implement canonical conversion from question-authoring-draft-v1, objective/syllabus mapping, evaluator smoke tests, hint-leak/safety/scope checks, duplicate detection, public/confidential separation and coverage reconciliation. A status flip is not publication. Existing student delivery remains fail-closed. 5,600 P6 generated items remain authoring sources; published eligible catalogue remains 43. No live Firestore write or public release is authorised.

## 10.43 P5–P6 question-bank coverage baseline — 28 December 2026

Taxonomy-derived official target: P5 33 microtopics × 800 = 26,400; P6 23 microtopics × 800 = 18,400; combined 44,800. P6 now has 6,400 source drafts across eight completed Standard microtopics; 15 microtopics (12,000) remain. P5 curriculum seed lessons exist, but no P5 comprehensive authoring batches were found in the expected draft-bank locations checked; P5 26,400-question production remains open. Current published/eligible student-delivery count remains 43. Canonical conversion, automated validation/publication, exact/semantic duplicate checks, hint/safety checks and CI evidence are required before release. No blanket status flips or live database writes.

 
## Integrated bug and release-gap review — 29 December 2026

| Area | Finding | Status | Next action |
|---|---|---|---|
| Cloud browser infrastructure | Chromium was absent from the shared cloud test workflow; local installation did not help ChatGPT/AI Studio. | Fixed on PR #70; earlier exact-head run installed Chromium and passed desktop/mobile smoke tests. | Keep GitHub Actions as the shared browser runner; verify latest exact head. |
| Draft prompt uniqueness | Purpose labels were counted as distinct even though they are stripped before student delivery. | Fixed in validator and P6 Standard authoring data on PR #70. | Retain the normalized learner-facing stem gate for all future banks. |
| P6 Standard content | Eight of fourteen Standard microtopics now have 800 questions each. | Implemented; earlier exact-head validation passed 6,400/6,400, 0 blocked. | Six Standard and nine Foundation microtopics remain. |
| Client/server objective parity | Eight generated P6 Standard objectives were client-visible but absent from server curriculum lookup. | Fixed on PR #70; generated metadata is written to both catalogs. | Keep the parity test and regenerate before tests/build. |
| Cross-account learner state | Role/workspace and cloud profiles/sessions could survive an account transition or stale async load. | Fixed on PR #70 with UID filtering and transition-generation checks. | Retain regression tests; complete server-side ownership matrix. |
| Workspace navigation | Signed-in non-privileged users could navigate to Reviewer/Admin surfaces. | Fixed on PR #70; navigation is role-filtered. | Verify all roles end-to-end after staging provisioning. |
| Answer evaluation auth | Staging/production evaluation endpoint lacked verified identity enforcement. | Fixed in current PR #70 branch; local dev remains anonymous for synthetic testing. | Verify latest exact-head auth tests and production config. |
| Bootstrap admin rules | Firestore rules hard-code one admin email while server uses environment configuration. | Open security gap. | Replace with server-provisioned admin marker/custom claim and test in emulator. |
| Firestore delivery | 6,400 questions are generated into static fallback; no live Firestore migration has occurred. | Open. | Run migration dry-run, then emulator/staging round-trip; no live write without approval. |
| Client bundle performance | Static P6 question fallback increases the browser bundle and triggers a large-chunk warning. | Open. | Move to Firestore-backed paged delivery and/or split lazy-loaded question bundles. |
| P5/P6 curriculum coverage | Only eight P6 Standard microtopics are complete in PR #70. | Partial. | Complete six P6 Standard, nine P6 Foundation and P5 pathways. |
| P1 draft assurance | P1 draft corpus is not covered by PR #70's current `--scope=p5-p6` validator run. | Open. | Run full-corpus validator and resolve any duplicate/answer/hint issues. |
| Hosting and friend testing | No isolated staging deployment, public test URL or authorised friend pilot exists. | Open release blocker. | Resolve hosting/runtime, staging, privacy and safeguarding gates first. |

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
