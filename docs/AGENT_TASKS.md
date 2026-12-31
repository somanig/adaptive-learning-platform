# Agent task board

This file is the one place where tasks for other agents are set. Freebuff owns it and is the only writer of task instructions.

## How it works

- Freebuff writes the tasks, checks finished work against them, fixes or merges it, and then writes the next task.
- Other agents (ChatGPT now, Gemini and others later) take their next task from here. They do not create, change, reprioritise or reopen tasks, and they do not propose what should be done next.
- Other agents only edit the task assigned to them: the Status line and the Agent report section inside that task block. Nothing else in this file.
- One agent works on one task at a time, in the lane named in the task, and follows docs/AGENT_WORKFLOW.md for branches, checks, work log and state.
- When an agent finishes, it sets Status to review, fills in the Agent report, and stops. It waits for Freebuff.
- If an agent cannot finish, it sets Status to blocked, says why in the report, and stops.
- Freebuff verifies the work against the task, makes any needed fixes, merges to main, sets Status to done, and writes the next task.

## Task block format

Each task uses this exact shape so any agent can read it:

```
### TASK-000 - short title
- Agent: chatgpt
- Lane: lane number and name
- Branch: branch the agent must work on
- Status: open | in progress | review | done | blocked
- Objective: what must be true when done, in one or two sentences
- Scope: what to change, and what to leave alone
- Done when: clear checks and outcomes
- Checks: commands or checks that must pass

#### Agent report
What the agent did, files changed, check results, anything still open.
```

## Active tasks

### TASK-004 - Medhora cover and home look
- Agent: chatgpt
- Lane: 6, Medhora
- Branch: gpt/medhora-cover from main
- Status: blocked
- Objective: the Medhora cover and home screen look like the reference in `docs/design/MEDHORA_LOOK.md`.
- Scope: `medhora/` front end only. Follow that design file. Show real data only; no example numbers, no fake AI tutor. The home shows the signed-in student's own real data. For now the owner will use the account `somanipoojasg@gmail.com` to show the data, so it must work for any signed-in student without hard-coded names or numbers. Do not change the worker API in this task.
- Done when: the cover and home match the layout in that file, all checks pass, and the README or a short note in the design file shows what was built.
- Checks: `npm run verify` inside `medhora/`, plus CI gate green.

#### Agent report
Completed a further reference-alignment pass on the signed-in student home. Added a compact account header, honest streak/notification states, level and subject entry points, a two-by-two learning snapshot, curriculum-strand tiles, recent-activity empty state, practical practice prompt links, a neutral weekly activity strip, worked-example entry point and learning-principle panel. Public parent/guardian and educator pathways remain clearly labelled as in development.

Files changed: `medhora/src/pages/LandingPage.tsx`, `medhora/src/styles/global.css`, `medhora/tests/landing.test.tsx`, `medhora/README.md`.

