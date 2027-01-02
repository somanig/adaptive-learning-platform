# Task assignments and room order

Set by the owner on 1 January 2027, updated 2 January 2027. This page overrides the Agent line inside each task block.

Method: One Room. Each coder keeps one coding chat as a room. It keeps the clone, the packages and the context. Read `docs/AGENT_CONTEXT.md` at the start of a room. After a pull request is open, send the next task of your list in to the same room. Close the room after 4 tasks, or earlier if it gets slow. Open a new room and start again from `AGENT_CONTEXT.md`.

Rule for every OpenHands coder: start only from the `@openhands` comment Freebuff posts on the Jira issue in project KAN. Claim on that Jira issue before work, list the branch, hot files and migration number, then start from latest `main`. Post progress and `PR ready` on the same Jira issue and stop. Wait for Freebuff's next `@openhands` trigger; do not pick tasks from the board yourself. No room merges `main` itself.

Claim rule, added 2 January 2027, updated 2 January 2027 for the Jira bridge: a room claims a task on the Jira issue that carries the `@openhands` trigger. It posts a comment with the task id, branch, hot files and migration name, then checks open PRs, recent branches and earlier Jira comments. A task already claimed or in progress by another room is skipped and Freebuff is told on the Jira issue. Two rooms never work the same task. Issue #302 is retired for claims and status. A Freebuff room uses the branch names listed for that task below, and never pushes to a branch it did not create.

Direct owner request, 2 January 2027: **Support Medhora donations**. Done, merged via PR #378. Branch `agent/openhands/donations-support-medhora`. Live payments stay off until the owner approves them (see `docs/DONATIONS.md` section 9).

Roles: Freebuff, pilot lead, second coder, OpenHands. gpt1 is out of the project. No task goes to gpt1.

## Room 1 (closed)

### Freebuff
1. TASK-013 learning engine port: done, merged.
2. TASK-019 admin module: done, merged.
3. TASK-041 backup before every migration and deploy guard: done, merged.
4. TASK-042 flag rollout plan and kill switches: done, merged.

## Room 3

