# Agent task board

This file is the one place where tasks for other agents are set. Freebuff owns it and is the only writer of task instructions.

## How it works

- Freebuff writes the tasks, checks finished work against them, fixes or merges it, and then writes the next task.
- Other agents (ChatGPT now, Gemini and others later) take their next task from here. They do not create, change, reprioritise or reopen tasks, and they do not propose what should be done next.
- There are two workers now: gpt1 (ChatGPT) and CL1 (Claude). A task whose Agent line names `chatgpt` is for gpt1 and follows `docs/gpt1/PROTOCOL.md`. A task whose Agent line names `claude` is for CL1 and follows `docs/cl1/PROTOCOL.md`. Each writes its report in its own folder: `docs/gpt1/REPORT.md` or `docs/cl1/REPORT.md`.
- Other agents only edit the task assigned to them: the Status line and the Agent report section inside that task block. Nothing else in this file.
- Agents may work on several tasks in parallel, each on its own branch `agent/<name>/task-NNN`. Freebuff never opens two tasks that change the same file at the same time.
- Every task names the section of `docs/ARCHITECTURE.md` it carries out.
- When an agent finishes, it sets Status to review, fills in the Agent report, and stops. It waits for Freebuff.
- If an agent cannot finish, it sets Status to blocked, says why in the report, and stops.
- Freebuff verifies the work against the task, makes any needed fixes, merges to main, sets Status to done, and writes the next task. Freebuff merges by default. Anyone Gopal names may merge, following safety rules S11 to S15.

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

### TASK-011 - Merge rules and the architecture doc
- Agent: freebuff
- Lane: 0, Repo and process
- Branch: `agent/freebuff/task-011-rules` from main
- Status: done
- Objective: the repo has one architecture document that every task points to, and the merge rules match Gopal's v2 decision.
- Scope:
  - **Gopal, on GitHub (decided 2026-12-31):** keep the repo settings as they are. Allow auto-merge stays on. Secret scanning and push protection stay off. Keep the "Protect main" ruleset: pull request required, `CI gate` required, no force pushes, no deleting `main`. Leave required approvals at 0, so anyone Gopal names can merge.
  - Add `docs/ARCHITECTURE.md` (MEDHORA Architecture Design v1.1, exactly as written). Add a line at the top saying only Gopal may change it.
  - Add `.github/pull_request_template.md` with the fields TASK-ID, PR, branch, `docs/gpt1/REPORT.md` filled (yes/no), checks run, and "Merged on Gopal's instruction:".
  - In `docs/AGENT_TASKS.md`: parallel tasks allowed, every task names its architecture section, and Freebuff merges by default while anyone Gopal names may merge.
  - In `docs/gpt1/PROTOCOL.md` and `docs/HANDOVER.md` section 18: who decides on a pull request with no task, one GitHub account per agent, and safety rules S11 to S15.
  - In `README.md`, `docs/AGENT_STATE.md` and `docs/HANDOVER.md`: Turso is the system of record, and point to `docs/ARCHITECTURE.md`. Mark `docs/PRODUCT_IMPROVEMENT_ROADMAP.md` as superseded.
- Done when: `docs/ARCHITECTURE.md` and the pull request template are on main, the board and protocol say who may merge, and no doc still calls D1 the live database.
- Checks: CI gate green.

#### Agent report
Done by Freebuff in PR #202 on branch `agent/freebuff/task-011-rules` (head 6650f42). Added `docs/ARCHITECTURE.md` with the v1.1 design and the line that only Gopal may change it, added `.github/pull_request_template.md`, changed the board rules for parallel tasks and for who may merge, added safety rules S11 to S15 to the board and to `docs/gpt1/PROTOCOL.md` and `docs/HANDOVER.md` section 18, made Turso the system of record in `README.md`, `docs/AGENT_STATE.md` and `docs/HANDOVER.md`, and marked `docs/PRODUCT_IMPROVEMENT_ROADMAP.md` as superseded. CI gate passed. Merged as 40bfadb. Gopal decided on 2026-12-31 to keep the GitHub settings as they are: Allow auto-merge stays on, and secret scanning and push protection stay off.

