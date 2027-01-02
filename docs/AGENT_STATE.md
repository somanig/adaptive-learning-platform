# Agent state

Architecture: `docs/ARCHITECTURE.md` (system of record for the platform design).

Last updated: 2 January 2027.

## Current work

- Merged on 2 January 2027 via PR #361: TASK-057, 054, 058, 060, 020, 106, 067 and 052.
- Merged on 2 January 2027 via PR #362: TASK-115, 116, 117 and 118 (student world on one points wallet).
- Old PRs #313, #314, #317, #328, #339, #343, #345 and #349 are closed as merged via #361; #319 closed earlier. Draft PR #367 for TASK-069 is open.
- OpenHands TASK-069 daily health email: implementation and tests are on `agent/openhands/task-069-health-email` as draft PR #367. The real test alert waits for the owner's email and analytics secrets.
- Still open: TASK-066 (make the repo private; the repo is still public). TASK-043 is merged. TASK-038, TASK-039 and TASK-050 are merged.
- Freebuff: next is TASK-043 (retire the pilot Worker and prototype folders). Its prerequisites, TASK-032, TASK-034 and TASK-035, are merged, so it is ready to start.
- OpenHands, assigned 2 January 2027, one task at a time, each on its own branch from latest main: TASK-056 step feedback and one small hint, TASK-062 parent monthly progress summary, TASK-069 alert thresholds and daily health email, TASK-063 privacy notice and terms of use update. All prerequisites are merged.
- OpenHands parallel batch two, assigned 2 January 2027, each task on its own branch from latest main so they can run at the same time: TASK-076 student doubt box, TASK-079 feedback pages, TASK-082 parent onboarding guide, TASK-083 help page and FAQ, TASK-084 cost and free-tier usage watch, TASK-086 end-to-end browser tests for the four roles, TASK-094 classes, join codes and student mapping, TASK-105 student-chosen study plan, TASK-119 streak leaderboard with parent opt-in, and TASK-078 email service and weekly parent summary (TASK-078 starts after TASK-062 merges).
- OpenHands parallel batch three, assigned 2 January 2027, each task on its own branch from latest main. Each one starts when the prerequisite named here is merged: TASK-085 pilot impact report (after TASK-062), TASK-089 parent-assigned homework (after TASK-062), TASK-091 referral program for parents (after TASK-082), TASK-092 student friends in class (after TASK-094), TASK-097 teacher-made pathways (after TASK-094), TASK-101 CSV import of a class list (after TASK-094), TASK-109 multi-language support (after TASK-083), TASK-120 monthly mystery gift (after TASK-119), TASK-087 test on real phones and tablets (after TASK-086) and TASK-108 parent mobile app (after TASK-062 and TASK-078).
- TASK-094 classes, join codes and student mapping: drafted on branch `agent/openhands/task-094-classes-join-codes`, PR #374 (draft), `CI gate` passed; teacher class creation, six-character join codes, student join/leave and a privacy-limited roster are implemented. Needs TASK-093, merged. Migration 0019 is add-only and unrun.
- Pilot lead (Gopal and Pushpa): TASK-038 accessibility, TASK-039 end to end tests, TASK-050 tutor consent. All prerequisites are merged.
- OpenHands donations (owner request, not a numbered task): branch `agent/openhands/donations-support-medhora`, pull request #364 (draft), announced in issue #302. Rebased onto `main` @ `81f392f` after TASK-115 to 118 moved `StudentAppShell.tsx` and `worker/index.ts`. The Support Medhora modal now leads to a working `/donate` page for grown-up accounts, with administrator transfer checks at `/admin/donations`. The administrator donation list also reports whether donations are live and which PayNow number donors will see, so the owner can confirm the configuration after setting the Worker secrets. Real money stays off until the approvals in `docs/DONATIONS.md` section 9 are complete. Needs Freebuff review; do not merge or deploy without approval, and do not run `0019_donations.sql` outside a release with the TASK-041 backup guard.
- Open and unassigned: the later roadmap tasks that need a prerequisite which is still open. See `docs/tasks/ASSIGNMENTS.md`.
- Freebuff: TASK-068 rate-limit ids unique, running on branch `agent/freebuff/task-068-rate-limit-ids`. Next in the Freebuff room list: TASK-043 waits on TASK-034.
- OpenHands: TASK-054 (#313), TASK-060 (#314), TASK-058 (#317), TASK-057 (#319), TASK-047 (#320), TASK-106 (#328), TASK-081 (#329, draft #326 also open), TASK-029 (#335 draft), TASK-036 (#337 draft), TASK-031 (#338 draft), TASK-067 (#339 draft), TASK-090 (#340 draft). Running or queued: TASK-055, TASK-077, TASK-052, TASK-034, TASK-020 and TASK-033.
- OpenHands TASK-033 parent dashboard: claimed on branch `agent/openhands/task-033-guardian-portal` from `main`. Scope is the MEDHORA parent area and its summary data call; no consent-rule or roadmap change.
- OpenHands TASK-056 step feedback and one small hint: on branch `agent/openhands/task-056-step-feedback` from `main`, pull request open, not merged. See `docs/tasks/TASK-056-STEP-FEEDBACK.md`. It moves the practice answer handler out of `medhora/worker/index.ts`, so it needs a small rebase against the donation pull request #364, which adds route blocks and an import to the same file.
- OpenHands TASK-115 to 118 student world: claimed on branch `agent/openhands/task-115-118-student-world` from `main`. Scope is the one points wallet and ledger plus Chill corner, Stories, Pet shop and Study circle, including the teacher circle panel. See `docs/tasks/TASK-115-118-STUDENT-WORLD.md`. It touches `StudentAppShell.tsx` and `PracticePage.tsx`, so it needs a small rebase against #314, #328, #343, #313 and #345. It does not touch `GuardianDashboard.tsx` (TASK-033) or `worker/guardian*.ts` (TASK-058).
- Pilot lead (Gopal and Pushpa): TASK-038 accessibility, TASK-039 end to end tests, TASK-050 tutor consent. All wait on earlier tasks now with OpenHands.
- Open and unassigned: none. Every open task is assigned to a lane.
- Duplicate to check: TASK-081 has OpenHands PRs #329 open and #326 draft, and another Freebuff PR #332 on branch `agent/freebuff/task-081-audit-log`. Keep one.

## Recent merges

- 2 January 2027 (23:00 SGT): TASK-119 streak leaderboard via PR #401 (merge 65c050a), live in deploy run 53312749760. TASK-105 student-chosen study plan via PR #400 (merge ee5e0a6), live in deploy run 53307796415. TASK-076 student doubt box via PR #395 (merge 65ad85a), live in deploy run 53300943645. TASK-082 parent onboarding guide via PR #394 (merge d219f38), live in deploy run 53300943645. TASK-043 retire the pilot Worker and prototype folders via PR #398 (merge 140d45a). TASK-073 via PR #392 (cee0672), TASK-068 via PR #391 (e8cd59e), TASK-083 prerequisite docs, TASK-070 via PR #388 and TASK-071 via PR #390. Main head 65c050a.
- 2 January 2027: TASK-057, 054, 058, 060, 020, 106, 067 and 052 via PR #361 (squash f240b154). TASK-115, 116, 117 and 118 via PR #362 (squash 81f392f2). Main head 81f392f.
- 2 January 2027: TASK-093 #354, TASK-059 #330, TASK-064 #325, TASK-080 #322, assignment claim rule #324, docs refresh #327, assignments #331, #333, #336, #341, agent state #334. Main head a52b026.
- 2 January 2027: TASK-040 #311, TASK-053 #310, TASK-037 #309, TASK-061 #312, TASK-046 #305, TASK-030 #267, TASK-048 #299, TASK-051, TASK-065.
- 1 January 2027: TASK-022 #295, TASK-025 #242, TASK-026 #245, TASK-027 #239, TASK-028 #240, TASK-032 #303, TASK-035 #307, TASK-041, TASK-042, TASK-044, TASK-045, TASK-049 #269.
- 31 December 2026: TASK-002 #168, TASK-003 #170, TASK-004 #174, TASK-005 #192, TASK-006 #186, TASK-007 #190, TASK-008 #194.

## Open pull requests

- PR #393 TASK-083 help page, FAQ and support contact, ready for review (conflicts with main).
- PR #396 TASK-074 P5 question bank MVP, draft, 9 of 33 P5 topics.
- PR #397 TASK-050 tutor consent and flag wiring, draft, in progress.
- PR #399 TASK-084 weekly usage watch, ready for review (conflicts with main).
- PR #402 TASK-092 student friends in a class, draft, just started.
- PR #404 TASK-101 CSV import of a class list, draft, just started.
- Extra unclaimed branch: `agent/openhands/donations-support-medhora` (no PR yet).

## Branches

- `main` is the integration branch.
- Active work branches are listed in `docs/tasks/ASSIGNMENTS.md` and `docs/AGENT_TASKS.md`.
- Old merged and closed branches are pending cleanup.

## Environment notes

- Live database: Turso (system of record). See `docs/HANDOVER.md` section 15.
- Live app: `medhora/` Worker at `https://medhora.gksomani.workers.dev`. The unified API Worker in `api/worker/` is not deployed.
- Cloudflare plan: Workers Free. Confirm in the dashboard before deploy.
- No staging environment. Production only, per the owner's decision.
- No deploy, no migration run and no production data write from any coding room.
