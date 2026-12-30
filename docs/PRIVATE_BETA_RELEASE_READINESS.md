# Private Beta Release Readiness Plan

**Product:** Adaptive Learning Platform  
**Date:** 28 December 2026  
**Status:** Active NO-GO release work plan — P6 production readiness is now the top priority (29 December 2026)  
**Target:** Invite-only friend testing with synthetic learner data  
**Release owner:** Product owner  
**Authority:** Complements `docs/PRODUCT_IMPROVEMENT_ROADMAP.md` and `docs/MASTER_DEVELOPMENT_ROADMAP.md`. It does not authorise production deployment, live data, or changes to Firebase.

## 1. Release objective

Prepare a dependable, shareable build that a small invited group can use to validate the product's core experience. The first external test is a **controlled private beta**, not a public launch and not a pilot with real children.

Friends must be able to:
- open the hosted application over HTTPS;
- create or use an approved test account and sign in;
- complete a synthetic learner journey;
- return to a paused journey where recovery is supported;
- understand what is demo/simulated and what is persisted;
- report a defect or confusing experience without sending sensitive learner information.

## 2. Non-negotiable release boundaries

- Use synthetic learner profiles and synthetic responses only.
- Do not collect real children's names, school identifiers, contact details, learning records, photos, voice or other personal information.
- Do not use real student/parent accounts or invite children as testers in this phase.
- Do not enable real learner-data ingestion, production analytics or third-party AI processing of personal data.
- Do not deploy Firestore rules, change Firebase data, migrate records, enable paid services or publish a public URL until the product owner explicitly approves the specific action.
- Keep test and production environments separate. If a separate Firebase project is not yet available, do not use the current project for friend testing until isolation is demonstrated and approved.
- Label simulated AI, synthetic content and unverified curriculum references clearly.

## 3. Release gates

### Gate A — Product journey and usability (P0)

**Required**
- [ ] New test user can sign in and land in the correct workspace.
- [ ] Student journey works from diagnostic to provisional SLP and next recommendation.
- [ ] Guided practice, independent verification, transfer and retention remain distinct.
- [ ] A targeted misconception re-check updates only the matching hypothesis.
- [ ] The next recommendation and rationale reflect the updated SLP.
- [ ] Parent workspace shows evidence-aware summaries without exposing internal SLP labels.
- [ ] Reviewer and Admin journeys are navigable and their controls have clear role boundaries.
- [ ] Empty, loading, error, retry and unavailable-evaluator states are understandable.
- [ ] Mobile and desktop layouts pass browser checks.
- [ ] No student self-rating, peer ranking, unsupported MOE endorsement or misleading mastery verdict.

**Current evidence**
- Student learning journey and targeted re-check have synthetic browser/engine coverage in merged PRs #24, #27, #28, #30, #33, #34 and #35.
- Parent workspace browser journey merged in PR #37.
- Reviewer/Admin workspace browser journeys merged in PR #41.
- Question-bank coverage snapshot is in PR #45; exact-head CI must pass before merge.
- Remaining: full browser assertion that a changed SLP leads to a changed visible recommendation/rationale; comprehensive manual usability pass with non-developer testers.

### Gate B — Identity, roles and data isolation (P0)

**Required**
- [ ] Authentication is configured for the chosen test environment.
- [ ] Role assignment is server-authoritative; client-supplied roles/personas cannot grant privilege.
- [ ] Student/parent accounts cannot read another learner's records.
- [ ] Reviewer/Admin access is denied unless explicitly assigned by an authorised administrator.
- [ ] Reviewer and author/approver responsibilities are separated where required.
- [ ] Test-account lifecycle, access revocation and account deletion are documented and tested.
- [ ] No bootstrap administrator identity or environment secret is accidentally exposed in client bundles.
- [ ] Server endpoints validate identity, role, ownership, payload size and request rate.

**Current evidence and gaps**
- Server-side Firebase token verification and role resolution exist in code.
- Firestore source rules include owner, verified-user, reviewer and admin predicates.
- The rules still need emulator-backed positive and negative tests, including cross-user reads/writes and role escalation attempts.
- Source-level rules have not been deployed. CI passing does not establish live access control.
- The bootstrap admin email and role-provisioning path require an explicit environment/operations review before external access.

### Gate C — Data and publication integrity (P0)

**Required**
- [ ] Public question records contain no answer keys, evaluator specifications, hidden solutions or reviewer notes.
- [ ] Student delivery requires published, active and explicitly non-quarantined status.
- [ ] Missing or unknown publication metadata fails closed.
- [ ] Reviewer-only and admin-only collections remain inaccessible to ordinary accounts.
- [ ] Duplicate submissions, retries and interrupted writes do not corrupt learner state.
- [ ] Backups, restore procedure and retention/deletion policy are defined before any real learner data.

