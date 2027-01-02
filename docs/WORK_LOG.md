## 2027-01-02 - Integrator - PRs #393-#404 status and merges

- Merged on 2 January 2027: TASK-119 streak leaderboard via PR #401 (merge 65c050a), live in deploy run 53312749760. TASK-105 student-chosen study plan via PR #400 (merge ee5e0a6), live in deploy run 53307796415. TASK-076 student doubt box via PR #395 (merge 65ad85a), live in deploy run 53300943645. TASK-082 parent onboarding guide via PR #394 (merge d219f38), live in deploy run 53300943645. TASK-043 retire the pilot Worker and prototype folders via PR #398 (merge 140d45a), removing about 97,700 lines of old pilot code; no product code change. Earlier today on main: TASK-073 (#392, cee0672), TASK-068 (#391, e8cd59e), TASK-083 prerequisite docs, TASK-070 (#388), TASK-071 (#390).
- New migrations on main: 0020 (practice_answer_tries, tutor_hint_calls), 0021 (student_doubts), 0023 (study_plans), 0024 (leaderboard_nicknames, leaderboard_opt_ins). Migration 0022 (usage_limits) is in open PR #399, not on main.
- New routes live: GET/POST /api/me/doubts, GET /api/review-doubts, POST /api/review-doubts/{id}, GET/POST /api/study-plan, GET /api/leaderboard, POST /api/leaderboard/nickname, POST /api/guardian/leaderboard.
- Open PRs, not merged: #393 (TASK-083 help page, ready for review, conflicts), #396 (TASK-074 P5 bank, draft, 9 of 33 topics), #397 (TASK-050 tutor consent, draft), #399 (TASK-084 usage watch, ready for review, conflicts), #402 (TASK-092 friends, draft), #404 (TASK-101 CSV import, draft).
- Automation: OpenHands is now started manually by the owner only; no automated or scheduled triggers; Jira poller off. Freebuff checks PRs, runs CI, resolves conflicts where it can, merges and deploys.
- Readiness stays NO-GO until the owner gives a written GO before the first real child. 23 topics x 160 questions, no topics released to real children yet.

## 2027-01-02 - OpenHands - TASK-094 classes, join codes and student mapping

- What: a teacher creates a class and gets a six-character join code. A learner joins from the new `My class` area in the student shell. The teacher opens the roster from `/teacher` and sees the learner's display name, primary level and join date. A learner can leave, and the roster updates. Another teacher's class answers 404; a student cannot create a class and a teacher cannot join one.
- Add-only storage: `medhora/migrations/0019_classes.sql` creates `classes` and `class_members`. No existing table or column is dropped or changed. The migration is on the branch and has not been run against Turso.
- Privacy: the roster query joins only the display name and primary level. It never selects email, age, answers, scores or progress. A class membership is not guardian consent.
## 2027-01-02 - OpenHands - TASK-069 alert thresholds and daily health email

- What: the daily Worker cron now sends one plain-text health email to the owner. It covers the last 24 hours and alerts when server errors are 5% or more of requests, or when no correct practice answer was recorded. The message carries aggregate counts and fixed reasons only; no learner id, name, answer, score or progress is included.
- Data: request and 5xx totals come from Cloudflare Workers Analytics for `CLOUDFLARE_WORKER_NAME` (default `medhora`); successful answers are counted from the live `practice_attempts` table. Sender, receiver, email relay and analytics values are secrets. Missing values skip the health tick and never stop retention.
- Test path: `npm run health:test-email` sends a synthetic alert through the same transport after the four email secrets are set. No live send, deployment or production-data write was made from this room.
- Files:

| File | Change | Purpose | Lines now | Tests covering it |
|---|---|---|---|---|
| `medhora/migrations/0019_classes.sql` | added | add-only classes and learner mapping | 24 | `medhora/tests/classes.test.ts` |
| `medhora/worker/access.ts` | added | teacher/admin and student checks shared by class and world routes | 23 | `medhora/tests/classes.test.ts`, `medhora/tests/world-points.test.ts` |
| `medhora/worker/joinCode.ts` | added | one six-character join-code generator and reader | 12 | `medhora/tests/classes.test.ts`, `medhora/tests/world-points.test.ts` |
| `medhora/worker/classes.ts` | added | create, list, join, leave and roster handlers with role and ownership checks | 206 | `medhora/tests/classes.test.ts` |
| `medhora/worker/studyCircle.ts` | changed | reuse the shared join-code helper | 285 | `medhora/tests/world-points.test.ts` |
| `medhora/worker/world.ts` | changed | reuse the shared student check | 115 | `medhora/tests/world-points.test.ts`, `medhora/tests/student-world-ui.test.tsx` |
| `medhora/worker/index.ts` | changed | `/api/classes` route block and shared teacher check | 1187 | `medhora/tests/classes.test.ts`, `medhora/tests/account-admin.test.ts` |
| `medhora/src/lib/classApi.ts` | added | class request types and client calls | 55 | `medhora/tests/teacher-classes.test.tsx`, `medhora/tests/student-class.test.tsx` |
| `medhora/src/components/TeacherClasses.tsx` | added | teacher create, join code, roster and empty/error states | 160 | `medhora/tests/teacher-classes.test.tsx` |
| `medhora/src/components/StudentClassPage.tsx` | added | student join, class list and leave | 144 | `medhora/tests/student-class.test.tsx` |
| `medhora/src/components/class-pages.css` | added | class forms, roster and student page styles | 170 | none (visual only) |
| `medhora/src/pages/TeacherPage.tsx` | changed | render the real class panel instead of the empty placeholder | 221 | `medhora/tests/teacher-page.test.tsx` |
| `medhora/src/components/StudentAppShell.tsx` | changed | `My class` navigation and page | 350 | `medhora/tests/student-class.test.tsx` |
| `medhora/tests/classes.test.ts` | added | create, join, roster, ownership, duplicate, leave and validation | 167 | this file |
| `medhora/tests/teacher-classes.test.tsx` | added | teacher list, create and roster UI | 58 | this file |
| `medhora/tests/student-class.test.tsx` | added | student join, leave and error UI | 59 | this file |
| `docs/DATABASE.md` | changed | class tables and privacy boundary | 34 | not applicable (documentation) |
| `docs/HANDOVER.md` | changed | migration range includes 0019 | 322 | not applicable (documentation) |
| `medhora/README.md` | changed | class workspace and API calls | 430 | not applicable (documentation) |
| `docs/WORK_LOG.md` | changed | this entry | 261 | not applicable (documentation) |
| `docs/AGENT_STATE.md` | changed | records TASK-094 progress | 48 | not applicable (documentation) |
| `docs/tasks/ASSIGNMENTS.md` | changed | marks TASK-094 drafted | 123 | not applicable (documentation) |

- Checks: MEDHORA `npm run lint` pass with the two existing `TopicVideo` warnings, `npm run typecheck` pass, `npm run test` 450 pass, `npm run build` pass. Root `npm run lint` pass, `npm run question-bank:validate-drafts` pass (230 files, 8,800 questions), `npm run build` pass, `npm run test` 64 checks pass, `npx tsx --test tests/*.test.ts` 176 pass. GitHub `CI gate` passed for PR #374, with the Medhora checks job successful.
- Rule exceptions: F4, `medhora/worker/index.ts` was already over 500 lines and grew by 8 lines for the class route block and the shared teacher-check call. No new package (D3 not used). `docs/ARCHITECTURE.md` was not changed because the handover marks it owner-only.
- Branch: `agent/openhands/task-094-classes-join-codes`, PR #374 (draft). No live Firestore or Turso write, migration run, rules deploy or hosting deploy was performed.
| `api/shared/health.ts` | added | 24-hour health rule | 68 | `api/shared/tests/health.test.ts` |
| `api/shared/email.ts` | added | email port | 18 | typecheck |
| `api/shared/healthEmail.ts` | added | plain-text email builder | 55 | `api/shared/tests/healthEmail.test.ts` |
| `api/shared/index.ts` | changed | export health and email helpers | 13 | typecheck |
| `api/worker/healthEmail.ts` | added | daily job over metrics and sender | 34 | `api/worker/tests/healthEmail.test.ts` |
| `api/worker/scheduledHealth.ts` | added | skip/send/fail scheduled runner | 46 | `api/worker/tests/scheduledHealth.test.ts` |
| `api/worker/healthEmailJob.ts` | added | production job from secrets | 51 | `api/worker/tests/healthEmailJob.test.ts` |
| `api/worker/cloudflareMetrics.ts` | added | Workers Analytics reader | 92 | `api/worker/tests/cloudflareMetrics.test.ts` |
| `api/worker/answerMetrics.ts` | added | successful answer counter | 22 | `api/worker/tests/answerMetrics.test.ts` |
| `api/worker/email.ts` | added | HTTP email transport | 50 | `api/worker/tests/email.test.ts` |
| `api/worker/env.ts` | changed | health and analytics secrets | 24 | typecheck |
| `api/worker/index.ts` | changed | run health email on the daily cron | 49 | worker tests |
| `api/worker/wrangler.jsonc` | changed | cron and secret notes | — | `npm run build:worker` |
| `scripts/sendHealthTestEmail.ts` | added | synthetic alert sender | 30 | `npm run health:test-email` (owner, with secrets) |
| `package.json` | changed | add test-email script | — | script run |
| `api/worker/tests/healthEmail.test.ts` | added | job reads, evaluates and sends | 66 | this file |
| `api/worker/tests/scheduledHealth.test.ts` | added | skip, sent and failed ticks | 61 | this file |
| `api/worker/tests/healthEmailJob.test.ts` | added | factory fails closed on missing secrets | 26 | this file |
| `api/worker/tests/cloudflareMetrics.test.ts` | added | parse, window, provider errors | 82 | this file |
| `api/worker/tests/answerMetrics.test.ts` | added | live table query, datetime window and invalid counts | 81 | this file |
| `api/worker/tests/email.test.ts` | added | message shape, HTTPS guard and provider failure | 55 | this file |
| `api/shared/tests/health.test.ts` | added | thresholds and invalid counts | 47 | this file |
| `api/shared/tests/healthEmail.test.ts` | added | subject, body and address guards | 35 | this file |
| `docs/MONITORING.md` | changed | conditions, secrets and test command | 110 | documentation review |
| `api/shared/README.md`, `api/worker/README.md`, `api/worker/REPORT.md` | changed | health and email notes | — | documentation review |
| `docs/AGENT_STATE.md` | changed | records the active TASK-069 branch | 45 | documentation review |
| `docs/tasks/ASSIGNMENTS.md` | changed | records the active TASK-069 branch | 103 | documentation review |
| `.env.example` | changed | empty placeholders for the owner test email | 63 | documentation review |

