# P6 Production Readiness Audit

**Assessment date:** 29 December 2026 (SGT)  
**Release scope:** Singapore MOE Primary Mathematics P6, Standard and Foundation pathways  
**Decision:** **NO-GO for production use or real learner data**  
**Priority:** P6 release readiness supersedes P5 authoring work until the P6 gates below are closed.

This audit distinguishes a passing development/CI build from a production-ready learning service. A question carrying `publicationStatus: published` in a generated static artifact is not evidence that the complete P6 syllabus is covered, that the artifact is safely hosted, or that production identity, persistence, privacy and operations are ready.

## 1. Verified current state

### P6 curriculum and question bank

The current curriculum catalog contains **14 official P6 Standard micro-topics and 9 official P6 Foundation micro-topics** (23 total). The generated P6 runtime bank currently covers only eight Standard micro-topics.

| Measure | Verified value |
|---|---:|
| P6 Standard official micro-topics in catalog | 14 |
| P6 Foundation official micro-topics in catalog | 9 |
| P6 Standard micro-topics in runtime bank | 8 |
| P6 Standard micro-topics without runtime questions | 6 |
| P6 Foundation micro-topics in runtime bank | 0 |
| P6 Foundation micro-topics without runtime questions | 9 |
| Current P6 runtime public questions | 6,400 |
| Current P6 runtime confidential evaluator records | 6,400 |
| Current public IDs / private IDs | 6,400 / 6,400, exact one-to-one match |
| Unique normalized learner-facing prompts | 6,400 |
| Published + active + non-quarantined runtime records | 6,400 |
| Records flagged for human review / quarantined | 0 / 0 |

The 6,400 existing records are P6 Standard only, with 800 per topic. Each topic has 200 questions in each of the four practice purposes: guided practice, independent check, transfer and retention check. Across the bank this is 1,600 per purpose. Formats are 3,520 single-choice, 2,080 numeric-input and 800 fraction-input.

**Important boundary:** these are generated server-side static runtime artifacts. They are not a live Firestore migration or a deployed production question bank. The CI Firestore tests run against a local emulator, not the live Firebase project.

### Existing automated verification