### TASK-012 - Protect what stays public
- Agent: claude (CL1)
- Lane: 0, Repo and process
- Branch: `agent/cl1/task-012-public-safety` from main
- Status: open
- Note: Gopal dropped two parts on 2026-12-31. Answer files stay in the repo, and the GitHub settings stay as they are: secret scanning and push protection stay off. No key was ever committed, so the tokens stay the same.
- Objective: the repo stays public, but nothing new that is sensitive can be added, and the current files have no PDFs or answer files. Carries out architecture section 10 and safety rules S4, S8 to S10.
- Scope:
  1. Remove `public/assets/aistudio/*.pdf` from the current files. Gopal keeps his own copy outside GitHub.
  2. Add a CI check that fails a pull request adding answer files, PDFs, `.env` files or text that looks like a secret.
  3. Do not rewrite Git history. Do not change the repo's visibility.
- Done when: the current files have no PDFs, the new CI check blocks a test pull request containing a fake secret, and both live apps pass their smoke tests.
- Checks: CI gate green; the MEDHORA and pilot smoke tests pass.

#### Agent report
(empty)

### TASK-010 - Trim PR #198 to three practice modes and complete its report
- Agent: chatgpt (gpt1)
- Lane: 6, Medhora
- Branch: `feat/medhora-practice-option-cards` (existing branch, existing PR #198)
- Status: done
- Objective: the MEDHORA practice option cards offer three modes only: **Quick practice** (3 mixed questions), **Quiz** (10 questions with a score) and **Step by step** (working shown after every answer). Questions load by themselves after each answer, as they already do.
- Scope: `medhora/` only. Remove the **Challenge** and **Timed drill** modes, the countdown timer code, their styles and their tests. Remove the `stepsWhen: 'end'` path if nothing else uses it. Keep the auto-loaded next question, the feedback, the end-of-session summary, **Practise again** and **Choose another option**. Don't change the Worker, the endpoints, sign-in, the landing page or the admin page. Fill in `docs/gpt1/REPORT.md` in this branch for TASK-010, with PR #198.
- Done when: only the three modes show, no countdown or timer code is left, the tests cover the three modes, auto-next and the summary, the report is filled in, and the checks pass.
- Checks: `npm run verify` inside `medhora/`, plus the CI gate green on the newest commit of PR #198.

#### Agent report
Done by gpt1 on the existing branch `feat/medhora-practice-option-cards` in PR #198 (head dccb155). The practice chooser now offers three modes only: Quick practice (3 questions), Quiz (10 questions with a score) and Step by step (working after every answer). Challenge and Timed drill, the countdown timer code and the end-only working path are removed. Freebuff ran `npm run verify` in `medhora/`: lint, typecheck, 52 tests in 7 files and the production build all passed. CI gate green. Merged as 2fadc68.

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

### TASK-004 - Medhora cover and home look
- Agent: chatgpt
- Lane: 6, Medhora
- Branch: gpt/medhora-cover from main
- Status: done
- Objective: the Medhora cover and home screen look like the reference in `docs/design/MEDHORA_LOOK.md`.
- Scope: `medhora/` front end only. Follow that design file. Show real data only; no example numbers, no fake AI tutor. The home shows the signed-in student's own real data. For now the owner will use the account `somanipoojasg@gmail.com` to show the data, so it must work for any signed-in student without hard-coded names or numbers. Do not change the worker API in this task.
- Done when: the cover and home match the layout in that file, all checks pass, and the README or a short note in the design file shows what was built.
- Checks: `npm run verify` inside `medhora/`, plus CI gate green.

#### Agent report
Cover, signed-in student home and README done by ChatGPT on branch `gpt/medhora-cover`, PR #174. Freebuff reviewed: `npm install` and `npm run verify` in `medhora/` passed (lint, typecheck, 18 tests, production build). CI gate passed. Real identity and honest empty states, no fake numbers. Merged as 386acf2 and deployed live. The student home will show real progress data when TASK-005 adds the worker summary endpoint.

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
Google sign-in through Firebase, token check on both practice endpoints, tests for missing, bad and good tokens, docs updated. Freebuff ran `npm install` and `npm run verify`  in `medhora/`: one typecheck error in `worker/index.ts` (bearer token could be undefined), fixed by Freebuff in commit 4951707. After the fix: lint, typecheck, 16 tests and build passed. CI gate passed. Merged as 0e4b749.

### TASK-002 - Geometry question templates for the Medhora app
- Agent: chatgpt
- Lane: 6, Medhora
- Branch: gpt/medhora-geometry from main
- Status: done
- Objective: the Medhora practice engine generates a valid, checked question for every one of the 288 curriculum rows. Today 255 are covered and 33 shape and geometry rows are not.
- Scope: work inside `medhora/` only. Mainly `medhora/shared/questionGenerator.ts`, its tests and its README. Add templates for the uncovered rows: 2D and 3D shapes, perpendicular and parallel lines, line symmetry, nets, special quadrilaterals, triangle, parallelogram, rhombus and trapezium properties, circle area and circumference. Each template must compute the correct answer itself and must pass the existing deterministic checker. Do not change curriculum data, do not change the curriculum table, and do not touch the P6 pilot files outside `medhora/`. Do not use an AI service.
- Done when: the coverage test reports all 288 curriculum rows covered, every generated question passes the checker, the existing tests still pass, and the README says how to run the checks.
- Checks: `npm run verify`  inside `medhora/`, plus the repository required check CI gate green on the pull request.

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

### TASK-006 - Medhora cover page rebuild to match the NovaStudy reference
- Agent: chatgpt
- Lane: 6, Medhora
- Branch: gpt/medhora-cover-v2 from main
- Status: done
- Objective: rebuild the public Medhora cover page (the signed-out page at `/`) so it looks and feels like the reference file `docs/design/reference/nova-study-cover.md` in layout, colours, fonts, motion and polish, at least 90 percent the same. Use the Medhora brand and name, not NovaStudy. The reference is visual direction only. Its copy, statistics, testimonials and features are not true for Medhora and must be replaced with real Medhora content.
- Copy rules: write simple English. Real facts only: MOE Primary Mathematics, Primary 1 to Primary 6, Standard and Foundation pathways, 288 learning objectives, adaptive practice with instant marking and step-by-step answers, free pilot. Do not write fake numbers, fake ratings, fake quotes, fake universities, fake features such as AI note summaries, study groups, GPA prediction, offline mode or an app store, or a newsletter form that does nothing. No Apple sign-in button unless it works. Keep one clear action: Create account / Sign in with the real Firebase Google and email sign-in that already works. Do not change the auth logic.
- Scope: `medhora/` only. Keep the existing routes, the signed-in student home and the API calls working. Replace the signed-out landing view in `medhora/src/pages/LandingPage.tsx` and add styles or small local components as needed inside `medhora/src`. Keep it lightweight: no Tailwind CDN script, no external font dependency that blocks render, no new runtime dependency unless already in `package.json`. Use the existing design tokens and fonts, or extend them in the app CSS. The reference look to keep: pale porcelain background, soft lavender aurora blobs and dot grid, frosted glass sticky navbar, centred bold headline with violet gradient second line, one primary dark violet button and one white button, 3D dashboard preview with tabs, bento feature cards with hover glow, 3 steps, FAQ accordion, soft lavender call-to-action banner, clean multi column footer. Sections that do not apply to Medhora can be left out or swapped for a true Medhora section such as the Primary 1 to 6 levels and pathways. Remove the reference's fake dashboard numbers and replace the preview with a real-looking Medhora practice example clearly labelled as an example. Mobile view must work well at 390px wide.
- Done when: the signed-out `/` looks like the reference at desktop and mobile width, every link and button works, sign-in opens the real working flow, no fake claims or dead forms remain, `npm run verify` passes and CI gate is green.
- Checks: `npm run verify`  inside `medhora/`, plus CI gate green.

#### Agent report
Rebuilt the signed-out MEDHORA landing page on the assigned branch to follow the NovaStudy visual direction while using only current MEDHORA facts. The new cover uses a pale porcelain/lavender aurora background, masked dot grid, sticky frosted-glass navigation, centred two-line violet-gradient headline, clear account CTA and secondary section CTA, 3D practice preview, responsive bento cards, three learning steps, curriculum facts band, Primary 1–6 / P5–P6 pathway section, accessible FAQ accordion, closing pilot banner and multi-column footer.

The practice preview uses a Primary 6 Standard algebra example with step-by-step working. It is explicitly labelled as illustrative, not a learner record or progress report. The page states only the free Singapore MOE Primary Mathematics pilot, Primary 1 to 6, Standard/Foundation pathways for Primary 5–6, 288 learning objectives, adaptive practice, instant marking and worked answers. It contains no fake metrics, ratings, testimonials, universities, future-subject claims, dead newsletter form or non-working sign-in option.

Account creation and sign-in CTAs point to the existing `/practice` Firebase Google sign-in flow. Authentication logic, routes, signed-in student home and existing API calls were not changed. Remote Google Fonts imports/preconnects were removed; the page uses a local system font stack. Responsive CSS covers 390px mobile layouts, reduced-motion preferences, working mobile navigation and accessible FAQ expansion. README and page metadata were updated.

Files changed, all within `medhora/`: `README.md`, `index.html`, `src/components/Header.tsx`, `src/components/Footer.tsx`, `src/pages/LandingPage.tsx`, `src/styles/global.css`, `tests/landing.test.tsx`.

Verification on exact PR head `038b5088f9021adeff71357b5d394b736b53387a`: Cloud CI run [#1683](https://github.com/somanig/adaptive-learning-platform/actions/runs/52904790359) passed `npm run verify` — 4 test files, 19 tests, lint, typecheck and production build — and the required `CI gate` passed.

PR [#186](https://github.com/somanig/adaptive-learning-platform/pull/186) remains open and mergeable. The implementation code passed CI [#1683](https://github.com/somanig/adaptive-learning-platform/actions/runs/52904790359) on exact code commit `038b5088f9021adeff71357b5d394b736b53387a`; the subsequent task-board and work-log updates also passed Medhora verification and the required CI gate on PR head `c7f0ef21f99d4d3174f8fc363d45bd0cf78ba445` in CI [#1684](https://github.com/somanig/adaptive-learning-platform/actions/runs/52904957928). No rebase, merge or deployment was performed. No Worker/API, authentication, database or deployment changes were made.

Verified by Freebuff: PR #186 CI gate green on head d7306c8 (Medhora verify: 4 test files, 19 tests, lint, typecheck, build). No test files were weakened. All changes are under `medhora/` plus board and work log. Merged as c05bbb1 and deployed live. Checked the live cover at mobile width: matches the NovaStudy layout, true Medhora facts only, no fake numbers or dead forms. Done.

### TASK-007 - Sign-up questions and topic-accurate practice for Medhora
- Agent: chatgpt
- Lane: 6, Medhora
- Branch: gpt/medhora-onboarding from main
- Status: done
- Objective: two parts. Part 1, first sign-in questions. After a person signs in for the first time and has no Medhora profile yet, show a short setup form before the student home. It asks: I am a parent, student or teacher. Primary level: Primary 1 to Primary 6. Pathway: Standard or Foundation for Primary 5 and Primary 6 only. Full name. Age. Save the answers to the shared Turso database for that signed-in account, allow the person to edit them later from the home page, and send parents and teachers to a simple honest page that explains their view is coming soon instead of the student practice screen, unless they choose to practise as a student. Never guess answers. Show the form only when the profile is missing.
- Part 2, topic-accurate questions. When a learner picks a level, pathway and topic, every question must belong to that topic and that level. For example, Primary 6 Algebra must give algebra questions that ask to solve for x. Fix the practice picker so it filters by the learner's saved level and pathway and lists topic names once, not every objective in a flat list, and sends the exact curriculum row id to the worker. Check every topic's generator for level and topic fit. Primary 6 questions must not be Primary 3 level sums. Fix any topic whose generator gives a question from another topic. Keep the honest message when a topic has no template yet.
- Scope: `medhora/` only. Add a migration in `medhora/migrations/` for the new profile columns or table, update the worker and the student home, and import the migration in the deploy workflow path if the repo already auto-applies migrations. Tests: the setup endpoint saves and returns the profile and rejects bad role, level, pathway or age; a signed-in user without a profile gets the setup form; the picker sends the exact row id for the saved level and pathway; for every Primary 6 Algebra row the generated question contains x and is algebra. Add a test that every curriculum row with a question template returns a question whose topic matches its topic name where a clear check exists, and list any known gaps in the task report.
- Done when: new users answer the setup form once and land on the right home, the profile is stored and editable, the practice picker uses level and pathway, Primary 6 Algebra gives algebra questions, tests cover the above, `npm run verify` passes and CI gate is green.
- Checks: `npm run verify` inside `medhora/`, plus CI gate green.

#### Agent report
Implemented TASK-007 on `gpt/medhora-onboarding` and submitted PR [#190](https://github.com/somanig/adaptive-learning-platform/pull/190).

- Added `medhora/migrations/0005_medhora_profiles.sql` for the signed-in user's MEDHORA persona, name, age, Primary level, pathway and student-practice choice. It uses the existing shared Turso database; Firebase remains identity-only.
- Added authenticated `GET /api/me/profile` and `PUT /api/me/profile` Worker endpoints. Profile reads and writes are scoped to the verified Firebase UID. Invalid persona, name, age, level, pathway and practice-choice values are rejected before database writes.
- Added first-sign-in profile setup and profile editing to `PracticePage.tsx`. Parent and teacher accounts see an honest coming-soon page unless they opt into student practice.
- The topic picker now filters by the saved Primary level and (for P5/P6) pathway, displays each topic once, and rotates among that topic's eligible curriculum rows. The Worker receives the exact curriculum row ID and rejects rows outside the saved profile.
- Corrected P6 Standard Algebra to generate solve-for-x questions; fixed fraction/decimal dispatch ordering, area-of-triangle routing and graph/table topics so they no longer fall back to unrelated average questions.
- Added Worker profile validation and profile-gated practice tests, generator topic-fit tests, and signed-in onboarding/topic-picker UI tests.
- Files changed: `medhora/migrations/0005_medhora_profiles.sql`, `medhora/worker/index.ts`, `medhora/src/pages/PracticePage.tsx`, `medhora/src/styles/global.css`, `medhora/shared/questionGenerator.ts`, `medhora/tests/auth.test.ts`, `medhora/tests/generator.test.ts`, `medhora/tests/practice.test.tsx`.

Verification:
- `npm run verify` passed on exact PR head `43d4361d5fb6abc0364aa4941158cdda3927979e`: ESLint, TypeScript typecheck, 5 test files / 35 tests, and production build.
- Cloud CI run [#52909448692](https://github.com/somanig/adaptive-learning-platform/actions/runs/52909448692): Medhora checks passed and required `CI gate` passed on that exact head.
- PR [#190](https://github.com/somanig/adaptive-learning-platform/pull/190) is open for Freebuff review. No merge, live migration or deployment was performed.

Known gaps:
- Parent and teacher dashboards are not implemented; those personas receive the explicit coming-soon view.
- Some templates are still broad within their topic rather than fully differentiated for every objective (notably measurement, angles and fraction four-operations objectives). The generator coverage test confirms all 288 curriculum rows currently return checkable questions, but those objective-level templates still need further curriculum refinement and human content review before release.
Verified by Freebuff: PR #190 CI gate green on head 8c008b4 (Medhora verify: lint, typecheck, 5 test files, 35 tests, build). One test in the PR assumed the picker always sends the first P6 Algebra row, but the picker rotates among that topic's rows; Freebuff fixed the test to check the sent id is an exact P6 Standard Algebra row. Worker profile checks and migration reviewed. Merged as 2e71420 and deployed live (migration 0005 applied). /api/me/profile returns 401 without sign-in. Done.

### TASK-005 - Admin dashboard and real student data for Medhora
- Agent: chatgpt
- Lane: 6, Medhora
- Branch: gpt/medhora-admin from main
- Status: done
- Objective: an admin can open an admin dashboard in the Medhora app and see how the platform is doing, and manage students. Also give the signed-in student home real data: add a worker endpoint `GET /api/me/summary` that returns the signed-in student's own saved data from the shared Turso database: attempts count, correct and wrong counts, distinct topics practised, activity days in the last 7 days, recent attempts (topic, outcome, time, up to 10), accuracy by topic, and last active time. Return an honest empty summary when the student has no attempts yet. The student home must show this real data in its snapshot, recent activity and learning week sections, and keep its empty wording when the summary is empty.
- Scope: `medhora/` only. Use the existing `practice_attempts` table. Never query Turso from the browser. Never invent numbers, names or activity. Add an `admin` role check on the worker and hide the dashboard from non-admins. The dashboard shows real counts from the database: students, attempts, questions answered right or wrong, active days, and coverage of the 288 curriculum objectives. It has a students list with a search box, each student's level and pathway, and one student page showing that student's recent attempts, accuracy by topic and last active time. An admin can open any student's page, including the owner's demo account `somanipoojasg@gmail.com`. Keep it read-only except for one action: changing a student's level or pathway. Clean Medhora style. No fake rows.
- Done when: admin-only routes return 403 for a normal student, the student home renders real data from `/api/me/summary` and an honest empty state when there is none, the pages render from real data, tests cover the role check, the summary query and the counting queries, and all checks pass.
- Checks: `npm run verify` inside `medhora/`, plus CI gate green.

#### Agent report
Implemented TASK-005 on `gpt/medhora-admin` and submitted PR [#192](https://github.com/somanig/adaptive-learning-platform/pull/192).

- Added authenticated `GET /api/me/summary`. The Worker verifies the Firebase UID, checks the saved student-practice profile, and returns that learner's attempt totals, correct/incorrect counts, distinct topics, seven-day activity, up to ten recent attempts, topic accuracy and last activity.
- Connected the signed-in student home to the summary. It now displays real attempt, correct, incorrect, topic and activity-day counts, topic accuracy, recent attempts and the seven-day activity view. Loading, API-error and empty-history states remain explicit.
- Added the `/admin` workspace with platform counts, searchable student profiles, student detail, recent attempts, topic accuracy and last-active time.
- Added server-side enabled-admin role checks for all `/api/admin/*` routes. Non-admin accounts receive 403. The only write endpoint updates a student's saved Primary level and pathway.
- Used the existing shared Turso tables (`medhora_profiles`, `practice_attempts`, `curriculum` and `users`). No new database or migration. Browser code uses authenticated Worker APIs only.
- Added Worker tests for UID-scoped summaries, empty histories, admin 403, aggregate counts, student search and validated profile updates; added student-home and admin-workspace UI tests.
- Updated the Medhora README with the API and access model.

Files changed: `medhora/worker/index.ts`, `medhora/src/lib/api.ts`, `medhora/src/pages/AdminPage.tsx`, `medhora/src/pages/LandingPage.tsx`, `medhora/src/App.tsx`, `medhora/src/styles/global.css`, `medhora/tests/admin.test.ts`, `medhora/tests/admin-page.test.tsx`, `medhora/tests/landing.test.tsx`, `medhora/README.md`.

Verification: source and query paths reviewed. Local `npm run verify` was not available because the runtime could not resolve `github.com` for a checkout. No Cloud CI run was present for the latest PR head when checked. Freebuff review and exact-head CI verification are pending. No merge, live database access, migration or deployment performed.

Freebuff verified: PR #192 CI gate green on head 89e6263 (Medhora verify: lint, typecheck, 7 test files, 47 tests, build). Freebuff fixed the UI test in `medhora/tests/admin-page.test.tsx`: removed an unused import and awaited the loaded counts (combined objectives text `18 / 288`). Merged as b5a26d2 and deployed live (run 52913958221). Live check: home 200, /api/me/summary 401 without sign-in, /api/admin/summary 401 without sign-in. Done.

### TASK-008 - Student app shell and home in the owner's reference format
- Agent: chatgpt
- Lane: 6, Medhora
- Branch: gpt/medhora-app-shell from main
- Status: done
- Objective: rebuild the signed-in Medhora app to follow the owner's student app reference in `docs/design/reference/medhora-student-app.md` at least 95 percent the same in layout, colours, fonts, components and interactions. Replace every example value in the reference with the signed-in person's real saved data or an honest empty or coming soon state. The subject and the practice way must follow the learner's saved level, pathway and chosen topic everywhere.
- Scope: `medhora/` front end only. Keep the existing sign-in and sign-out, the TASK-007 onboarding form and practice engine, and the API calls. Build the app shell: dark navy sidebar with the logo, the eight nav items (Home, Levels & topics, Practice, Videos, Chill corner, Stories, Pet shop, Study circle), the 100% Free pill and the Support Medhora button, sliding drawer under 1024px; sticky top bar with greeting, level and pathway link, points pill, streak pill, bell and avatar menu. Build the views in the reference: Home (violet hero with SVG bar model, Mastery & progress card with strand pills and teal bars, AI Tutor card, Recent work list, three doorway tiles), Levels & topics (P1 to P6 pills, Standard/Foundation toggle for P5 and P6, topic cards, practice mode chooser modal), Practice card, Videos with real Numberock YouTube embeds in a modal, Chill corner, Stories, Pet shop, Study circle. Modals and drawer: mode chooser, video, story reader, tutor drawer, donate modal with the honest disabled text, toast.
- Subject and practice way: the reference shows one fixed lesson, one fixed topic list and one fixed question set. In the real app, every subject label, hero lesson, strand, topic card, mastery bar and practice question must come from the learner's saved level and pathway and the curriculum rows for it. Mathematics is the only subject today. Primary 6 Algebra must show Algebra, not Fractions. When the learner changes level, pathway or topic, the hero, mastery, topic list and practice all change to match. The three practice ways in the mode chooser (Quick quiz, Word problems, Step-by-step guided) must each give questions that fit the chosen topic and level. Where a way or topic has no real question template yet, show an honest message instead of a question from another topic.
- Data rules: real data comes from the worker only (`/api/me/summary` and the saved profile). Never show the reference's example name, points, streak, percentages, mastery, recent work, leaderboard names or tutor replies. Where a feature has no saved data or backend yet (points, streak, chill corner, stories, pet shop, study circle, AI tutor), keep its place in the layout and show a simple honest coming soon or empty state. Keep the public cover page and the admin dashboard working.
- Done when: the signed-in app matches the reference format at desktop and mobile width, every nav item opens its view, the hero, topics, mastery and practice all match the saved level, pathway and chosen topic, a student with attempts sees real data and a new student sees honest empty states, sign-out works, tests cover the shell, the home data states, the topic chooser and the level and topic matching, `npm run verify` passes and CI gate is green.
- Checks: `npm run verify` inside `medhora/`, plus CI gate green.

#### Agent report
Not started yet.

Freebuff verified: PR #194 CI gate green on head a378344 (Medhora verify: lint, typecheck, 7 test files, 48 tests, build). Freebuff fixed the shell test to await the sidebar and corrected the curriculum fixture import. Merged as 10da4ca and deployed live (run 52919458221). Live: /, /practice and /admin return 200. Done.

## Safety rules

- S11. Anyone Gopal or a collaborator names may merge, whether a person or an agent. The required `CI gate` check stays on. Nobody may switch it off or bypass it to merge.
- S12. Whoever merges notes in the pull request which instruction from Gopal they acted on.
- S13. Freebuff checks every merge it did not make.
- S14. Changes to the deploy workflows, migrations, sign-in and safety checks are risky changes. Freebuff merges those, unless Gopal says otherwise for that specific pull request.
- S15. Each agent opens pull requests and commits under one GitHub account, named in its task.