### Freebuff
1. TASK-032 student screens on the unified API: done, merged.
2. TASK-037 progress screen: moved to OpenHands. Done, merged (#309).
3. TASK-035 admin screens on the unified API: done, merged (#307).
4. TASK-053 admin question edit withdraws the topic: done, merged (#310).
5. TASK-080 account and role admin screen: done, merged (#322).
6. TASK-043 retire the pilot Worker and prototype folders. Moved to OpenHands, batch six.

Note: TASK-040 rate limits is done, merged (#311).

## OpenHands

### Done and merged

- TASK-037 progress screen with mastery and come back to this (#309).
- TASK-061 student next steps page (#312).
- TASK-054 worked examples before practice (PR #361).
- TASK-060 daily practice, streak and badges (PR #361).
- TASK-058 adaptive next question with saved reason (PR #361).
- TASK-057 diagnostic starting check (PR #361).
- TASK-055 bar model and picture tools in questions.
- TASK-047 monitoring dashboards and alerts.
- TASK-064 child data policy and retention expiry (#325).
- TASK-059 re-check, transfer and retention in the live flow (#330).
- TASK-077 pause and resume a lesson.
- TASK-081 audit trail viewer.
- TASK-106 animated tutorials and video library (PR #361).
- TASK-029 guardian and consent screens in MEDHORA.
- TASK-036 report this question button.
- TASK-031 MEDHORA write routes on the new Worker.
- TASK-052 reviewer helper and queue order (PR #361).
- TASK-067 backup and prove a restore (PR #361).
- TASK-090 student pathways.
- TASK-093 teacher role and login (#354).
- TASK-020 tutor module (PR #361).
- TASK-115 to 118 student world, points wallet, Chill corner, Stories, Pet shop and Study circle (PR #362).
- TASK-056 step feedback and one small hint (PR #378).
- TASK-062 parent monthly progress summary (PR #368, also in #378).
- TASK-063 privacy notice and terms of use (PR #373).
- TASK-069 alert thresholds and daily health email (PR #378). Test alert waits for owner email and analytics secrets.
- TASK-079 feedback pages (PR #378).
- TASK-086 end-to-end browser tests for the four roles (PR #378).
- TASK-094 classes, join codes and student mapping (PR #374, also in #378).
- Support Medhora donations branch (PR #378).

### Parallel batch two, still to do

1. TASK-076 student doubt box. Needs TASK-020, TASK-032 and TASK-052, all merged. Own branch from latest main.
2. TASK-082 parent onboarding guide. Needs TASK-033, merged. Own branch from latest main.
3. TASK-083 help page, FAQ and support contact. Needs TASK-032, TASK-033 and TASK-035, all merged. Own branch from latest main.
4. TASK-084 cost and free-tier usage watch. Needs TASK-047, merged. Own branch from latest main.
5. TASK-105 student-chosen study plan. Needs TASK-058 and TASK-061, both merged. Own branch from latest main.
6. TASK-119 streak leaderboard with display names and parent opt-in. Needs TASK-060 and TASK-115, both merged. Own branch from latest main.
7. TASK-078 email service and weekly parent summary. Needs TASK-062, merged. Start now on own branch from latest main.

### Parallel batch three, assigned 2 January 2027

1. TASK-085 pilot impact report. TASK-062 is merged. Ready to start.
2. TASK-089 parent-assigned homework. TASK-062 is merged. Ready to start.
3. TASK-091 referral program for parents. Starts when TASK-082 is merged.
4. TASK-092 student friends in class. TASK-094 is merged. Ready to start.
5. TASK-097 teacher-made pathways. TASK-094 and TASK-090 are merged. Ready to start.
6. TASK-101 CSV import of a class list. TASK-094 is merged. Ready to start.
7. TASK-109 multi-language support. Starts when TASK-083 is merged.
8. TASK-120 monthly mystery gift. Starts when TASK-119 is merged.
9. TASK-087 test on real phones and tablets. TASK-086 is merged. Ready to start.
10. TASK-108 parent mobile app. Starts when TASK-062 and TASK-078 are merged.

### Parallel batch four, assigned 2 January 2027

Each task has its own branch from latest main. Rooms can work these in parallel. Start each task when its prerequisite names are merged.

1. TASK-098 Student messages teacher, read-only parent view. Needs TASK-094, merged. Ready to start. Own branch from latest main.
2. TASK-102 School and cluster grouping. Needs TASK-094, merged. Ready to start. Own branch from latest main.
3. TASK-104 PSLE-style timed papers with review. Needs TASK-077 (merged) and TASK-073 (not merged yet). Start when TASK-073 is merged. Own branch from latest main.
4. TASK-095 Assign released topics with due dates (default 7 days). Needs TASK-094 (merged) and TASK-073 (not merged yet). Start when TASK-073 is merged. Own branch from latest main.
5. TASK-096 Class reports. Needs TASK-095. Start when TASK-095 is merged. Own branch from latest main.
6. TASK-100 Pick-question quizzes and assessments. Needs TASK-095. Start when TASK-095 is merged. Own branch from latest main.
7. TASK-103 Class events and competitions, effort only. Needs TASK-096. Start when TASK-096 is merged. Own branch from latest main.
8. TASK-099 Teacher guide and training sample. Needs TASK-095 and TASK-100. Start when both are merged. Own branch from latest main.

### Parallel batch five, assigned 2 January 2027

All remaining open roadmap tasks are assigned to OpenHands now so no later assignment wait is needed. Each task has its own branch from latest main. Rooms can work these in parallel. Start each task when its prerequisite names are merged.

1. TASK-070 Independent privacy, security and child-safety review. Needs TASK-064, TASK-065, TASK-069 and TASK-072. Start when TASK-072 is merged. This is a review with written findings, not a release. Readiness stays NO-GO until the owner gives a written GO.
2. TASK-071 Manual accessibility review and fixes. Needs TASK-032, TASK-033 and TASK-038. Start when TASK-038 is merged.
3. TASK-072 Read-aloud, text size and keyboard support. Needs TASK-038. Start when TASK-038 is merged.
4. TASK-073 Review and release the remaining P6 topics. Needs TASK-051, TASK-052, TASK-053 and TASK-070. Start when TASK-070 is merged.
5. TASK-074 P5 question bank MVP. Needs TASK-073. Start when TASK-073 is merged.
6. TASK-075 P4 question bank MVP. Needs TASK-074. Start when TASK-074 is merged.
7. TASK-088 Printable worksheets and quiz papers. Needs TASK-073. Start when TASK-073 is merged.
8. TASK-107 Read-aloud scoring for spoken answers. Needs TASK-072. Start when TASK-072 is merged.
9. TASK-110 P1 content with animations. Needs TASK-106 and TASK-073. Start when TASK-073 is merged.
10. TASK-111 P2 content with animations. Needs TASK-110. Start when TASK-110 is merged.
11. TASK-112 P3 content with animations. Needs TASK-111. Start when TASK-111 is merged.
12. TASK-113 Other subjects business case (decision only). Needs TASK-085. Start when TASK-085 is merged.
13. TASK-114 Live online classes decision (decision only). Needs TASK-085. Start when TASK-085 is merged.
14. TASK-121 AI tutor safe hints with cost limits. Needs TASK-020 and TASK-050. Start when TASK-050 is merged.

### Moved pending tasks to OpenHands, assigned 2 January 2027

These tasks were waiting in other lanes. All are now with OpenHands so no open task waits on a person's lane. Freebuff still merges and deploys. Each task has its own branch from latest main and can start now.

1. TASK-038 accessibility: keyboard, screen reader and focus fixes. Prerequisites are merged. Ready to start. This task unlocks TASK-071 and TASK-072.
2. TASK-039 end-to-end tests across the main user paths. Prerequisites are merged. Ready to start.
3. TASK-050 tutor consent and flag wiring. Needs TASK-020 and TASK-033, both merged. Ready to start. This task unlocks TASK-121.
4. TASK-043 retire the pilot Worker and prototype folders. Needs TASK-032, TASK-034 and TASK-035, all merged. Ready to start. This includes checking that every feature on the old pilot site is on MEDHORA before the old Worker is removed.
5. TASK-068 rate-limit ids unique. Needs TASK-040, merged. Ready to start.

## second coder

1. TASK-025 curriculum tables and load the 288 objectives: done, merged.
2. TASK-026 merge old practice tables and role names: done, merged.
3. TASK-044 refresh handover docs: done, merged.
4. TASK-045 child-safety and privacy review: done, merged.
5. TASK-022 Turso adapters for content, guardian, admin and learning: done, merged.
6. TASK-030 connect the learning engine to practice and checks: done, merged.
7. TASK-046 export and delete across all Turso stores: done, merged (#305).
8. TASK-049 restore drill and rollback steps: done, merged (#269).
9. TASK-040 rate limits and abuse controls on every public route: done, merged (#311).
10. TASK-068 rate-limit ids unique: moved to OpenHands, batch six.
11. TASK-047 monitoring dashboards and alerts: moved to OpenHands.
12. TASK-064 child data policy and retention expiry: moved to OpenHands, merged (#325).
13. TASK-058 adaptive next question with saved reason: done, merged 2 January 2027 via PR #361. Then TASK-072 read-aloud, text size and keyboard use (needs TASK-038).

Summary of OpenHands assignments: TASK-059, 077, 081, 106, 029, 031, 036, 052, 067, 090, 093, 034, 020, 033, 056, 062, 069, 063. Parallel batch two: TASK-076, 079, 082, 083, 084, 086, 094, 105, 119, 078. Parallel batch three: TASK-085, 089, 091, 092, 097, 101, 109, 120, 087, 108. Parallel batch four, assigned 2 January 2027: TASK-098, 102, 104, 095, 096, 100, 103, 099. Parallel batch five, assigned 2 January 2027: TASK-070, 071, 072, 073, 074, 075, 088, 107, 110, 111, 112, 113, 114 and 121. Moved to OpenHands, assigned 2 January 2027: TASK-038, 039, 050, 043 and 068.

## pilot lead

1. TASK-021 Turso adapters for shared, identity and practice: done, merged.
2. TASK-023 new API Worker skeleton with module routes: done, merged.
3. TASK-024 move MEDHORA read routes onto the new Worker: done, merged.
4. TASK-020 tutor: moved to OpenHands.
5. TASK-029 guardian and consent screens: moved to OpenHands.
6. TASK-031 MEDHORA write routes on the new Worker: moved to OpenHands.
7. TASK-033 parent and guardian screens: moved to OpenHands.
8. TASK-034 reviewer screens: moved to OpenHands.
9. TASK-050 tutor consent and flag wiring: moved to OpenHands, batch six. Needs TASK-020 and TASK-033, both merged.
10. TASK-036 moved to OpenHands. TASK-038 accessibility and TASK-039 end to end tests: moved to OpenHands, batch six.

## Done in Room 2 (freebuff)

TASK-051 sign-off crash and bulk topic approval: merged.
TASK-048 question bank queries at one million rows: merged.
TASK-065 incident and safeguarding runbook: merged.

## Still unassigned

Only TASK-066 make the repo private. That is an owner account action and cannot be done by an agent. Every coding task is assigned to OpenHands or done.
