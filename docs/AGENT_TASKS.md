# Agent task board

This file is the one place where tasks for other agents are set. Freebuff owns it and is the only writer of task instructions.

## How it works

- Freebuff writes the tasks, checks finished work against them, fixes or merges it, and then writes the next task.
- Other agents (ChatGPT, Claude, Gemini and others later) take their next task from here. They do not create, change, reprioritise or reopen tasks, and they do not propose what should be done next.
- There are three workers now: gpt1 (ChatGPT), CL1 (Claude) and GEM1 (Gemini). A task whose Agent line names `chatgpt` is for gpt1 and follows `docs/gpt1/PROTOCOL.md`. One that names `claude` is for CL1 and follows `docs/cl1/PROTOCOL.md`. One that names `gemini` is for GEM1 and follows `docs/gem1/PROTOCOL.md`. Each writes its report in its own folder: `docs/gpt1/REPORT.md`, `docs/cl1/REPORT.md` or `docs/gem1/REPORT.md`. A task whose Agent line says `freebuff` is done by Freebuff directly. A task whose Agent line says `to be named by Gopal` is for whoever Gopal gives it to.
- Other agents only edit the task assigned to them: the Status line and the Agent report section inside that task block. Nothing else in this file.
- Freebuff never opens two tasks that change the same file at the same time. Agents may work on several tasks in parallel, each on its own branch `agent/<name>/task-NNN`.
- Every task names the section of `docs/ARCHITECTURE.md` it carries out.
- Every task follows `docs/CODING_RULES.md`: one job per file, aim for 500 lines or fewer per file with 1200 as the limit, real tests, no padding.
- When an agent finishes, it sets Status to review, fills in the Agent report, and stops. It waits for Freebuff.
- If an agent cannot finish, it sets Status to blocked, says why in the report, and stops.
- Safe merges: anyone Gopal or a collaborator names may merge. The `CI gate` check stays on and is never bypassed. Freebuff checks every merge it did not make.

## Task block format

```
### TASK-000 - short title
- Agent: chatgpt | claude | gemini | freebuff | to be named by Gopal
- Lane: lane number and name
- Branch: branch the agent must work on
- Status: open | in progress | review | done | blocked | queued
- Objective: what must be true when done, in one or two sentences
- Scope: what to change, and what to leave alone
- Done when: clear checks and outcomes
- Checks: commands or checks that must pass

#### Agent report
What the agent did, files changed, check results, anything still open.
```

## Active tasks

### TASK-015 - Port shared platform services into api/shared: audit log, feature flags, limits and checks
- Agent: freebuff (in progress)
- Lane: 8, Shared platform
- Branch: `agent/freebuff/task-015-shared-services` from main
- Status: in progress
- Objective: rate limiting, the audit log, feature flags, structured errors and input checks now live in a new folder `api/shared/` as plain TypeScript with its tests passing. The AI tutor flags are off by default. Carries out `docs/ARCHITECTURE.md` section 4.1 (the shared row), section 5.5, and Phase 1, and part of Phase 2.
- Scope: create the new folder `api/shared/` only, plus the smallest change to the root test command or CI workflow needed to run its tests. Start from main. Do not touch `medhora/`, `api/learning/`, `api/content/`, `src/`, `server/`, `cloudflare/` or the existing tests.
- What to port: find the existing rate limit, audit log, feature flag, monitoring and input check code in `cloudflare/` and `server/` (for example `server/middleware/` and `server/lib/`) and port the real logic into `api/shared/` as small files: a rate limiter, an audit log writer, feature flags (off by default), structured errors, request validation helpers and a small monitoring hook. Keep the behaviour the same where it still fits. Copy the real tests that cover them. Do not write a slim new version from memory.
- Store interface: define `SharedStore` in `api/shared/ports.ts` with read and write methods for the audit log and the flags. Add an in-memory version in `api/shared/memory.ts` for tests.
- Schema: add one add-only SQL file `api/shared/migrations/0001_shared.sql` with the tables named in section 5.5 for the audit log and feature flags. Read section 5.5 for the exact table and column names. Do not run the migration anywhere.
- Privacy: an audit log line holds who did what, to which kind of record, and when. It never holds answers, names, emails, ages or any learner data.
- Tests: port the existing tests and add tests for the new interfaces. Cover: the rate limiter blocks over the limit and lets a normal user through; a flag that is missing reads as off; error responses carry no stack trace; an audit line is written for a refused request. All of them must pass.
- CI: make the new tests run in CI. Add a script such as `test:shared` in the root `package.json` and chain it into the existing unit test command that CI runs. You may edit the root `package.json` scripts and the CI workflow for this, and nothing else outside `api/shared/`. If `package.json` has a merge conflict, rebase on main and keep all new scripts.
- README: add `api/shared/README.md` that says what the module owns, the `SharedStore` interface, the privacy rule for audit lines, and how to run its tests.
- Size: this is a large task. Expect at least about 2000 lines of code, tests and docs across many small files, and aim to stay under 3000.
- Coding rules: follow `docs/CODING_RULES.md`. One job per file. Aim for 500 lines or fewer per file, 1200 is the limit. Keep tests in their own files today. Do not pad or repeat code to reach the size.
- Done when: `api/shared/` holds the ported services with the `SharedStore` interface, the ported tests pass in the CI run on the pull request, the migration file is there, the README is there, the existing checks still pass, and the CI gate is green.
- Checks: the new tests pass locally and in CI, and the CI gate is green on the pull request. Do not deploy.

