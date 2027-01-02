# Task assignments and room order

Set by the owner on 1 January 2027, updated 2 January 2027. This page overrides the Agent line inside each task block.

Method: One Room. Each coder keeps one coding chat as a room. It keeps the clone, the packages and the context. Read `docs/AGENT_CONTEXT.md` at the start of a room. After a pull request is open, send the next task of your list in to the same room. Close the room after 4 tasks, or earlier if it gets slow. Open a new room and start again from `AGENT_CONTEXT.md`.

Rule for every coder: take the next task in your list. If its prerequisite is not on `main` yet, wait until it is merged, then start. No room merges `main` itself.

Claim rule, added 2 January 2027: a room claims a task before it starts. It posts a comment on issue #302 or opens a draft PR that names the task and its branch, then checks open PRs, recent branches and claims first. A task already claimed or in progress by another room is skipped and the next task in the list is taken instead. Two rooms never work the same task. A Freebuff room uses the branch names listed for that task below, and never pushes to a branch it did not create.

Direct owner request, 2 January 2027: **Support Medhora donations**. Claimed by OpenHands on branch `agent/openhands/donations-support-medhora` from `main` @ `f240b15`, announced in issue #302. Scope is the donation feature only (`medhora/src/pages/DonatePage.tsx`, `medhora/src/pages/AdminDonationsPage.tsx`, `medhora/src/components/DonationSupport.tsx`, `medhora/src/components/DonationHistory.tsx`, `medhora/worker/donations.ts`, `medhora/worker/donationAdmin.ts`, `medhora/worker/donationRoutes.ts`, `medhora/migrations/0019_donations.sql`, `docs/DONATIONS.md`). It touches the "Support Medhora" modal in `StudentAppShell.tsx` (one block) and adds one header link in `AdminPage.tsx`. It does not touch the points wallet, the learning engine, guardian consent or any task branch. Live payments stay off until the owner approves them (see `docs/DONATIONS.md` section 9).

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
6. TASK-043 retire the pilot Worker and prototype folders. Needs TASK-032, TASK-034 and TASK-035. Waits on TASK-034.

