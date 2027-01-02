# Agent state

Architecture: `docs/ARCHITECTURE.md` (system of record for the platform design).

Last updated: 2 January 2027.

## Current work

- Merged on 2 January 2027 via PR #361: TASK-057, 054, 058, 060, 020, 106, 067 and 052.
- Merged on 2 January 2027 via PR #362: TASK-115, 116, 117 and 118 (student world on one points wallet).
- Old PRs #313, #314, #317, #328, #339, #343, #345 and #349 are closed as merged via #361; #319 closed earlier. No task PR is open now.
- Still open: TASK-043 (retire the pilot Worker and prototype folders, now unblocked), TASK-066 (make the repo private; the repo is still public), and the pilot-lead tasks TASK-038 (accessibility), TASK-039 (end-to-end tests) and TASK-050 (tutor consent).
- Freebuff: next is TASK-043 (retire the pilot Worker and prototype folders). Its prerequisites, TASK-032, TASK-034 and TASK-035, are merged, so it is ready to start.
- OpenHands, assigned 2 January 2027, one task at a time, each on its own branch from latest main: TASK-056 step feedback and one small hint, TASK-062 parent monthly progress summary, TASK-069 alert thresholds and daily health email, TASK-063 privacy notice and terms of use update. All prerequisites are merged.
- OpenHands parallel batch two, assigned 2 January 2027, each task on its own branch from latest main so they can run at the same time: TASK-076 student doubt box, TASK-079 feedback pages, TASK-082 parent onboarding guide, TASK-083 help page and FAQ, TASK-084 cost and free-tier usage watch, TASK-086 end-to-end browser tests for the four roles, TASK-094 classes, join codes and student mapping, TASK-105 student-chosen study plan, TASK-119 streak leaderboard with parent opt-in, and TASK-078 email service and weekly parent summary (TASK-078 starts after TASK-062 merges).
- OpenHands parallel batch three, assigned 2 January 2027, each task on its own branch from latest main. Each one starts when the prerequisite named here is merged: TASK-085 pilot impact report (after TASK-062), TASK-089 parent-assigned homework (after TASK-062), TASK-091 referral program for parents (after TASK-082), TASK-092 student friends in class (after TASK-094), TASK-097 teacher-made pathways (after TASK-094), TASK-101 CSV import of a class list (after TASK-094), TASK-109 multi-language support (after TASK-083), TASK-120 monthly mystery gift (after TASK-119), TASK-087 test on real phones and tablets (after TASK-086) and TASK-108 parent mobile app (after TASK-062 and TASK-078).
- Pilot lead (Gopal and Pushpa): TASK-038 accessibility, TASK-039 end to end tests, TASK-050 tutor consent. All prerequisites are merged.
- OpenHands donations (owner request, not a numbered task): branch `agent/openhands/donations-support-medhora`, pull request #364 (draft), announced in issue #302. Rebased onto `main` @ `81f392f` after TASK-115 to 118 moved `StudentAppShell.tsx` and `worker/index.ts`. The Support Medhora modal now leads to a working `/donate` page for grown-up accounts, with administrator transfer checks at `/admin/donations`. The administrator donation list also reports whether donations are live and which PayNow number donors will see, so the owner can confirm the configuration after setting the Worker secrets. Real money stays off until the approvals in `docs/DONATIONS.md` section 9 are complete. Needs Freebuff review; do not merge or deploy without approval, and do not run `0019_donations.sql` outside a release with the TASK-041 backup guard.
- Open and unassigned: the later roadmap tasks that need a prerequisite which is still open. See `docs/tasks/ASSIGNMENTS.md`.

## Recent merges

- 2 January 2027: TASK-057, 054, 058, 060, 020, 106, 067 and 052 via PR #361 (squash f240b154). TASK-115, 116, 117 and 118 via PR #362 (squash 81f392f2). Main head 81f392f.
- 2 January 2027: TASK-093 #354, TASK-059 #330, TASK-064 #325, TASK-080 #322, assignment claim rule #324, docs refresh #327, assignments #331, #333, #336, #341, agent state #334. Main head a52b026.
- 2 January 2027: TASK-040 #311, TASK-053 #310, TASK-037 #309, TASK-061 #312, TASK-046 #305, TASK-030 #267, TASK-048 #299, TASK-051, TASK-065.
- 1 January 2027: TASK-022 #295, TASK-025 #242, TASK-026 #245, TASK-027 #239, TASK-028 #240, TASK-032 #303, TASK-035 #307, TASK-041, TASK-042, TASK-044, TASK-045, TASK-049 #269.
- 31 December 2026: TASK-002 #168, TASK-003 #170, TASK-004 #174, TASK-005 #192, TASK-006 #186, TASK-007 #190, TASK-008 #194.

## Open pull requests

- None for tasks. PR #361 and PR #362 merged the open task work on 2 January 2027.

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