#### Agent report
Assigned to Freebuff on Gopal's instruction on 2026-12-31.

### TASK-014 - Port the curriculum and question bank into api/content with a store interface
- Agent: freebuff (in progress)
- Lane: 7, Content
- Branch: `agent/freebuff/task-014-content-module` from main
- Status: in progress
- Objective: the curriculum and question bank code now lives in a new folder `api/content/` as plain TypeScript with its tests passing. It has one store interface and no Firestore or Gemini imports. Carries out `docs/ARCHITECTURE.md` sections 5.2 and 7, and Phase 4, step 1.
- Scope: create the new folder `api/content/` only, plus the smallest change to the root test command or CI workflow needed to run its tests. Start from main. Do not touch `medhora/`, `api/learning/`, `src/`, `server/`, `cloudflare/` or the existing tests.
- What to port: `src/data/curriculum.ts`, `src/data/curriculumCatalog.ts`, `src/data/generatedP6Objectives.ts`, the question types in `src/types/questionBank.ts`, `src/lib/questionBankPolicy.ts`, `server/lib/questionBankStaticFallback.ts`, `server/lib/questionBankRepository.ts` and any non-UI module they need. Copy the real logic and the real tests.
- Store interface: `ContentStore` in `api/content/ports.ts` for items, reviews, releases and generated items, plus an in-memory version in `api/content/memory.ts`. Keep the curriculum data as plain data files.
- Schema: one add-only file `api/content/migrations/0001_content.sql` with `items`, `item_reviews`, `releases` and `generated_items` from section 5.2. No `item_keys` table: answers stay in the public files by Gopal's decision.
- Tests, CI and README: port the tests into `api/content/tests/`; add `test:content` in the root `package.json` and chain it into the unit test command; add `api/content/README.md`.
- Size: about 2000 to 3000 lines across many small files. Data files copied as they are do not count.
- Coding rules: follow `docs/CODING_RULES.md`. One job per file, aim for 500 lines or fewer, 1200 is the limit. No padding.
- Done when: `api/content/` holds the ported code and tests pass in CI, no Firestore or Gemini import remains, the migration and README are there, and the CI gate is green.
- Checks: the new tests pass locally and in CI, and the CI gate is green on the pull request. Do not deploy.

#### Agent report
Assigned to Freebuff on Gopal's instruction on 2026-12-31.