The latest main Cloud CI run is [#1302](https://github.com/somanig/adaptive-learning-platform/actions/runs/52503479144), on commit `f85eeef0b0567ffb2b943ed0ea81c7ef9864b52b`. It passed:
- TypeScript typecheck, 78 application verification tests and all TypeScript node:test suites.
- Production frontend and Node server build.
- Chromium installation and 15 desktop/mobile Playwright tests.
- 9 Firestore Rules Emulator tests.
- P5/P6 authoring-batch validation, covering the 6,400 legacy P6 source questions.

This is useful CI evidence, but it does not establish production hosting, live Firebase authorization, guardian access, real persistence, backup/restore, privacy compliance or full P6 coverage. The browser tests explicitly verify that P6 Foundation currently has zero published questions and handles that empty state.

### Internal difficulty calibration is not preserved

The source draft files carry `target.internalDifficultyLevel` (1–10) in their per-level batch metadata. The current generator flattens those batches, builds records without copying that level, then explicitly deletes `publicRecord.difficultyLevel`. The confidential record schema also has no exact source difficulty level. The API can derive a 1–10 number from the nine-axis difficulty mean, but that derived value is not the original authored/calibrated 1–10 level.

This means the current runtime bank does not preserve the source's exact 1–10 calibration. Restore and test this metadata server-side while keeping numeric levels out of student-facing UI.

## 2. Critical security finding — public repository contains confidential assessment material

The GitHub repository is public. The tracked file `server/data/generatedP6QuestionBank.private.json` contains canonical answers, correct-option flags, evaluator specifications, L4 hints, worked solutions and reviewer notes. The tracked authoring JSON files under `content/drafts/question-bank/` also contain answer/evaluator fields. These files are downloadable by anyone who can read the public repository.

The application bundle tests only prove that these values are not shipped in browser JavaScript or student HTTP responses. They do **not** make the GitHub repository files private.

**Release impact:** answer/evaluator confidentiality and assessment integrity are not satisfied while these files remain accessible in a public repository. Deleting the files from the latest tree alone does not remove them from prior public commits.

**Containment recommendation:** temporarily return the repository to private visibility until question authoring and evaluator data have been moved to a private data source and the public Git history has been safely scrubbed/reconciled. If the repository must remain public for free GitHub-hosted CI, separate the public application source from the private question/evaluator corpus and give the deployment runtime access through a least-privilege server-side credential. Do not put a decryption key or access token in source code, public artifacts, browser variables or chat.

No credential/API-key leak is asserted by this finding; the exposed material is educational answer/evaluator content. A full historical secret scan is still not evidenced.

## 3. Production release blockers

### P0 — Content coverage and correctness
- [ ] Complete the six missing P6 Standard micro-topics and all nine P6 Foundation micro-topics.
- [ ] Keep the Standard and Foundation cohorts/pathways isolated; do not silently substitute one pathway for the other.
- [ ] Preserve the agreed 1–10 internal difficulty calibration in generated/runtime records; keep student labels limited to Basic / Medium / Expert.
- [ ] Require all four purposes at every supported topic and difficulty cell, with sufficient variety and no duplicate/near-duplicate leakage.
- [ ] Run deterministic mathematical answer/evaluator checks, option-key checks, unit/rounding checks, hint-leak checks, prompt-quality checks and cross-topic duplicate checks.
- [ ] Produce a machine-readable P6 content audit with topic × pathway × level × purpose counts and explicit blocked/quarantined reasons.
- [ ] Reconcile legacy source folders and canonical taxonomy IDs with field-level parity before deleting, archiving or replacing any source records.
- [ ] Verify all 23 catalog topic mappings against the official October 2025 MOE syllabus; clearly label original AI-generated content as not MOE-authored or MOE-endorsed.

### P0 — Confidentiality, identity and learner data
- [ ] Contain public exposure of answer/evaluator data; move confidential source and runtime data out of the public repository and handle historical commits.
- [ ] Configure a dedicated staging Firebase project/database, distinct from the development project and future production project.
- [ ] Verify Firebase Admin credentials and server startup fail closed in the selected hosting environment.
- [ ] Verify email-verified sign-in, account lifecycle, trusted role provisioning and revocation using real staging identities.
- [ ] Verify student/guardian relationship and authorization model. Current rules primarily use a single `ownerId`; emulator tests do not prove a separate guardian account can be safely linked to a learner.
- [ ] Keep real learner profiles blocked until consent, guardian access, privacy notice, data minimisation, retention/deletion and incident procedures are implemented and reviewed.
- [ ] Confirm all learner state transitions are server-authoritative where needed; do not trust client-supplied progress, misconception or mastery assertions.

### P0 — Data integrity and live persistence
- [ ] Migrate P6 public records and confidential evaluator records into a non-production Firestore environment using separate collections and least-privilege server access.
- [ ] Prove idempotency, exact public/private record pairing, duplicate protection, rollback and restore from a known backup.
- [ ] Prove student/parent endpoints never return canonical answers, evaluator specs, correct flags, L4 material or reviewer notes.
- [ ] Test account switching, concurrent submissions, retries, interrupted writes, session resume and cross-device recovery against live staging Firebase.
- [ ] Deploy Firestore rules only to isolated staging after emulator tests and a separate rule review pass.

### P1 — Hosting, reliability and operations
- [ ] Select and document the supported production hosting/runtime for the Node server and static frontend; no production hosting deployment is currently evidenced.
- [ ] Add a reproducible staging deployment workflow, HTTPS custom origin, environment validation and deployment smoke tests.
- [ ] Ensure generated public and confidential runtime data are packaged/retrieved securely by the server; do not depend on public repository access for confidential data.
- [ ] Add request rate limits/abuse controls, operational metrics, error alerts and safe structured logs with learner data redaction.
- [ ] Test backup schedule, restore, rollback, deletion and incident response.
- [ ] Establish hard AI/provider usage limits and a zero-cost or explicit no-AI fallback. Disable AI-dependent features if no privacy-approved provider is configured.
- [ ] Add accessibility checks and adult-led usability review across student, parent, reviewer and admin workspaces.

## 4. Required production acceptance evidence

P6 can move from NO-GO only when all the following are attached to the release commit:
1. A complete P6 Standard + Foundation topic coverage report for all 23 official micro-topics.
2. Exact 1–10 level preservation and selection tests; no numeric internal level shown in student UI.
3. Full deterministic content validation with zero unexplained failures and explicit quarantine for ambiguous records.
4. Public/private question-data separation verified from a clean production build, HTTP responses, Git repository/history and live Firestore authorization.
5. Real staging sign-in, role, guardian/learner isolation and session persistence tests.
6. Successful staging deployment with HTTPS, health/readiness checks, alerts, backup and tested rollback/restore.
7. Privacy, consent, safeguarding, accessibility and operational sign-off appropriate to the intended learner audience.
8. Adult-led end-to-end P6 Standard and Foundation journeys with synthetic test accounts before any real learner data is enabled.

## 5. Execution order

1. Contain the public repository content exposure and define the private question-data store.
2. Fix and test the exact 1–10 difficulty metadata loss.
3. Complete the P6 content coverage map and generate missing Standard/ Foundation banks using the existing automated quality gates.
4. Run full P6 content and runtime parity validation.
5. Provision isolated staging Firebase and migrate the question bank with dry-run, idempotency and rollback evidence.
6. Complete identity, guardian, persistence, privacy and child-protection controls.
7. Deploy staging and run the full end-to-end acceptance suite.
8. Only after all evidence passes, consider production release. P5 authoring remains paused until P6 has reached this gate.

## 6. Status discipline

Use these labels consistently:
- **Implemented:** code or content exists in the repository.
- **CI-verified:** automated checks passed on an identified commit.
- **Emulator-verified:** Firestore rules passed against the local emulator.
- **Staging-verified:** the feature passed against isolated hosted staging services.
- **Production-deployed:** the identified release is live in the production environment.
- **Independently reviewed:** privacy/security/curriculum/safeguarding review evidence exists.

Do not equate generated `publicationStatus: published`, a successful build, or emulator tests with production deployment or production readiness.
