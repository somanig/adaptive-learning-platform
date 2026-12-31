# Agent task board

This file is the one place where tasks for other agents are set. Freebuff owns it and is the only writer of task instructions.

## How it works

- Freebuff writes the tasks, checks finished work against them, fixes or merges it, and then writes the next task.
- Other agents (ChatGPT, Claude, Gemini and others later) take their next task from here. They do not create, change, reprioritise or reopen tasks, and they do not propose what should be done next.
- There are three workers now: gpt1 (ChatGPT), CL1 (Claude) and GEM1 (Gemini). A task whose Agent line names `chatgpt` is for gpt1 and follows `docs/gpt1/PROTOCOL.md`. One that names `claude` is for CL1 and follows `docs/cl1/PROTOCOL.md`. One that names `gemini` is for GEM1 and follows `docs/gem1/PROTOCOL.md`. Each writes its report in its own folder: `docs/gpt1/REPORT.md`, `docs/cl1/REPORT.md` or `docs/gem1/REPORT.md`. A task whose Agent line says `to be named by Gopal` is for whoever Gopal gives it to; that person follows the same rules and writes a report in a file named in the task.
- Other agents only edit the task assigned to them: the Status line and the Agent report section inside that task block. Nothing else in this file.
- Agents may work on several tasks in parallel, each on its own branch `agent/<name>/task-NNN`. Freebuff never opens two tasks that change the same file at the same time.
- Every task names the section of `docs/ARCHITECTURE.md` it carries out.
- Every task follows `docs/CODING_RULES.md`: one job per file, aim for 500 lines or fewer per file with 1200 as the limit, real tests, no padding.
- When an agent finishes, it sets Status to review, fills in the Agent report, and stops. It waits for Freebuff.
- If an agent cannot finish, it sets Status to blocked, says why in the report, and stops.
- Safe merges: anyone Gopal or a collaborator names may merge. The `CI gate` check stays on and is never bypassed. Freebuff checks every merge it did not make.

## Task block format