**Current evidence and gaps**
- PR #43 merged: application publication eligibility fails closed when quarantine metadata is missing.
- PR #46 in progress: align Firestore public-question get/list rules with the same explicit quarantine requirement.
- Static rule assertions are a regression guard only. Firestore Emulator authorization tests remain required.
- No live question-bank migration or rules deployment is authorised.

### Gate D — Reliability and operations (P1)

**Required**
- [ ] Session restoration preserves learner, objective, exact task identity, stage, answers/drafts, hints and progress.
- [ ] Network interruption, expired authentication, server timeout and evaluator unavailability have safe recovery paths.
- [ ] Server health/readiness checks do not reveal secrets or sensitive configuration.
- [ ] Structured logs use request IDs and redact tokens, personal data and learner answers.
- [ ] Rate limits and abuse protection cover authentication-dependent and AI/evaluation endpoints.
- [ ] Environment variables and secrets are stored in the hosting provider's secret manager.
- [ ] Monitoring, error alerting, backup and rollback are tested.
- [ ] A staging release can be redeployed reproducibly from a tagged commit.

**Current evidence and gaps**
- Server has request logging, central error handling, CORS allowlisting and Firebase Admin configuration validation.
- Cloud session persistence exists but exact cross-device restoration and live round-trip behaviour are not yet verified.
- Hosting provider, domain, monitoring and backup arrangements have not been selected or approved.
- No production deployment has occurred.

### Gate E — Friend-testing experience (P1)

**Required**
- [ ] Invite-only access with a clear test purpose and duration.
- [ ] A short start guide explains the synthetic demo and known limitations.
- [ ] Test scenarios cover Student, Parent, Reviewer and Admin without granting friends privileged production roles.
- [ ] In-app feedback form records category, screen, steps, expected result and actual result; it must warn users not to enter personal data.
- [ ] Issue reports include app version/build ID and non-sensitive diagnostic context only.
- [ ] Feedback can be triaged into bug, usability, content, learning-quality and feature-request categories.
- [ ] A test-data reset path is available.

**Suggested friend test sequence**
1. Open the invite link and sign in with an assigned test account.
2. Complete one synthetic student learning journey.
3. Pause and resume a session where supported.
4. Review the parent summary using a separate synthetic parent account.
5. Submit feedback on clarity, navigation, errors and perceived usefulness.
6. Do not enter personal or real student information.

## 4. Delivery sequence

| Sequence | Work | Exit evidence |
|---|---|---|
| 1 | Finish PR #45 and merge only after exact-head CI passes. | Coverage snapshot typecheck, build, unit and browser tests pass. |
| 2 | Finish PR #46 and add emulator-backed Firestore rule tests. | Positive and negative authorization cases pass in emulator. |
| 3 | Close remaining adaptive journey gaps. | Browser test proves SLP change affects next visible recommendation and rationale. |
| 4 | Complete session recovery and API reliability. | Interrupted, expired-auth and duplicate-submit tests pass. |
| 5 | Complete role/ownership audit and security review. | Role matrix and cross-user denial tests pass. |
| 6 | Prepare isolated staging environment and deployment runbook. | Reproducible HTTPS staging build, secrets and rollback verified. |
| 7 | Add friend-testing onboarding and feedback capture. | Invite-only test accounts and synthetic test guide ready. |
| 8 | Product owner release review. | Explicit approval for a time-boxed private beta. |

## 5. Release decision checklist

The product is **not friend-test ready** until Gates A–C pass and the controlled staging environment is verified. Gates D–E must be sufficiently complete to prevent data loss and make testing useful. The release owner must explicitly approve the test scope, environment and invited cohort.

The product is **not production-ready for real children** until independent privacy, security, safeguarding, content and operational reviews are completed and the required legal/organisational obligations are confirmed.

## 6. Current next engineering actions

1. Fix and merge the Question Bank Control Centre coverage snapshot after exact-head CI passes.
2. Merge the Firestore quarantine-rule correction only after exact-head CI passes.
3. Add Firestore Emulator tests for default-deny, owner isolation, role boundaries, public question eligibility, confidential question denial and immutable audit records.
4. Add an end-to-end visible recommendation recalibration test.
5. Complete exact session restoration and retry/idempotency behaviour.
6. Add the friend feedback and test-account onboarding experience.
7. Prepare a staging deployment runbook, without deploying until the environment and permissions are approved.

**Status discipline:** distinguish implemented, CI-verified, emulator-verified, deployed and independently reviewed. Never describe a feature as production-ready solely because it compiles or passes synthetic tests.