Verification on exact branch head `26bc96111806cf6b9bfb30cf075eb11ab105a925`: Cloud CI run [#1643](https://github.com/somanig/adaptive-learning-platform/actions/runs/52895680655) passed. Medhora `npm run verify` passed: lint, typecheck, all 18 tests (including the new signed-in dashboard truth-state test), and production build. Repository Normal change checks and required `CI gate` also passed. No tests were removed or weakened.

Blocked on the task's real-data acceptance criterion: the current Medhora Worker has only authenticated practice question and answer endpoints; it has no user-scoped read endpoint for a student's saved attempts, topic progress, streak or recent activity. The task scope explicitly prohibits Worker/API changes, and the browser must not connect directly to the database. Therefore the front end cannot show the signed-in student's actual saved learning data until a separately assigned backend task adds a secure summary endpoint. The UI deliberately displays unavailable states rather than fabricated data.

The branch is four commits behind `main`; PR #174 remains open and unmerged. No rebase, merge or deployment was performed. The existing single database remains Turso behind the Cloudflare Worker; Firebase is identity only. The separate Lovable Supabase project was inspected only as a visual reference and was not modified or connected.

### TASK-003 - Student sign-in for the Medhora app
- Agent: chatgpt
- Lane: 6, Medhora
- Branch: gpt/medhora-auth from main
- Status: done
- Objective: a student can sign in to the Medhora app with Google through Firebase Authentication. The practice endpoints require a signed-in user and stop using the temporary development practice ID.
- Scope: work inside `medhora/` only. Use the same Firebase project as the pilot. Read the Firebase web config from environment or build config; never commit secrets. Front end: a sign-in screen and sign-out, and the practice page uses the signed-in user's ID instead of the development ID. Worker: verify the Firebase ID token on `GET /api/practice/next` and `POST /api/practice/answer`, and return 401 when it is missing or invalid. You may copy the token-check approach already used in `cloudflare/worker.ts` for the pilot and adapt it. Do not change Firebase console settings, parent sign-up or admin screens. Do not touch files outside `medhora/`.
- Done when: tests cover a missing token, a bad token and a good token (a stubbed verifier is fine), the temporary development ID is gone from the practice flow, existing tests pass, and the README lists the environment values needed.
- Checks: `npm run verify` inside `medhora/`, plus the repository required check CI gate green on the pull request.

#### Agent report
Google sign-in through Firebase, token check on both practice endpoints, tests for missing, bad and good tokens, docs updated. Freebuff ran `npm install` and `npm run verify` in `medhora/`: one typecheck error in `worker/index.ts` (bearer token could be undefined), fixed by Freebuff in commit 4951707. After the fix: lint, typecheck, 16 tests and build passed. CI gate passed. Merged as 0e4b749.

### TASK-002 - Geometry question templates for the Medhora app
- Agent: chatgpt
- Lane: 6, Medhora
- Branch: gpt/medhora-geometry from main
- Status: done
- Objective: the Medhora practice engine generates a valid, checked question for every one of the 288 curriculum rows. Today 255 are covered and 33 shape and geometry rows are not.
- Scope: work inside `medhora/` only. Mainly `medhora/shared/questionGenerator.ts`, its tests and its README. Add templates for the uncovered rows: 2D and 3D shapes, perpendicular and parallel lines, line symmetry, nets, special quadrilaterals, triangle, parallelogram, rhombus and trapezium properties, circle area and circumference. Each template must compute the correct answer itself and must pass the existing deterministic checker. Do not change curriculum data, do not change the curriculum table, and do not touch the P6 pilot files outside `medhora/`. Do not use an AI service.
- Done when: the coverage test reports all 288 curriculum rows covered, every generated question passes the checker, the existing tests still pass, and the README says how to run the checks.
- Checks: `npm run verify` inside `medhora/`, plus the repository required check CI gate green on the pull request.

#### Agent report
Added geometry templates for all 33 uncovered rows. Coverage test now generates and checks 10 questions per row (2,880 total). Freebuff ran `npm install` and `npm run verify` locally: lint, typecheck, 12 tests and build passed. CI gate passed. Merged as 41be3ac.

### TASK-001 - Get PR #161 checks passing
- Agent: chatgpt
- Lane: 3, Learning screens
- Branch: gpt/medhora-student-journey
- Status: done
- Objective: pull request #161 fails its required check on its current head. Make all required checks pass on that branch without weakening any test.
- Scope: only the files in pull request #161. Do not touch other lanes, other pull requests or the curriculum folder. Do not merge.
- Done when: the required check CI gate is green on the latest commit of the branch.
- Checks: the GitHub Actions Cloud CI run on the latest commit of the branch.

#### Agent report
Fixed both failures on commits 61fd757 and fac2e18. Required CI gate passed. Verified by Freebuff: no test files changed, no tests weakened. Merged as 606b800.

## Next in queue, do not start until Freebuff marks it open

### TASK-005 - Admin dashboard for Medhora
- Agent: chatgpt
- Lane: 6, Medhora
- Branch: to be named when opened
- Status: queued
- Objective: an admin can open an admin dashboard in the Medhora app and see how the platform is doing, and manage students.
- Scope: `medhora/` only. Add an `admin` role check on the worker and hide the dashboard from non-admins. The dashboard shows real counts from the database: students, attempts, questions answered right or wrong, active days, and coverage of the 288 curriculum objectives. It has a students list with a search box, each student's level and pathway, and one student page showing that student's recent attempts, accuracy by topic and last active time. An admin can open any student's page, including the owner's demo account `somanipoojasg@gmail.com`. Keep it read-only except for one action: changing a student's level or pathway. Clean Medhora style. No fake rows.
- Done when: admin-only routes return 403 for a normal student, the pages render from real data, tests cover the role check and the counting queries, and all checks pass.
- Checks: `npm run verify` inside `medhora/`, plus CI gate green.