- Checks: `npm run test:shared` 57 pass, `npm run test:worker` 159 pass, `npx tsc --noEmit` exit 0. Full verification and CI gate follow on the pull request.
- Rule exceptions: none. All new files are under 500 lines. No new package (D3 not used), no migration, no live send, no deployment.


## 2027-01-02 - Integrator - PR #361 and PR #362

- What: merged eight task branches via PR #361 (squash f240b154): TASK-057 starting check, TASK-054 worked examples, TASK-058 adaptive next question with saved reason, TASK-060 daily task and Singapore-time streak and badges, TASK-020 tutor module, TASK-106 animated tutorials and video library, TASK-067 backup restore drill, TASK-052 reviewer helper flags and queue order. Merged TASK-115 to 118 student world via PR #362 (squash 81f392f2): one points wallet and ledger, Chill corner, Stories, Pet shop and Study circle, plus the teacher study circle panel. Old PRs #313, #314, #317, #328, #339, #343, #345 and #349 closed as merged via #361; #319 closed earlier. No task PR is open now.
- Live: medhora-deploy workflow ran on 81f392f2; bundle assets/index-D7h0ONdN.js; health 200. Routes /api/me/starting-check, /api/world/wallet and /api/world/study-circle/owned answer 401 when signed out.
- Migrations: 0012, 0013, 0014 and 0018 are on main and still need to be applied on Turso if they have not been run yet.
- Branch: docs update branch. Not deployed by this entry.

## 2027-01-02 - OpenHands - TASK-093 teacher role and workspace

- What: added administrator-approved teacher access and a teacher workspace shell at `/teacher`. The account screen and pending-enrollment approval now offer `Teacher`. The Worker resolves an enabled account with an active teacher grant as `teacher`, while `admin` still takes precedence. A teacher signs in and sees the workspace; an account without the grant sees a fail-closed access message. The workspace shows the class, assignment, report and message areas that later teacher tasks will fill, with no learner data before a class is connected.
- Add-only storage: the canonical `users.role` check predates the teacher role, so approval is stored in the new `teacher_accounts` table. No existing table or column is dropped or changed. `GET /api/me` returns the effective role.
- Files:

| File | Change | Purpose | Lines now | Tests covering it |
|---|---|---|---|---|
| `medhora/migrations/0017_teacher_accounts.sql` | added | add-only teacher approval grant | 12 | `medhora/tests/enrollment.test.ts` |
| `medhora/src/pages/TeacherPage.tsx` | added | teacher sign-in, access gate and workspace shell | 228 | `medhora/tests/teacher-page.test.tsx` |
| `medhora/src/styles/teacher-workspace.css` | added | teacher workspace and gate styles | 383 | none (visual only) |
| `medhora/tests/teacher-page.test.tsx` | added | approved teacher, denial, unreadable access and signed-out states | 77 | this file |
| `medhora/worker/accounts.ts` | changed | teacher grant, effective role, approval and revocation | 198 | `medhora/tests/account-admin.test.ts` |
| `medhora/worker/enrollment.ts` | changed | approve a pending request as teacher | 148 | `medhora/tests/enrollment.test.ts` |
| `medhora/worker/index.ts` | changed | teacher role in account PATCH and `/api/me` | 1064 | `medhora/tests/account-admin.test.ts` |
| `medhora/src/App.tsx` | changed | `/teacher` route | 31 | `medhora/tests/teacher-page.test.tsx` |
| `medhora/src/lib/useAdminRedirect.ts` | changed | send teachers to `/teacher` from home and practice | 48 | `medhora/tests/admin-redirect.test.tsx` |
| `medhora/src/pages/AccountsPage.tsx` | changed | teacher option in the account role selector | 119 | `medhora/tests/admin-accounts-screen.test.tsx` |
| `medhora/src/pages/AdminPage.tsx` | changed | teacher option in enrollment approval | 263 | `medhora/tests/admin-page.test.tsx` |
| `medhora/src/pages/LandingPage.tsx` | changed | teacher persona waits for the teacher workspace | 316 | `medhora/tests/landing.test.tsx` |
| `medhora/src/pages/PracticePage.tsx` | changed | teacher persona links to the workspace instead of a coming-soon card | 908 | `medhora/tests/practice.test.tsx` |
| `medhora/tests/landing.test.tsx` | changed | teacher persona hands off to the teacher workspace | 152 | this file |
| `medhora/tests/account-admin.test.ts` | changed | teacher grant and `/api/me` teacher role | 123 | this file |
| `medhora/tests/admin-accounts-screen.test.tsx` | changed | teacher option is visible | 43 | this file |
| `medhora/tests/admin-redirect.test.tsx` | changed | teacher redirect | 99 | this file |
| `medhora/tests/enrollment.test.ts` | changed | teacher approval and active grant | 148 | this file |
| `medhora/tests/practice.test.tsx` | changed | wait for the consent link code before reading it | 390 | this file |
| `medhora/README.md` | changed | teacher workspace and add-only approval | 381 | not applicable (documentation) |
| `docs/ARCHITECTURE.md` | changed | teacher in the role set and effective-role rule | 326 | not applicable (documentation) |
| `docs/HANDOVER.md` | changed | teacher grant and migration range | 285 | not applicable (documentation) |
| `docs/DATABASE.md` | changed | teacher grant table and stored roles | 19 | not applicable (documentation) |
| `docs/AGENT_STATE.md` | changed | records the merged TASK-093 result | 40 | not applicable (documentation) |
| `docs/tasks/ASSIGNMENTS.md` | changed | marks TASK-093 done | 98 | not applicable (documentation) |