Note: TASK-040 rate limits is done, merged (#311).

## OpenHands

1. TASK-037 progress screen with mastery and come back to this: done, merged (#309).
2. TASK-061 student next steps page: done, merged (#312).
3. TASK-054 worked examples before practice: done, merged 2 January 2027 via PR #361.
4. TASK-060 daily practice, streak and badges: done, merged 2 January 2027 via PR #361.
5. TASK-058 adaptive next question with saved reason: done, merged 2 January 2027 via PR #361.
6. TASK-057 diagnostic starting check: done, merged 2 January 2027 via PR #361.
7. TASK-055 bar model and picture tools in questions: running now, branch `agent/openhands/task-055-bar-model-questions`. Needs TASK-032, merged.
8. TASK-047 monitoring dashboards and alerts: PR #320 open.
9. TASK-064 child data policy and retention expiry: done, merged (#325).
10. TASK-059 re-check, transfer and retention in the live flow: done, merged (#330).
11. TASK-077 pause and resume a lesson: running now, branch `agent/openhands/task-077-pause-resume-lesson`. Needs TASK-032, merged.
12. TASK-081 audit trail viewer: PR #329 open, draft PR #326 also open for the same task. Freebuff also has PR #332 on another branch. Keep one.
13. TASK-106 animated tutorials and video library: done, merged 2 January 2027 via PR #361.
14. TASK-029 guardian and consent screens in MEDHORA: drafted, PR #335 open. Needs TASK-023 and TASK-024, both merged.
15. TASK-036 report this question button: drafted, PR #337 open. Needs TASK-028 and TASK-032, both merged.
16. TASK-031 MEDHORA write routes on the new Worker: drafted, PR #338 open. Needs TASK-024, merged.
17. TASK-052 reviewer helper and queue order: done, merged 2 January 2027 via PR #361. Needs TASK-027, merged.
18. TASK-067 backup and prove a restore: done, merged 2 January 2027 via PR #361. Needs TASK-041 and TASK-049, both merged.
19. TASK-090 student pathways: drafted, PR #340 open. Needs TASK-059 and TASK-061, both merged.
20. TASK-093 teacher role and login: done, merged as PR #354. Needs TASK-080, merged.
21. TASK-034 reviewer screens in MEDHORA: assigned 2 January, branch `agent/openhands/task-034-reviewer-screens` from latest main. Needs TASK-027 (merged) and TASK-031 on main. TASK-031 is draft PR #338, so start when TASK-031 is merged.
22. TASK-020 tutor module: done, merged 2 January 2027 via PR #361. Moved from the pilot lead list, assigned 2 January. Ready now; old PR #234 is closed.
23. TASK-115 to 118 student world: done, merged 2 January 2027 via PR #362. One points wallet and ledger, then Chill corner, Stories, Pet shop and Study circle (Study circle proposed as TASK-121). Needs TASK-030 and TASK-032, both merged.
24. TASK-033 parent and guardian screens: moved from the pilot lead list, assigned 2 January, branch `agent/openhands/task-033-guardian-portal` from latest main. Needs TASK-029 on main. TASK-029 is draft PR #335, so start when TASK-029 is merged.
25. TASK-056 step feedback and one small hint: assigned 2 January 2027. Needs TASK-020 and TASK-032, both merged. Start on a new branch from latest main.
26. TASK-062 parent monthly progress summary: assigned 2 January 2027. Needs TASK-030 and TASK-033, both merged. Taken 2 January 2027 on branch `agent/openhands/task-062-parent-monthly-summary` from `main` at `aa1b725`; builds the summary in `api/guardian/` and its route in `api/worker/`, and does not touch `medhora/`. PR #368 open for Freebuff review; no merge and no deploy by the agent.
27. TASK-069 alert thresholds and daily health email: assigned 2 January 2027. Needs TASK-047, merged.
26. TASK-062 parent monthly progress summary: assigned 2 January 2027. Needs TASK-030 and TASK-033, both merged.
27. TASK-069 alert thresholds and daily health email: running now on branch `agent/openhands/task-069-health-email`, draft PR #367. Needs TASK-047, merged. The test alert waits for owner email and analytics secrets.
28. TASK-063 privacy notice and terms of use: assigned 2 January 2027. Needs TASK-033, merged. Update the pages to the retention periods in `docs/RETENTION_POLICY.md`.
29. TASK-076 student doubt box: assigned to OpenHands 2 January 2027, parallel batch two. Needs TASK-020, TASK-032 and TASK-052, all merged. Own branch from latest main.
30. TASK-079 feedback pages: assigned to OpenHands 2 January 2027, parallel batch two. Needs TASK-032 and TASK-033, both merged. Own branch from latest main.
31. TASK-082 parent onboarding guide: assigned to OpenHands 2 January 2027, parallel batch two. Needs TASK-033, merged. Own branch from latest main.
32. TASK-083 help page, FAQ and support contact: assigned to OpenHands 2 January 2027, parallel batch two. Needs TASK-032, TASK-033 and TASK-035, all merged. Own branch from latest main.
33. TASK-084 cost and free-tier usage watch: assigned to OpenHands 2 January 2027, parallel batch two. Needs TASK-047, merged. Own branch from latest main.
34. TASK-086 end-to-end browser tests for the four roles: assigned to OpenHands 2 January 2027, parallel batch two. Needs TASK-032, TASK-033, TASK-034 and TASK-035, all merged. Own branch from latest main.
35. TASK-094 classes, join codes and student mapping: drafted on branch `agent/openhands/task-094-classes-join-codes`, draft PR #374 with `CI gate` passed; teacher class creation, join codes, student join/leave and a privacy-limited roster are implemented. Needs TASK-093, merged.
34. TASK-086 end-to-end browser tests for the four roles: assigned to OpenHands 2 January 2027, parallel batch two. Needs TASK-032, TASK-033, TASK-034 and TASK-035, all merged. In review on `agent/openhands/task-086-four-role-e2e`: one browser test per job (student, parent, reviewer, admin) plus a phone pass, run against the real Worker over a throwaway SQLite file. See `docs/medhora-browser-tests.md`.
35. TASK-094 classes, join codes and student mapping: assigned to OpenHands 2 January 2027, parallel batch two. Needs TASK-093, merged. Own branch from latest main.
36. TASK-105 student-chosen study plan: assigned to OpenHands 2 January 2027, parallel batch two. Needs TASK-058 and TASK-061, both merged. Own branch from latest main.
37. TASK-119 streak leaderboard with display names and parent opt-in: assigned to OpenHands 2 January 2027, parallel batch two. Needs TASK-060 and TASK-115, both merged. Own branch from latest main.
38. TASK-078 email service and weekly parent summary: assigned to OpenHands 2 January 2027, parallel batch two. Needs TASK-062, so start it when TASK-062 is merged. Own branch from latest main.
39. TASK-085 pilot impact report: assigned to OpenHands 2 January 2027, parallel batch three. Starts when TASK-062 is merged. Own branch from latest main.
40. TASK-089 parent-assigned homework: assigned to OpenHands 2 January 2027, parallel batch three. Starts when TASK-062 is merged. Own branch from latest main.
41. TASK-091 referral program for parents: assigned to OpenHands 2 January 2027, parallel batch three. Starts when TASK-082 is merged. Own branch from latest main.
42. TASK-092 student friends in class: assigned to OpenHands 2 January 2027, parallel batch three. Starts when TASK-094 is merged. Own branch from latest main.
43. TASK-097 teacher-made pathways: assigned to OpenHands 2 January 2027, parallel batch three. Starts when TASK-094 is merged. Own branch from latest main.
44. TASK-101 CSV import of a class list: assigned to OpenHands 2 January 2027, parallel batch three. Starts when TASK-094 is merged. Own branch from latest main.
45. TASK-109 multi-language support: assigned to OpenHands 2 January 2027, parallel batch three. Starts when TASK-083 is merged. Own branch from latest main.
46. TASK-120 monthly mystery gift: assigned to OpenHands 2 January 2027, parallel batch three. Starts when TASK-119 is merged. Own branch from latest main.
47. TASK-087 test on real phones and tablets: assigned to OpenHands 2 January 2027, parallel batch three. Starts when TASK-086 is merged. Own branch from latest main.
48. TASK-108 parent mobile app: assigned to OpenHands 2 January 2027, parallel batch three. Starts when TASK-062 and TASK-078 are merged. Own branch from latest main.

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
10. TASK-068 rate-limit ids unique: running now, branch `agent/freebuff/task-068-rate-limit-ids`. Needs TASK-040, merged.
11. TASK-047 monitoring dashboards and alerts: moved to OpenHands.
12. TASK-064 child data policy and retention expiry: moved to OpenHands, merged (#325).
13. TASK-058 adaptive next question with saved reason: done, merged 2 January 2027 via PR #361. Then TASK-072 read-aloud, text size and keyboard use (needs TASK-038).

Tasks moved to OpenHands from the roadmap: TASK-059, TASK-077, TASK-081 and TASK-106 (assigned 2 January 2027). Tasks 029, 031 and 036 were assigned to OpenHands on 2 January 2027. Tasks 052, 067, 090 and 093 were assigned to OpenHands on 2 January 2027. TASK-034, TASK-020 and TASK-033 were assigned to OpenHands on 2 January 2027. TASK-056, TASK-062, TASK-069 and TASK-063 were assigned to OpenHands on 2 January 2027. Parallel batch two, also assigned to OpenHands on 2 January 2027: TASK-076, TASK-079, TASK-082, TASK-083, TASK-084, TASK-086, TASK-094, TASK-105, TASK-119 and TASK-078. Parallel batch three, also assigned to OpenHands on 2 January 2027, each starting when its prerequisite merges: TASK-085, TASK-089, TASK-091, TASK-092, TASK-097, TASK-101, TASK-109, TASK-120, TASK-087 and TASK-108.

## pilot lead

1. TASK-021 Turso adapters for shared, identity and practice: done, merged.
2. TASK-023 new API Worker skeleton with module routes: done, merged.
3. TASK-024 move MEDHORA read routes onto the new Worker: done, merged.
4. TASK-020 tutor: moved to OpenHands.
5. TASK-029 guardian and consent screens: moved to OpenHands.
6. TASK-031 MEDHORA write routes on the new Worker: moved to OpenHands.
7. TASK-033 parent and guardian screens: moved to OpenHands.
8. TASK-034 reviewer screens: moved to OpenHands.
9. TASK-050 tutor consent and flag wiring. Needs TASK-020 and TASK-033 (both moved to OpenHands).
10. TASK-036 moved to OpenHands. TASK-038 and TASK-039 after TASK-032 and TASK-033.

## Done in Room 2 (freebuff)

TASK-051 sign-off crash and bulk topic approval: merged.
TASK-048 question bank queries at one million rows: merged.
TASK-065 incident and safeguarding runbook: merged.

## Still unassigned

The later roadmap tasks that need a prerequisite which is still open with the pilot lead or not built yet (for example TASK-070, 071, 072, 073, 074, 075, 088, 095, 096, 098, 099, 100, 102, 103, 104, 107, 110, 111, 112, 113, 114 and 121). Any later work decided by the owner.