### TASK-013 - Port the adaptive learning engine into api/learning with its tests
- Agent: freebuff (in progress)
- Lane: 7, Learning engine
- Branch: `agent/freebuff/task-013-learning-engine` from main
- Status: in progress
- Objective: the prototype's adaptive learning engine now lives in `api/learning/` as plain TypeScript with its tests passing, free of Firestore and Gemini. Carries out `docs/ARCHITECTURE.md` section 6, steps 1 to 3, and the port part of Phase 6.
- Scope: create `api/learning/` only, plus the smallest change to the root test command or CI workflow needed to run its tests. Replace Firestore and Gemini access with `AttemptsReader` and `MasteryStore`, with in-memory versions for tests. Port the prototype tests into `api/learning/tests/`. Do not change `medhora/`, `cloudflare/`, `src/`, `server/` or the existing tests.

#### Agent report
gpt1 and GEM1 both tried and could not run tests in their sessions. Freebuff took the task over and works on it directly.

### TASK-009 - Points and daily streak from real practice
- Agent: chatgpt
- Lane: 6, Medhora
- Branch: gpt/task-009-points-streak from main
- Status: queued
- Note: do not start. Freebuff opens this task and sets the branch to agent/gpt1/task-009-points-streak from main.
- Objective: the signed-in student home shows the learner's real points and daily streak, counted from their own saved practice answers. No example numbers.
- Scope: work inside `medhora/` only. Points: 10 for each correct answer and 4 for each wrong answer, counted once per answered question. Streak: the number of days in a row, in Singapore time, with at least one answered question, ending today or yesterday. If the student has no answers yet, show 0 points and 0 day streak with one short honest line. Do the counting in the worker under `medhora/worker/` and show it on the home in `medhora/src/components/StudentAppShell.tsx`. Keep the data in the shared Turso database. If the saved answer rows already hold the date and a correct flag, compute from them and add no table. Add a small migration only if it is really needed. Do not change the practice question flow, the landing page, sign-in or the admin screen. Also fix one flaky test: in `medhora/tests/generator.test.ts`, the test "routes decimal multiplication and division objectives to decimal questions" sometimes fails with text like "What is 1 x 100?". Make every question for a decimal objective use decimals, and do not change a correct answer.
- Done when: points and streak come from saved answers and are covered by tests, the decimal test passes 20 runs in a row, no example numbers remain on the home, and the checks pass.
- Checks: `npm run verify` inside `medhora/`, plus the CI gate green on the pull request.

#### Agent report
(empty)

## Done tasks

Each task was merged to main after Freebuff checked it against its scope. Full reports are in the git history.

- TASK-001 - Get PR #161 checks passing (chatgpt). Merged as 606b800.
- TASK-002 - Geometry question templates for the Medhora app (chatgpt).
- TASK-003 - Student sign-in for the Medhora app (chatgpt).
- TASK-004 - Medhora cover and home look (chatgpt).
- TASK-005 - Admin dashboard and real student data for Medhora (chatgpt).
- TASK-006 - Medhora cover page rebuild to match the NovaStudy reference (chatgpt).
- TASK-007 - Sign-up questions and topic-accurate practice for Medhora (chatgpt).
- TASK-008 - Student app shell and home in the owner's reference format (chatgpt). Merged as 10da4ca, deployed.
- TASK-010 - Trim PR #198 to three practice modes and complete its report (chatgpt). Merged as 2fadc68, deployed.
- TASK-011 - Merge rules and the architecture doc (freebuff). Merged as 40bfadb.
- TASK-012 - Guardian link, consent, export and delete for MEDHORA, plus PDF removal and repo safety CI check. Merged as 4961af4. Freebuff fixed one bug before merge: only the practice or all consent scope lets a child practise. Not deployed yet.

## Safety rules

- S11. Anyone Gopal or a collaborator names may merge, whether a person or an agent. The required `CI gate` check stays on. Nobody may switch it off or bypass it to merge.
- S12. Whoever merges notes in the pull request which instruction from Gopal they acted on.
- S13. Freebuff checks every merge it did not make.
- S14. Changes to the deploy workflows, migrations, sign-in and safety checks are risky changes. Freebuff merges those, unless Gopal says otherwise for that specific pull request.
- S15. Each agent opens pull requests and commits under one GitHub account, named in its task.