- Checks: MEDHORA `npm run verify` pass (lint with two existing `TopicVideo` warnings, typecheck, 43 test files / 294 tests, build 77 modules). Root `npm run lint` pass, `npm run question-bank:validate-drafts` pass (230 files, 8,800 questions), `npm run build` pass, `npm run test` 64 checks pass, `npx tsx --test tests/*.test.ts` 176 pass.
- Rule exceptions: F4, `medhora/worker/index.ts` was already over 500 lines and grew by the teacher role check and effective-role query; `medhora/src/pages/PracticePage.tsx` was already over 500 lines and grew by one line when the coming-soon card became a workspace link. No new package (D3 not used).
- Branch: `agent/openhands/task-093-teacher-role`, PR #354. Merged as `a52b026`. Not deployed.

## 2027-01-02 03:40 SGT - OpenHands - TASK-090 student pathways

- What: the app proposes a route through steps, and a required step finishes only when its evidence rule is met. A due revisit becomes one retention step. Practice answers can move a route along, but a step that claims independence needs a released bank question in a check session. `finishStep` re-reads the evidence and refuses an unmet required step instead of trusting the caller.
- Files: `api/learning/pathwayPlan.ts`, `api/learning/pathwayEvidence.ts`, `api/learning/pathwayProgress.ts`, `api/learning/ports.ts`, `api/learning/memory.ts`, `api/learning/index.ts`, `api/learning/migrations/0002_learning_pathways.sql`, `api/learning/tests/pathway{Proposal,Evidence,Progress}.test.ts`, `api/learning/README.md`.
- Checks: pathway suite 36 tests pass, `npm run test:learning` pass, `npm run test:unit` pass, typecheck, lint, build, drafts, docs links clean.
- Open: the route has no HTTP endpoint yet; `api/worker/routes/learning.ts` answers 501 until TASK-030. The migration is add-only and unrun.

## 2026-12-31 - OpenHands - TASK-055 bar models and pictures inside questions
## 2027-01-02 04:55 SGT - OpenHands - TASK-079 feedback, API side

- What: a signed-in member sends feedback, reads only their own, and an enabled admin answers it from the inbox. The sender comes from the signed-in actor, never the request body, and one reply per entry is kept so a sender never loses what they read. The reply is saved with its audit line in one call, and the audit line holds no message or reply words.
- Files: `api/admin/feedback.ts`, `api/admin/ports.ts`, `api/admin/roles.ts`, `api/admin/memory.ts`, `api/admin/index.ts`, `api/admin/migrations/0001_feedback.sql`, `api/admin/tests/feedback.test.ts`, `api/admin/README.md`.
- Checks: feedback suite 12 tests pass, `npm run test:admin` pass, `npm run test:unit` pass, typecheck, lint, build, drafts, docs links clean.
- Open: the screens wait for TASK-032 and TASK-033. No route is added to `api/worker` in this task.

## 2027-01-01 - OpenHands - TASK-055 bar models and pictures inside questions

- What: a generated question can now carry an optional `diagram` field that is drawn from the numbers the question already uses, so the student sees a bar model or a simple picture inside the question, with no image files. Six generator templates attach one: addition (part-whole bar), subtraction (one part known), multiplication (equal groups), division (whole shared into groups), fraction addition (two bars of equal parts) and ratio (comparison bars). The Worker reads the stored diagram back as untrusted data and drops anything outside the drawing limits before it reaches the browser, and the student app draws the result as SVG with a screen-reader description.
- Add-only: the diagram rides inside the existing `practice_questions.question_json`, so no migration was needed and no existing field changed. A question without a diagram behaves exactly as before.
- Files: `medhora/shared/questionDiagram.ts` (new), `medhora/src/components/QuestionDiagram.tsx` (new), `medhora/src/styles/question-diagram.css` (new), `medhora/tests/question-diagram.test.ts` (new), `medhora/tests/practice-diagram.test.tsx` (new), `medhora/tests/practice-diagram-route.test.ts` (new), and small changes to `medhora/shared/questionGenerator.ts`, `medhora/worker/index.ts` and `medhora/src/pages/PracticePage.tsx`.
- File table:

| File | Change | Purpose | Lines now | Tests covering it |
|---|---|---|---|---|
| `medhora/shared/questionDiagram.ts` | added | diagram data types, builders from numbers, untrusted-data reader, screen-reader description | 289 | `medhora/tests/question-diagram.test.ts` |
| `medhora/src/components/QuestionDiagram.tsx` | added | draws a diagram as SVG | 137 | `medhora/tests/practice-diagram.test.tsx` |
| `medhora/src/styles/question-diagram.css` | added | diagram styles | 80 | none (visual only) |
| `medhora/tests/question-diagram.test.ts` | added | builders, drawing limits, reader rejects bad data, generator round trip | 171 | this file |
| `medhora/tests/practice-diagram.test.tsx` | added | the practice screen shows a bar model and still marks the answer | 146 | this file |
| `medhora/tests/practice-diagram-route.test.ts` | added | the route serves a readable diagram and drops a broken one | 98 | this file |
| `medhora/shared/questionGenerator.ts` | changed | optional `diagram` on `Question`; six templates attach one | 800 | `medhora/tests/question-diagram.test.ts`, `medhora/tests/generator.test.ts` |
| `medhora/worker/index.ts` | changed | reads the diagram as untrusted data before serving it | 910 | `medhora/tests/practice-diagram-route.test.ts`, `medhora/tests/auth.test.ts` |
| `medhora/src/pages/PracticePage.tsx` | changed | draws the diagram above the question text | 761 | `medhora/tests/practice-diagram.test.tsx`, `medhora/tests/practice.test.tsx` |

- Checks: root `npm run lint` pass, `npm run question-bank:validate-drafts` pass, `npm run build` pass, `npm run test` 64 checks pass, `tests/*.test.ts` 174 pass. Medhora `npm run lint` pass (two existing TopicVideo warnings), `npm run typecheck` pass, `npm run test` 212 pass, `npm run build` pass.
- Rule exceptions: F4, `medhora/shared/questionGenerator.ts` was already 789 lines and grew by 11 lines, because the diagrams belong with the numbers each template makes; `medhora/worker/index.ts` was already 907 lines and grew by 5 lines to validate the diagram at the boundary. No new package (D3 not used).
- Branch: `agent/openhands/task-055-question-diagrams`. Not merged, not deployed.

## 2026-12-31 - Freebuff - TASK-011 merge rules and architecture doc

- Added docs/ARCHITECTURE.md (MEDHORA Architecture Design v1.1) with Gopal-only change line. Added .github/pull_request_template.md. Updated AGENT_TASKS.md with TASK-011 and TASK-012 blocks, parallel tasks, architecture section per task, Freebuff merges by default, and safety rules S11-S15. Updated PROTOCOL.md and HANDOVER.md section 18. Made Turso the system of record in README.md, AGENT_STATE.md, HANDOVER.md. Marked PRODUCT_IMPROVEMENT_ROADMAP.md as superseded. Branch agent/freebuff/task-011-rules.

## 2026-12-31 - Freebuff - Handover refreshed for the new member

- Refreshed `docs/HANDOVER.md` so a new developer can start today. Fixed the wrong D1 system-of-record statements (the live database is Turso). Added the two live apps (old P6 pilot and Medhora), how to run and check Medhora, the Medhora Worker API routes, Turso and Medhora migrations, the `medhora-deploy.yml` workflow, the Gopal / gpt1 / Buffy work loop, the done list for TASK-002 to TASK-008, the open TASK-009 and known gaps, and account and secret names (no values). Branch `docs/handover-current-state`.

## 2026-12-31 - Freebuff - TASK-008 review, PR #194 merged and deployed

- Freebuff verified: PR #194 CI gate green on head a378344 (Medhora verify: lint, typecheck, 7 test files, 48 tests, build). Freebuff fixed the shell test to await the sidebar and corrected the curriculum fixture import.
- Merged as 10da4ca and deployed live (run 52919458221). Live: /, /practice and /admin return 200. Done.

## 2026-12-31 - Freebuff - TASK-005 review, PR #192 merged and deployed, TASK-008 opened

- TASK-005 by ChatGPT, PR #192: `GET /api/me/summary`, signed-in student home real data, `/admin` workspace with role-checked `/api/admin/*` routes and student level/pathway update.
- CI on PR head failed once on lint (unused `waitFor` import in `medhora/tests/admin-page.test.tsx`), then on the UI test asserting counts before summary loaded and matching `288` instead of the combined `18 / 288` text. Freebuff fixed the test (commits 3d7d5c2, 6d82b90, 89e6263) and confirmed all 47 tests pass locally. CI gate green on 89e6263.
- Merged as b5a26d2. CI gate green on main. Dispatched medhora-deploy.yml run 52913957353, approved production, deploy succeeded. Live check: home 200, /api/me/summary 401 without sign-in, /api/admin/summary 401 without sign-in.
- Board: TASK-005 set to done. TASK-008 set to open for ChatGPT on branch gpt/medhora-app-shell.