**Additional session integrity correction (PR #46):** Firestore session writes now accept only the documented lesson/diagnostic stage values, rather than any arbitrary short string. A static security regression assertion covers this allowlist. This reduces malformed-state risk but does not replace emulator tests or exact restoration tests.


**Client restoration guard (PR #46):** the client now ignores cloud sessions whose type, stage and status are not a recognised combination. Diagnostic sessions can restore only diagnostic stages; lesson sessions can restore only lesson stages. Pure validation tests cover valid and invalid combinations. This is a defensive guard, not proof of cross-device Firestore persistence.


## Feedback build traceability

The local feedback report now includes `VITE_BUILD_ID` when configured and the explicit fallback `not supplied by this build` when absent. The identifier is diagnostic metadata only; it is not a secret and does not transmit feedback. The browser test checks that the field is present in the prepared report. Set a unique build ID in the staging build pipeline before inviting testers.


## Firestore Emulator security suite

A dedicated Firestore Emulator test suite exercises the checked-in rules without connecting to the configured Firebase project or changing remote data. It seeds synthetic records with rules disabled inside the emulator, then tests unauthenticated denial, owner isolation for learner/progress/session records, prevention of client-side role escalation, published/active/non-quarantined public question access, constrained public list queries, reviewer-only confidential access and client immutability of question-bank records.

Cloud CI installs the emulator test tooling temporarily, starts only the local Firestore Emulator under a demo project ID, and runs the suite. This is an automated rules regression check; it does not deploy rules, prove production Firebase configuration, or replace a separate review of role assignment and server endpoint authorization.


**CI build isolation:** CI now uses a clearly named dummy staging Firebase configuration for production-mode Vite builds. It does not connect to or create a Firebase project. This keeps automated build/browser verification separate from the development project and any future real staging project.


---

## 9. GitHub status refresh — 28 December 2026

This section updates earlier sequencing references to PRs #45/#46, which are no longer the current open work items.

### Current open PRs relevant to release gates

- **PR #69 — Firebase staging/production configuration hardening:** open. Adds explicit isolated environment configuration and fail-closed server startup checks. Not yet treated as merged or release evidence.
- **PR #66 — verified sign-in for answer evaluation:** open. Requires Firebase authentication for the evaluation endpoint and carries the ID token to the server. Review the CI-only browser-fixture bypass and ensure it cannot be enabled for staging/production.
- **PR #40 — question publication contract tests:** open. Strengthens regression coverage for publication, active state, quarantine and lifecycle mapping.

The observed combined status responses for these PR heads contained no status entries. Exact-head CI is therefore **not verified by this checkpoint**. Refresh Actions runs/checks and record the actual result before merging.

### Merged evidence to retain with limitations

- PR #61 added Firestore Emulator security regression tests. This is automated checked-in-rules evidence, not production Firebase certification.
- PR #67 added question-bank coverage and adaptive recommendation proof for friend testing. This is synthetic coverage evidence, not proof of complete Singapore MOE curriculum coverage or validated learning outcomes.
- PR #69's intended configuration isolation and PR #66's intended authentication boundary remain pending until merged and verified.

### Release decision

The application is **not yet approved for friend testing** solely on the basis of these PRs. Friend testing requires an approved isolated staging environment, verified account/role boundaries, reviewed synthetic content, reliable session handling, privacy/safeguarding controls, usable feedback capture and explicit release-owner approval. Until then, tester guidance remains preparatory only. Do not invite children or collect real learner information.


---

## 10. Family MVP readiness decision — 28 December 2026

### Intended first use

The immediate target is a single known learner (family use), with a preference for an isolated hosted environment from day one. A local laptop deployment is a fallback for owner-only testing, not the preferred learner environment. This is a limited family MVP, not a public launch or a general friend beta.

### Current repository evidence

- The current `main` head has a successful Cloud CI run for the latest documentation-only commit. This confirms that the documentation change passed the configured CI pipeline; it is not a fresh end-to-end application release certification.
- PR #66 (verified sign-in for answer evaluation) is still open. Its Cloud CI run passed, while a separate Phase 5 Reviewer/Admin validation workflow failed. The failure must be triaged before relying on the branch.
- PR #69 (staging/production Firebase configuration hardening) is still open and its Cloud CI run failed. Do not merge or deploy it until the failure is diagnosed and exact-head checks pass.
- PR #40 (question-publication contract tests) is still open and its Cloud CI run failed. Diagnose and fix before merge.
- PRs #31 and #25 have successful Cloud CI runs but remain open; PR #32 is also open. The adaptive-learning evidence and diagnostic separation work therefore still needs integration/merge reconciliation.
- The checked-in `firebase.json` currently configures Firestore only; it contains no Firebase Hosting target. The repository has no verified hosted staging URL or deployment evidence in this checkpoint.
- The checked-in `.env.example` still identifies the existing development Firebase project/database. No separate staging project has been verified. Do not use the development project as the family learner's hosted data environment.
- The current Firebase configuration and CI evidence do not establish that production hosting, server-side secrets, Admin credentials, account provisioning or backup/recovery are ready.

### Decision

**Not approved yet for daughter-facing use tonight on a hosted URL.** The repository has meaningful product functionality and automated checks, but a safe, isolated, repeatable deployment target has not been demonstrated. A laptop-only local run may be used for owner-controlled synthetic testing after a clean build, but should not be treated as the preferred environment for a child account or real learner record until authentication, access boundaries and data handling are verified.

### Minimum family-MVP go/no-go gates

1. **Isolated environment:** provision a separate Firebase project/database for family MVP; no production or shared development data. Configure an explicit staging/family environment and verify client/server project IDs match.
2. **Authentication:** verified sign-in required for all learner-specific reads/writes and answer evaluation. No anonymous access to learner data; no client-controlled role escalation.
3. **Data minimisation:** create one dedicated learner account/profile with only necessary school/grade/subject context. Do not put a child's full name, school identifiers, contact details or other sensitive details in logs, analytics or feedback.
4. **Content and marking:** run representative question/answer checks for the selected grade and topics; manually review the content the learner will encounter. Quarantined/unreviewed items must not reach the learner.
5. **Core journey:** prove onboarding/learner selection, diagnostic sampling, instruction, guided practice, independent check, feedback, progress update, pause/resume and recovery on the actual target environment.
6. **Operational basics:** HTTPS hosting, secrets held server-side, owner-controlled admin access, tested rollback, basic backup/export and an obvious way to disable learner access if something goes wrong.
7. **Parent oversight:** parent/guardian can inspect the learner's progress and remove/disable the account; the child is not asked to self-rate mastery.
8. **Release owner check:** explicitly verify the actual URL, account, environment and tested build before first use.

### Fastest route to the preferred hosted MVP

1. Resolve PR #69 CI failure and PR #66's separate Phase 5 workflow failure; resolve PR #40 CI failure. Merge only after exact-head checks pass.
2. Reconcile and merge the adaptive-learning PRs #25, #31 and #32 after reviewing current main conflicts and tests.
3. Add a dedicated hosting/deployment configuration and documented one-command staging deploy. Firebase Hosting alone is insufficient if the backend needs a separately hosted server; select a compatible managed runtime and keep secrets server-side.
4. Provision the isolated family Firebase project/database and server runtime identity; deploy rules only after emulator and environment verification.
5. Run the full browser journey against the deployed URL, then permit the one learner account.

**Do not shortcut isolation by pointing a hosted child-facing build at the repository's existing development Firebase project.** Local laptop mode remains a fallback for synthetic owner testing, not a reason to skip the same authentication and data-minimisation checks.


## 11. CI failure diagnosis and remediation — 28 December 2026

The failed workflow logs were retrieved and inspected (rather than inferred from red status alone):

- **PR #69 browser smoke test:** typecheck, application verification and production build passed; 10 of 11 browser tests passed. The remaining diagnostic-to-SLP journey timed out while seeking the neutral skip action for a question format for which the test had not tried the single generic input. A test-only fallback was added for the unambiguous single-input case on branch `feat/private-beta-server-env-final2`, commit `536f685418c5f4da27457dbfea202696e7b47e33`. This is a test correction, not proof of a fixed learner-facing defect; exact-head CI is pending.
- **PR #66 verified evaluation:** the failure is a contract mismatch in security tests after the branch made answer evaluation require a verified sign-in. Existing tests still expected an anonymous evaluation to succeed and expected an unauthenticated adapter to report `endpoint_unavailable` rather than `auth_required`. The implementation must not be weakened to satisfy stale tests. Test correction remains outstanding; no merge approval.
- **PR #40 publication safety:** typecheck failure came from a test fixture using unsupported quarantine value `quarantined`; the actual enum uses explicit states such as `quarantined_hint_leak`. Updated the fixture on branch `test/question-publication-safety-contract`, commit `f56a4b47c5e86977b1050389a9c125f66ace2c2e`. CI has not yet appeared for that commit at the time of this checkpoint.

**Release rule:** no failed PR is merged on the strength of a guessed fix. Recheck exact-head CI, inspect the full learning journey, and preserve verified-auth and fail-closed publication behaviour.


---

## 12. Latest engineering status refresh — 28 December 2026, 15:05 SGT

This section supersedes earlier PR-status statements where they conflict; prior entries remain as historical checkpoints.

- **PR #25:** latest head `4a5dbab754738aae1d16c9a4f6dc73121785585e`; Cloud CI run 52223082578 passed. GitHub still reports a merge conflict/non-mergeable state. Prerequisite-aware recommendation code is not yet integrated into main.
- **PR #32:** latest head `32fbbf5b67c52b7792dcb1b01d3c3fdda84df7db`; Cloud CI run 52226963540 passed. It is non-mergeable and its documentation snapshot is stale relative to later main changes.
- **PR #40:** latest head `14821a079c97efe0d2b2fe83b1d9c3261fdf6c33`; no Actions run or combined status entry was returned for this exact head. Treat CI as pending, not passed.
- **PR #66:** latest head `242756048ff5f6a162e5320fb1ddfa3ef2da82ea`; the stale security-test expectations have been corrected on the branch while preserving verified authentication. No Actions run or combined status entry was returned for this exact head. Treat CI as pending, not passed.
- **PR #31 and #69:** merged in the earlier checkpoint. Their merge does not establish a deployed or friend-test-ready environment.

### Immediate release-readiness consequence

The latest PR status does not change the existing no-go decision. There is still no verified isolated hosted staging/family URL, no evidenced hosting/API runtime deployment, and no release-owner approval. Do not invite children or use real learner data. The next engineering work is to reconcile #25, diagnose absent Actions runs for #40/#66, obtain exact-head CI, and update this readiness record again after verified merges.


## 13. Question-bank coverage requirement — 28 December 2026

The product owner requires at least 20 unique eligible questions for every official syllabus topic at each of foundational, standard and stretch difficulty. The 92-topic syllabus catalogue therefore requires a minimum of 5,520 questions. The verified current catalogue contains 43 eligible published questions across 11 official topic IDs (12 foundational, 22 standard and 9 stretch). No topic meets the full 20-per-band minimum. This is a material limitation for broad friend testing and must be made visible in the release scope; the current bank supports only a narrow curated demonstration, not broad MOE syllabus coverage.

The topic-by-topic target, baseline and quality gates are documented in `docs/QUESTION_BANK_COVERAGE_AND_EXPANSION_PLAN.md`. The coverage-report script is `scripts/report-question-bank-topic-coverage.ts`. The script has been committed but has not yet been executed in a repository runtime; the baseline above was calculated directly from the committed catalogue contents. Do not describe the new reporting script as runtime-tested, and do not publish unreviewed generated questions.


## 14. Corrected comprehensive question-bank target — 28 December 2026

The question-bank minimum is 20 unique questions in **each** of four pools (guided practice, independent check, transfer, retention) for every microtopic at every internal difficulty level 1–10. That is 80 per microtopic per level, 800 per microtopic. The earlier three student-facing labels (Basic/Medium/Expert) remain display groupings only; they do not replace internal 1–10 calibration.

The previously researched 132-entry working taxonomy (128 MOE-aligned, 3 textbook-supported, 1 enrichment) implies 105,600 questions. However, that expanded taxonomy is not yet present as a canonical repository dataset. The current repository has 92 official MOE topic records and 43 eligible static questions across 11 official topic IDs. All 43 lack explicit 1–10 difficulty calibration, so none is credited to a level/purpose cell. The current bank is not ready for comprehensive curriculum testing. See `docs/QUESTION_BANK_COVERAGE_AND_EXPANSION_PLAN.md` for the corrected requirement and `scripts/report-question-bank-topic-coverage.ts` for coverage reporting.


## Question-bank taxonomy and corrected scale — 28 December 2026 follow-up

The 132-entry researched taxonomy was already source-controlled in `src/data/mathTopicCatalog.ts` (128 MOE-aligned, 3 textbook-supported extensions, 1 enrichment candidate). A distinct P5 Standard remaining-fraction/unit-method microtopic was subsequently added after reviewing the current question stems, taking the working taxonomy to 133 entries (128 MOE-aligned, 4 textbook-supported extensions, 1 enrichment candidate). The requirement is 20 unique questions in each of four purposes at each of ten internal difficulty levels: 800 per microtopic, or 106,400 across 133 entries. `microTopicId` is now carried by question records and retrieval/delivery. The current 43-question bank is still a small seed across 12 microtopics, not broad coverage. Legacy 1–10 levels are mechanically derived from the existing difficulty vector and require editorial re-calibration. The coverage report is `scripts/report-question-bank-topic-coverage.ts`.


## 15. Question-bank authoring progress — 28 December 2026

An initial batch of 80 original draft questions has been added for P1 Number Bonds at internal difficulty level 1, with 20 each for guided practice, independent check, transfer and retention. The questions remain unpublished and require curriculum, mathematical and hint-leak review. They do not count toward the published eligible bank. A dedicated draft validator and Cloud CI step have been added. This is an authoring milestone only; it does not change the no-go status for broad curriculum testing or hosted family release.


## 16. P1 Number Bonds authoring checkpoint — 28 December 2026

480 original draft questions now exist for the P1 Number Bonds microtopic across internal Levels 1–6, with 20 each in guided practice, independent check, transfer and retention at every level. Cross-batch manual checks covered exact prompt duplicates, hint completeness, evaluator consistency and direct answer cues. These checks do not replace independent curriculum or mathematical review. All 480 remain unpublished drafts and do not increase the 43-question eligible catalogue count. Levels 7–10 remain to be authored. Broad curriculum testing remains gated by the much larger 133-microtopic target.


## 17. Question-bank content checkpoint — 28 December 2026, 16:25 SGT


The repository now contains 5,600 first-pass draft questions across seven P1 Mathematics microtopics (70 level files; 80 questions per file; 20 per each of four purposes). Exact microtopic inventory and the QA limitations are recorded in `docs/QUESTION_BANK_COVERAGE_AND_EXPANSION_PLAN.md`.

All 5,600 remain unpublished drafts requiring review. They do not change the published/eligible static catalogue baseline of 43 and must not be served to children. Repository file retrieval confirmed the expected files and purpose counts, but the Bun draft validator has not yet been executed in a repository runtime. Mathematical correctness, duplicate/near-duplicate detection, curriculum fit, difficulty progression, hint safety and human approval are not yet established. The sequence bank needs a specific level-calibration review. This checkpoint does not alter the private-beta no-go decision or the need for a safe isolated hosted environment and full end-to-end release checks.


## 18. P1 addition-concept batch update — 28 December 2026, 16:40 SGT


An additional 800 unpublished draft questions have been authored for P1 addition concepts (joining, adding-on, story/equation matching and forward number-line movement), bringing the first-pass P1 corpus to 6,400 across eight microtopics. The batch passed a focused deterministic prompt/arithmetic/evaluator/choice/hint-structure check after revision. It has not passed the repository Bun validator, independent mathematical/curriculum review or publication approval. It does not change the 43-question published/eligible baseline and is not cleared for child delivery.


## 19. P1 subtraction-concept batch update — 28 December 2026, 17:05 SGT


A further 800 unpublished draft questions have been authored for P1 subtraction concepts (take-away, missing-part, comparison and backward number-line movement), bringing the first-pass P1 corpus to 7,200 across nine microtopics. The batch passed focused deterministic checks for prompt uniqueness within each level, arithmetic, comparison answer keys, option uniqueness and evaluator consistency. The repository Bun validator, independent human curriculum/mathematics review and publication approval remain outstanding. The published/eligible baseline remains 43; these drafts are not cleared for student delivery and do not alter the private-beta no-go decision.


## 20. P1 mental-calculation batch update — 28 December 2026, 17:30 SGT


Added 1,600 unpublished P1 drafts across mental addition and mental subtraction within 20. Focused deterministic checks passed for per-level/purpose counts, unique normalized prompts, numeric arithmetic/evaluator agreement and correct difficulty bands. The repository Bun validator, independent human review and publication approval remain outstanding. The total first-pass P1 corpus is 8,800 drafts across 11 microtopics; the 43-question published/eligible baseline is unchanged. These drafts are not cleared for child delivery.


## 21. P1 within-100 operations and taxonomy update — 28 December 2026, 18:00 SGT


A further 800 unpublished draft questions have been added for P1 two-digit addition/subtraction within 100. Focused deterministic checks passed for counts, prompt uniqueness within each level, arithmetic/evaluator agreement and difficulty bands. The working taxonomy has also been refined to separate the mental two-digit calculation outcome (MOE 2.7) into `sg-math-p1-mental-2digit`; that new topic is not yet authored. The taxonomy now has 134 entries and a dynamic 107,200-slot planning estimate. First-pass P1 corpus is 9,600 drafts across 12 microtopics. The 43-question published/eligible baseline is unchanged; all drafts remain unavailable for child delivery pending validator, independent review and approval.


## 22. P1 mental two-digit and multiplication content update — 28 December 2026, 18:20 SGT


Added 1,600 unpublished P1 drafts for mental two-digit calculation and multiplication as equal groups. Focused deterministic checks passed for per-level/purpose counts, unique normalized prompts, arithmetic/evaluator agreement, no-renaming compliance and multiplication products within 40. The P1 draft corpus is now 11,200 across 14 microtopics and 140 level files. The taxonomy has 134 entries with a dynamic 107,200-slot estimate. The 43-question published/eligible baseline is unchanged. Repository Bun validation, semantic near-duplicate review, independent human curriculum/mathematics review and publication approval remain outstanding. All drafts remain unavailable for student delivery; private beta remains no-go.


## 23. P1 division concepts batch update — 28 December 2026, 18:45 SGT


Added 800 unpublished P1 division concept drafts for equal sharing and grouping within 20. Focused deterministic checks passed for per-level/purpose counts, unique normalized prompts, answer/evaluator consistency and multiplication-check option keys. Repository Bun validation, semantic review and independent human approval remain outstanding. The P1 draft corpus is now 12,000 across 15 microtopics/150 level files; the 43-question published/eligible baseline is unchanged. No draft content is cleared for student delivery.


## 24. P6-first content checkpoint — 28 December 2026, 19:05 SGT


P6 is now the priority before lower-primary question authoring. The 23 official-syllabus-aligned P6 taxonomy microtopics (14 Standard, 9 Foundation) have an 18,400-draft target at 800 per microtopic. One microtopic, P6 Standard fraction division, has 800 unpublished drafts. Focused deterministic checks passed; full repository validation, schema integration, semantic duplicate review, independent teacher/curriculum/hint review and publication approval remain outstanding. P6 drafts are not eligible for student delivery. Cross-grade draft count: 13,200; published/eligible catalogue remains 43. Private beta remains no-go until release and content safety gates pass.


## 25. P6 content checkpoint — 28 December 2026, 20:10 SGT


P6 now has 5,600 unpublished drafts across seven of 23 official-syllabus-aligned microtopics. Six newly completed P6 Standard banks cover ratio notation/equivalence, ratio sharing, ratio relationships, reverse percentage, percentage change and algebra unknowns (800 each). Focused deterministic validation passed. The remaining 16 P6 microtopics, repository validation/schema integration, semantic duplicate review, independent educator review and content approval remain outstanding. Cross-grade draft count is 18,000; eligible published baseline remains 43. No draft bank is cleared for student delivery; private beta remains no-go.


## 26. Automated question publication policy — 28 December 2026

Manual question-by-question review is not feasible at the required scale and is not a routine publication prerequisite. The content pipeline must automatically convert, validate and publish passing questions; quarantine failures or ambiguous cases. Required checks include canonical schema compatibility, exact objective/MOE mapping, deterministic answer/evaluator consistency, hint-leak and child-safety checks, scope validation, duplicate detection, and public/confidential data separation. Student delivery remains fail-closed.

The current 5,600 P6 generated questions are authoring-format source batches, not runtime records; changing their publicationStatus field would not publish them. Eligible catalogue remains 43. The canonical converter, integration tests, migration dry-run and end-to-end delivery verification are still required. No live Firestore write, production deployment or real learner-data use is authorised by this policy.

## 27. P5–P6 question-bank readiness — 28 December 2026

P6 has 6,400 authoring-format drafts across eight of 23 official microtopics; 15 remain. P5 has 33 official microtopics with a target of 26,400 questions, but comprehensive per-microtopic authoring batches have not yet been found/produced. Combined official P5–P6 target is 44,800. Existing curriculum lesson seeds do not count as completed question banks. Published/eligible student-delivery count remains 43. The canonical converter, automated validation and publication gates, semantic duplicate checks, child-safety/hint checks, migration dry-run and end-to-end verification remain release blockers. No draft source JSON is student-deliverable.

 
## Updated release assessment — 29 December 2026

**Historical checkpoint:** the PR #70 status below is superseded by the merged main-branch state recorded in the 29 December P6 production readiness audit.

### Verified progress

- GitHub Actions has installed Chromium and executed desktop/mobile Playwright workspace smoke tests.
- Firestore Rules Emulator regression tests passed 8/8 on the earlier fully verified PR #70 head.
- P6 Standard content: 80 files / 6,400 questions validated; generator reported 6,400 eligible public records and 0 blocked on that earlier head.
- Client/server curriculum parity, production answer-evaluation authentication, account-switch isolation and role-filtered workspace navigation have been implemented on the current PR branch; latest exact-head verification is pending.

### Release blockers

1. Merge PR #70 only after exact-head CI, Phase 3A/3D and Phase 5/security tests pass.
2. Provision isolated staging Firebase resources and server-side credentials; verify the configured project/database and environment boundaries.
3. Migrate question records to Firestore in a non-production environment and verify public/confidential separation, idempotency, rollback and authorization. Current generated static records are not a substitute for this migration.
4. Replace hard-coded bootstrap-admin email in Firestore rules with server-provisioned admin marker/custom claim and verify role assignment.
5. Complete route-by-route authentication, learner/guardian ownership, reviewer/admin separation and cross-user negative tests.
6. Complete the full student learning loop, session refresh/cross-device recovery, parent journey and reviewer/admin audit workflows.
7. Complete privacy/consent, retention/deletion, safeguarding, accessibility, incident response, support and cost-limit reviews.
8. Confirm the production AI provider/fallback and monitoring, or explicitly disable AI-dependent features for the pilot.
9. Produce a controlled test environment and adult-led test instructions. No invitation or public registration link exists yet.

Use synthetic learner fixtures only until all gates are passed. Do not enter real child data, do not deploy production Firestore rules, and do not describe the app as MOE-approved or production-ready.

## 2026-12-29: verified answer-evaluation boundary

The deterministic answer-evaluation endpoint requires Firebase authentication and verified email in every environment. The browser client sends its Firebase ID token as a Bearer token and fails closed when no token is available. Anonymous evaluation is allowed only when the explicit `VITE_E2E_ALLOW_ANONYMOUS_EVALUATION` CI fixture flag is set; it is not enabled merely because the app is running in development. This does not certify the remaining identity, role-provisioning, learner-ownership, privacy or deployment controls.


## 2026-12-29: latest exact-head verification and release decision

**Current decision remains NO-GO for real learner data, public launch, or unsupervised child testing.** Main commit `0d7996c293c452cd81da0887ddb11162d8284f93`, Cloud CI run `52448669879`, passed:

- TypeScript typecheck and all 63 application verification checks.
- Production frontend and Node server build.
- All TypeScript `tests/*.test.ts` suites.
- 15/15 Chromium Playwright tests on desktop/mobile, running the built Node server via `npm run start` on port 3000. Coverage includes P5 Standard and P6 Standard delivery, L0-L3-only public hints, diagnostic-to-SLP flow, session recovery, targeted misconception re-checks, parent, reviewer and administrator journeys.
- Firestore Rules emulator tests: 9/9.
- P5/P6 draft validator: 80 files / 6,400 questions. These are the eight legacy P6 Standard microtopics; they are not evidence of a P5 draft corpus.

The strict all-scope validator was separately executed on the same 240-file / 19,200-question repository snapshot and failed on 2,787 duplicate learner-facing prompts across 861 groups in P1. No guard was weakened and no duplicate records were deleted. The eight legacy P6 folders (6,400 records) still have no canonical comparison counterparts, so zero-loss parity counts cannot be claimed. The separate AI Studio 560-file / 44,800-question corpus and canonical publisher remain unsynced to this GitHub repository.

The large P6 public and confidential question banks are now server-only JSON (`server/data/generatedP6QuestionBank.public.json`, 16,953,535 bytes; `server/data/generatedP6QuestionBank.private.json`, 18,544,901 bytes). The browser bundle no longer imports the 18 MB question-bank TypeScript monolith. Standard `dev`, `build`, `lint` and `test` commands no longer regenerate P6 data; generation is explicit and the runtime artifacts are refreshed by the dedicated workflow. The latest measured browser JavaScript is 1,690.86 kB (422.68 kB gzip), versus the prior 18,643.40 kB (1,050.42 kB gzip).

Remaining release blockers include P1 source-level duplicate repair and all-scope validation, reconciliation of the missing canonical AI Studio corpus/publisher, field-by-field legacy P6 comparison, missing P2-P4/P5 Foundation coverage, isolated staging Firebase Admin credentials and role provisioning, verified guardian/learner ownership, consent/privacy and retention/deletion controls, backup/restore, incident response, monitoring/cost ceilings, and independent child-safety review. No live Firestore writes, rules deployments or production hosting deployments were performed.


## 30 December 2026 — current release decision and evidence

This is the latest release decision and supersedes earlier “current” figures above. Historical records remain for audit history.

**Decision: NO-GO for real learner data, student onboarding, unsupervised child testing or public launch.**

Verified:
- Main `05821c90e6bdd69a3272fa227306714aca0af9e6`; main Cloud CI [#52675620356](https://github.com/somanig/adaptive-learning-platform/actions/runs/52675620356) passed all configured checks.
- Desktop/mobile Playwright and Firestore rules emulator tests passed in that run.
- P6 generator emits 1,600 runtime records across 8 topics, 16–20 per internal level. This is not full 23-topic coverage and not human approval.
- Draft validator passed 230 files / 8,800 P5–P6 draft questions.
- Live Cloudflare D1: 23 topic records, zero released topics, 8,800 declared questions. No student content is released from D1.
- Time Travel information is available, but a backup/restore drill is not complete.
- The public repository contains canonical answer/evaluator content in tracked source/draft artifacts; private content isolation is a mandatory blocker.
- No governed Cloudflare deployment workflow exists. No production deployment or D1 migration has been performed.

Still required: private question-bank storage and history cleanup; guardian identity/ownership and consent; role provisioning; retention/deletion; safe D1 backup and restore; migration rehearsal and schema compatibility; account-wide rate-limit namespace verification; staging deployment and version provenance; monitoring, rollback and incident response; accessibility and independent child-safety/content review. Use synthetic fixtures only until every gate has evidence.