```
### TASK-000 - short title
- Agent: chatgpt | claude | gemini | to be named by Gopal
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

### TASK-014 - Port the curriculum and question bank into api/content with a store interface
- Agent: to be named by Gopal
- Lane: 7, Content
- Branch: `agent/<name>/task-014-content-module` from main
- Status: open
- Objective: the curriculum and question bank code now lives in a new folder `api/content/` as plain TypeScript with its tests passing. It has one store interface and no Firestore or Gemini imports. Carries out `docs/ARCHITECTURE.md` sections 5.2 and 7, and Phase 4, step 1.
- Scope: create the new folder `api/content/` only, plus the smallest change to the root test command or CI workflow needed to run its tests. Start from main. Do not touch `medhora/`, `api/learning/`, `src/`, `server/`, `cloudflare/` or the existing tests.
- What to port: read these prototype files in the repo and port them, keeping the behaviour the same. `src/data/curriculum.ts`, `src/data/curriculumCatalog.ts`, `src/data/generatedP6Objectives.ts`, `src/types/questionBank.ts` (question types only), `src/lib/questionBankPolicy.ts`, `server/lib/questionBankStaticFallback.ts`, `server/lib/questionBankRepository.ts` and any non-UI module they need. Copy the real logic and the real tests. Do not write a new slim version from memory.
- Store interface: define `ContentStore` in `api/content/ports.ts` with read and write methods for items, reviews, releases and generated items. Add an in-memory version in `api/content/memory.ts` for tests. Keep the curriculum data as plain data files.
- Schema: add one add-only SQL file `api/content/migrations/0001_content.sql` with the tables from section 5.2: `items`, `item_reviews`, `releases` and `generated_items`, with the columns listed there. Do not add `item_keys`. Answers and worked solutions stay in the current public files by Gopal's decision, so no answers table is made. Do not run the migration anywhere.
- Tests: port the prototype tests that cover these modules into `api/content/tests/` and keep the real assertions. Cover the eligibility policy, the static fallback corpus lookup, the repository lookups through the in-memory store, and the curriculum lookups. All of them must pass.
- CI: make the new tests run in CI. Add a script such as `test:content` in the root `package.json` and chain it into the existing unit test command that CI runs. You may edit the root `package.json` scripts and the CI workflow for this, and nothing else outside `api/content/`. If `package.json` has a merge conflict, rebase on main and keep both new scripts.
- README: add `api/content/README.md` that says what the module owns, the `ContentStore` interface, that answers stay out of the database, and how to run its tests.
- Size: this is a large task. Expect at least about 2000 lines of code, tests and docs across many small files, and aim to stay under 3000. Data files copied as they are do not count towards the size.
- Coding rules: follow `docs/CODING_RULES.md`. One job per file. Aim for 500 lines or fewer per file, 1200 is the limit. Keep tests in their own files. Do not pad or repeat code to reach the size.
- Done when: `api/content/` holds the ported curriculum and question bank with the `ContentStore` interface, the ported tests pass in the CI run on the pull request, no Firestore or Gemini import remains in `api/content/`, the migration file is there, the README is there, the existing checks still pass, and the CI gate is green.
- Checks: the new tests pass locally and in CI, and the CI gate is green on the pull request. Do not deploy.

#### Agent report
(empty)

### TASK-013 - Port the adaptive learning engine into api/learning with its tests
- Agent: freebuff (in progress)
- Lane: 7, Learning engine
- Branch: `agent/freebuff/task-013-learning-engine` from main
- Status: in progress
- Objective: the prototype's adaptive learning engine now lives in `api/learning/` as plain TypeScript with its tests passing, free of Firestore and Gemini. Carries out `docs/ARCHITECTURE.md` section 6, steps 1 to 3, and the port part of Phase 6.
- Scope: create the new folder `api/learning/` only, plus the smallest change to the root test command or CI workflow needed to run its tests. Replace Firestore and Gemini access with two interfaces, `AttemptsReader` and `MasteryStore`, with in-memory versions for tests. Port the prototype tests for these modules into `api/learning/tests/`. Do not change `medhora/`, `cloudflare/`, `src/`, `server/` or the existing tests.

#### Agent report
gpt1 and GEM1 both tried and could not run tests in their sessions. Freebuff took the task over and works on it directly.

### TASK-012 - Guardian link, consent, export and delete for MEDHORA, plus repo safety
- Agent: to be named by Gopal
- Lane: 6, Medhora (and Lane 0, repo and process, for the small first part)
- Branch: `agent/cl1/task-012-guardian-consent` from main
- Status: in progress
- Objective: a parent or guardian can link to a child's MEDHORA account, give or withdraw consent, export the child's data and ask for deletion. A child account stays blocked until a guardian gives consent. Also do two small repo-safety items: remove the specification PDFs from the current files and add a CI check. Carries out `docs/ARCHITECTURE.md` sections 5.3, 8 and 10, and Phase 5, and safety rules S4, S8 to S10.
- Scope: work inside `medhora/` for the guardian feature. Add one add-only migration `medhora/migrations/0006_guardian.sql` with three tables from section 5.3: `guardian_links`, `consents` and `data_requests`. Add worker routes under `medhora/worker/`, all behind Firebase sign-in, for: a guardian creating a link to a child by a short code the child can see on screen; a guardian listing linked children; a guardian giving or withdrawing consent for a scope; a guardian asking for an export that returns the child's profile, attempts and linked records; a guardian asking for deletion that removes the child's profile, attempts and linked records and marks the request done; and a student status check that says whether consent is active. A student account without a guardian link and active consent is blocked from practice and sees one honest screen that shows the code to give to a guardian. Parent role screens in `medhora/src/` replace the coming-soon page with real screens: link a child, consent on or off, export data, delete data. Keep everything real: no example children, names or numbers. Do not change the generator or question flow, sign-in, the admin level change or the landing page. The small repo-safety part: delete `public/assets/aistudio/*.pdf` from the current files, and add a CI check (a script plus a step in the existing CI workflow) that fails a pull request adding a `.pdf` file, a `.env` file, or text that looks like a secret (private key block, GitHub token pattern, `libsql://` URL with a token, or a long random string in a key file). Do not change anything else in the repo root. Do not rewrite Git history.
- Size: this is a large task. Expect at least about 2000 lines of new code, tests and docs, and aim to stay under 3000. Most of it is the guardian feature in MEDHORA.
- Coding rules: follow `docs/CODING_RULES.md`. Split the work into many small files. Aim for 500 lines or fewer per file, 1200 is the limit. Keep tests in their own files. Do not pad or repeat code to reach the size.
- Done when: a full synthetic parent and child journey works end to end: the child signs in and is blocked and sees the code; the guardian signs in, enters the code, links the child and gives consent; the child practises; the guardian exports the data; the guardian withdraws consent and the child is blocked again; the guardian deletes the data and the child's records are gone. Consent withdrawal and deletion keep an audit line without child data. Tests cover the worker routes for a missing token, a wrong role, a good guardian, and the blocked child, plus the parent screens. The PDFs are gone from the current files. The new CI check fails on a test pull request with a fake secret and passes on a clean pull request. `npm run verify` passes inside `medhora/` and the CI gate is green.
- Checks: `npm run verify` inside `medhora/`, plus the CI gate green on the pull request. Do not deploy.
- Note: Gopal dropped these on 2026-12-31: moving answer files to a database, and any GitHub settings change. Questions and answers stay public. Secret scanning and push protection stay off, so the CI check is the guard.

#### Agent report
(empty)

### TASK-009 - Points and daily streak from real practice
- Agent: chatgpt
- Lane: 6, Medhora
- Branch: gpt/task-009-points-streak from main
- Status: queued
- Note: do not start. Freebuff opens this task after TASK-012 and sets the branch to agent/gpt1/task-009-points-streak from main.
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

## Safety rules

- S11. Anyone Gopal or a collaborator names may merge, whether a person or an agent. The required `CI gate` check stays on. Nobody may switch it off or bypass it to merge.
- S12. Whoever merges notes in the pull request which instruction from Gopal they acted on.
- S13. Freebuff checks every merge it did not make.
- S14. Changes to the deploy workflows, migrations, sign-in and safety checks are risky changes. Freebuff merges those, unless Gopal says otherwise for that specific pull request.
- S15. Each agent opens pull requests and commits under one GitHub account, named in its task.