## 2026-12-31 - ChatGPT - TASK-005 / PR #192

- What: added the UID-scoped `GET /api/me/summary` Worker endpoint; connected the signed-in student home to real attempts, correct/incorrect counts, distinct topics, topic accuracy, recent attempts and seven-day activity; added the server-authorised `/admin` workspace with aggregate counts, student search/detail and the sole permitted level/pathway update. Admin student records use the existing `medhora_profiles` table created by TASK-007. No new database or migration.
- Files: `medhora/worker/index.ts`, `medhora/src/lib/api.ts`, `medhora/src/pages/AdminPage.tsx`, `medhora/src/pages/LandingPage.tsx`, `medhora/src/App.tsx`, `medhora/src/styles/global.css`, `medhora/tests/admin.test.ts`, `medhora/tests/admin-page.test.tsx`, `medhora/tests/landing.test.tsx`, `medhora/README.md`.
- Branch / PR: `gpt/medhora-admin`, [PR #192](https://github.com/somanig/adaptive-learning-platform/pull/192), latest code head `ddc709e204835f4ebdb53f161145a57aede51762` before this documentation update.
- Checks: source and query paths reviewed. Local `npm run verify` not run because the runtime could not resolve `github.com` for a checkout. No Cloud CI run was present for the latest code head at the time of checking; Freebuff exact-head verification remains pending.
- Open: Freebuff review and required CI gate. No merge, live database access, migration or deployment.

## 2026-12-31 - Freebuff - TASK-007 review, PR #190 merged and deployed, TASK-005 opened

- TASK-007 by ChatGPT, PR #190: onboarding profile (migration 0005), GET/PUT /api/me/profile, profile-gated practice by saved level and pathway, topic picker, P6 Algebra solve-for-x fixes.
- CI on PR head f454a2a failed one UI test: the picker rotates among a topic's rows, the test expected the first row. Freebuff fixed the test to accept any exact P6 Standard Algebra row id (commit 8c008b4). CI gate green on 8c008b4 (35 tests).
- Merged as 2e71420. CI gate green on main. Dispatched medhora-deploy.yml run 52910395852, approved production, deploy succeeded with migration 0005. Live check: home 200, /api/me/profile 401 without sign-in, /api/health ok.
- Board: TASK-007 set to done. TASK-005 set to open for ChatGPT on branch gpt/medhora-admin. TASK-008 stays queued behind TASK-005.

## 2026-12-31 - ChatGPT - TASK-007 onboarding and topic-aware practice

- What: implemented signed-in MEDHORA profile onboarding and editing, parent/teacher coming-soon routing with optional student practice, profile-scoped topic selection and Worker enforcement, and topic-specific generator corrections for P6 Algebra, fractions/decimals, area of triangle, and graph/table topics.
- Files: `medhora/migrations/0005_medhora_profiles.sql`, `medhora/worker/index.ts`, `medhora/src/pages/PracticePage.tsx`, `medhora/src/styles/global.css`, `medhora/shared/questionGenerator.ts`, `medhora/tests/auth.test.ts`, `medhora/tests/generator.test.ts`, `medhora/tests/practice.test.tsx`.
- Branch / PR: `gpt/medhora-onboarding`, [PR #190](https://github.com/somanig/adaptive-learning-platform/pull/190), exact verified head `43d4361d5fb6abc0364aa4941158cdda3927979e`.
- Checks: `npm run verify` passed — ESLint, typecheck, 5 test files / 35 tests, production build. Cloud CI [#52909448692](https://github.com/somanig/adaptive-learning-platform/actions/runs/52909448692) passed Medhora checks and required `CI gate` on the exact head.
- Known gaps: parent/teacher dashboards remain coming soon; some measurement, angle and fraction four-operations templates are topic-level rather than objective-specific and need further curriculum refinement/human review.
- Status: review. No merge, live migration or deployment.

## 2026-12-31 - Freebuff - TASK-008 scope: subject and practice way follow the learner

- Owner: "Change the subject and practice way accordingly." TASK-008 now says the subject labels, hero lesson, strands, topics, mastery and practice questions must all come from the saved level and pathway and the curriculum rows. P6 Algebra shows Algebra, not Fractions. The three practice ways in the mode chooser must each fit the chosen topic and level, with an honest message when a template does not exist.

## 2026-12-31 - Freebuff - Student app reference added, TASK-008 queued

- Owner shared the signed-in Medhora app mock (sidebar format) and said: "We have to use at least 95% of this format." Recorded the format in `docs/design/reference/medhora-student-app.md`, with truth rules: real data only, honest coming soon states for features not built yet.
- Board: TASK-008 added and queued behind TASK-005, because it needs `/api/me/summary` for real home data. TASK-007 stays open for ChatGPT.

## 2026-12-31 - Freebuff - TASK-006 review, PR #186 merged and deployed, TASK-007 opened

- TASK-006 cover rebuild by ChatGPT, PR #186. Checked: CI gate green on head d7306c8 (Medhora verify passed, 4 test files, 19 tests). All changes under `medhora/` plus board and work log. Honest content only, no fake numbers or dead forms.
- Merged as c05bbb1. Cloud CI gate green on main. Dispatched medhora-deploy.yml run 52906066313, approved production, deploy succeeded. Live check: medhora.gksomani.workers.dev returns 200, new title, /api/health ok. Cover screenshot checked at mobile width.
- Board: TASK-006 set to done. TASK-007 set to open for ChatGPT. TASK-005 stays queued until TASK-007 is merged.

## 2026-12-31 - ChatGPT - TASK-006 MEDHORA public cover rebuild

- What: rebuilt the signed-out MEDHORA landing page to match the NovaStudy visual direction while replacing all reference copy and statistics with true MEDHORA Primary Mathematics pilot facts. Added the porcelain/lavender aurora and dot-grid backdrop, glass sticky nav, gradient hero, labelled illustrative P6 Standard algebra practice preview, bento features, three-step section, curriculum and pathway facts, accessible FAQ, CTA banner and responsive multi-column footer. Removed remote font dependencies; preserved authentication logic, routes, student home and existing API calls.
- Files: `medhora/README.md`, `medhora/index.html`, `src/components/Header.tsx`, `src/components/Footer.tsx`, `src/pages/LandingPage.tsx`, `src/styles/global.css`, `tests/landing.test.tsx`.
- Branch / PR: `gpt/medhora-cover-v2`, [PR #186](https://github.com/somanig/adaptive-learning-platform/pull/186), exact verified head `038b5088f9021adeff71357b5d394b736b53387a`.
- Checks: Cloud CI [#1683](https://github.com/somanig/adaptive-learning-platform/actions/runs/52904790359) passed Medhora `npm run verify` (lint, typecheck, 4 test files / 19 tests, production build) and the required `CI gate`.
- Scope: all code and README changes are under `medhora/`; no API, authentication, database, deployment or dependency changes. The illustrative dashboard preview is labelled and contains no learner data.
- Status: PR remains open and mergeable; no rebase, merge or deployment.

Add the newest entry at the top. One entry per pull request or session. Read the top entries before you start work.

## 2026-12-31 - Freebuff - TASK-004 review, PR #174 and TASK-005 opened

- What: checked ChatGPT's PR #174 for TASK-004 (Medhora cover and student home). Ran `npm install` and `npm run verify` in `medhora/` on the PR head: lint, typecheck, 18 tests and production build passed. Merged as 386acf2 and deployed live.
- Blocker cleared: TASK-005 is now open for ChatGPT on branch `gpt/medhora-admin`. It adds a worker endpoint `GET /api/me/summary` with the signed-in student's real saved data, so the student home shows real progress instead of placeholder text.
- Also: Cloud CI runs Medhora checks on every change, and Medhora-only changes use a fast tier.
- Note: PR #181 replaced this work log with placeholder text by mistake. Restored here.

## 2026-12-31 - ChatGPT - TASK-003 verification follow-up

- What: rechecked the existing Firebase sign-in implementation and its open pull request. No code changes were needed in this follow-up.
- Branch / PR: `gpt/medhora-auth`, [PR #170](https://github.com/somanig/adaptive-learning-platform/pull/170), exact head `da43ef7e9d5ee7df0a3fc6a28e235642d44efe44`.
- Checks: Cloud CI run [#1607](https://github.com/somanig/adaptive-learning-platform/actions/runs/52886818226) completed successfully on that exact head. The full risky-tier job and required `CI gate` passed. The Medhora-specific `cd medhora && npm install && npm run verify` remains unrun; the root workflow does not invoke it and this session cannot resolve GitHub/npm to obtain dependencies.
- Open: TASK-003 remains blocked pending Medhora package verification. No merge or deployment.

## 2026-12-31 - ChatGPT - TASK-003 / PR #170

- What: added Google sign-in and sign-out to Medhora; exposed the Firebase web app's public config through the Worker; verified Firebase ID tokens on both practice endpoints and used the verified UID for practice attempts; removed the temporary development ID and X-User-Id authentication path; added token-auth tests and documented configuration.
- Branch / PR: `gpt/medhora-auth`, [PR #170](https://github.com/somanig/adaptive-learning-platform/pull/170), head `da96b3e3f50e957296106f0edb862c65b9ab09dc` before the task-board report commit.
- Files: 13 files, all under `medhora/` (Worker auth, Firebase client setup, practice and landing screens, tests, package dependencies, styles, README and environment examples).
- Checks: `npm run verify` in `medhora/` was not run. A network-enabled clone attempt failed because this runtime could not resolve `github.com` for a checkout. Cloud CI run #1605 selected the full risky tier and was in progress at the last check; the existing root workflow does not run the Medhora package verification command.
- Open: blocked pending `cd medhora && npm install && npm run verify` in a network-enabled checkout and a green required CI gate. No Firebase Console changes, merge or deployment.

## 2026-12-31 - ChatGPT - TASK-002 / PR #168

- What: added deterministic geometry templates for the 33 previously uncovered Medhora curriculum rows; strengthened the generator coverage test to check ten generated questions per each of the 288 curriculum rows, including answer self-checks and multiple-choice choice membership; documented the local verification command.
- Branch / PR: `gpt/medhora-geometry`, [PR #168](https://github.com/somanig/adaptive-learning-platform/pull/168), head `a5dd29138ce401bcc0c8d5f9ef76938be6b92fc8`.
- Files: `medhora/shared/questionGenerator.ts`, `medhora/tests/generator.test.ts`, `medhora/README.md`.
- Checks: not completed. `npm run verify` in `medhora/` could not be run because this session's runtime could not access GitHub/npm to obtain source and dependencies. Root Cloud CI does not invoke the Medhora package's verify command. Root CI run #1600 had not completed at the last check.
- Blocker: a network-enabled checkout is needed to run `cd medhora && npm install && npm run verify`. No merge or deployment performed.

## 2026-12-31 - ChatGPT - PR #162 CI follow-up

- What: isolated the synthetic browser accessibility journey from the preceding learner journey. The test server now provisions a synthetic student row for each synthetic test identity, preventing the first test's completed question from being consumed by the next test.
- Files: `tests/browser/phase6.spec.mjs`, `scripts/serve-cloudflare-pilot-test.ts`, `docs/AGENT_STATE.md`.
- Checks: previous exact-head Cloud CI passed typecheck, application verification, all TypeScript suites and builds; 16 of 17 browser tests passed. The accessibility journey failed because the shared synthetic learner had already consumed the only seeded question. A fresh full risky CI run is required for this fix.
- Open: await exact-head full Cloud CI and Freebuff review; no merge or deployment.

## 2026-12-31 - ChatGPT - PR #162 follow-up

- What: corrected adaptive question cursor filtering so both purpose discovery and difficulty selection consider only questions with an ordinal strictly greater than the current cursor. This prevents a learner from being sent backwards to an earlier unattempted question.
- Files: `cloudflare/worker.ts`.
- Checks: the prior CI run passed typecheck, application verification, all TypeScript tests, frontend/server build and Cloudflare Worker build; browser smoke tests and Firestore emulator checks were still running when this follow-up was made. A fresh full risky CI run is required for this commit.
- Open: await exact-head full Cloud CI and Freebuff review; no merge or deployment.

# Work log

## 2026-12-31 - ChatGPT - PR #161

- What: improved the MEDHORA P6 student practice flow and applied the MEDHORA visual identity to the pilot UI. Fixed the hard-coded hint limit so the UI follows the actual hint count; prevent advancing to another question before an answer or skip is recorded; show a clear end-of-topic state so students cannot accidentally restart the same question sequence from the beginning.
- Files: `cloudflare/web/main.tsx`, `cloudflare/web/style.css`, `cloudflare/web/index.html`, `docs/AGENT_STATE.md`, `docs/WORK_LOG.md`.
- Checks: source changes inspected; automated checks not run locally because this GitHub-only session has no checked-out repository/runtime. Cloud CI must run the risky tier on the exact PR head.
- Open: full student journey, persisted progress/adaptive selection, all curriculum pathways, AI generation/validation/marking/tutor, personalised video, parent/admin acceptance and child-safety release gates remain incomplete. No production deployment or live data changes.

## 2026-12-31 - Freebuff - Medhora app import

- What: imported the Medhora app into `medhora/`: React + TypeScript + Vite web app, Cloudflare Worker, Turso migrations, 288 curriculum objectives (P1-P6), practice engine, tests and README. Supabase is not used.
- Folder: `medhora/`
- Checks: `npm run verify` passed (lint, typecheck, 12 tests, production build). Covered rows: 255; 33 geometry rows uncovered.
- Open: Firebase sign-in, geometry question templates for the 33 uncovered rows, deployment, AI later.

## 2026-12-31 08:26 SGT - Freebuff - PR #158

- What: after a wrong answer or skip, the student screen shows a walkthrough with the worked solution, the correct answer, and the hint steps.
- Files: `cloudflare/worker.ts`, `cloudflare/web/main.tsx`.
- Checks: local `verify:fast`, CI gate passed.
- Open: worked solutions in the content are one line each. A fuller walkthrough needs better content.

## 2026-12-31 08:12 SGT - Freebuff - PR #155

- What: an admin account can also learn as a student. The role `admin` can call the student endpoints and sees the student section in the UI.
- Files: `cloudflare/worker.ts`, `cloudflare/web/main.tsx`.
- Checks: local typecheck, CI gate passed.
- Also: live database role of somanipoojasg@gmail.com set to admin.

## 2026-12-31 07:56 SGT - Freebuff - PR #155

- What: added the missing `POST /api/signoff-batch/{topicId}` route so "Sign off all passing questions" works.
- Files: `cloudflare/reviewRelease.ts`, `cloudflare/worker.ts`.
- Checks: local typecheck, CI gate passed.
