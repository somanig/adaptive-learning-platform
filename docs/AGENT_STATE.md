# Agent state

Architecture: `docs/ARCHITECTURE.md` (system of record for the platform design).

Last updated: 2 January 2027.

## Current work

- Freebuff: TASK-068 rate-limit ids unique, running on branch `agent/freebuff/task-068-rate-limit-ids`. Next in the Freebuff room list: TASK-043 waits on TASK-034.
- OpenHands: TASK-054 (#313), TASK-060 (#314), TASK-058 (#317), TASK-057 (#319), TASK-047 (#320), TASK-106 (#328), TASK-081 (#329, draft #326 also open), TASK-029 (#335 draft), TASK-036 (#337 draft), TASK-031 (#338 draft), TASK-067 (#339 draft), TASK-090 (#340 draft). Running or queued: TASK-055, TASK-077, TASK-052, TASK-034, TASK-020 and TASK-033.
- OpenHands TASK-033 parent dashboard: claimed on branch `agent/openhands/task-033-guardian-portal` from `main`. Scope is the MEDHORA parent area and its summary data call; no consent-rule or roadmap change.
- OpenHands TASK-056 step feedback and one small hint: on branch `agent/openhands/task-056-step-feedback` from `main`, pull request open, not merged. See `docs/tasks/TASK-056-STEP-FEEDBACK.md`. It moves the practice answer handler out of `medhora/worker/index.ts`, so it needs a small rebase against the donation pull request #364, which adds route blocks and an import to the same file.
- OpenHands TASK-115 to 118 student world: claimed on branch `agent/openhands/task-115-118-student-world` from `main`. Scope is the one points wallet and ledger plus Chill corner, Stories, Pet shop and Study circle, including the teacher circle panel. See `docs/tasks/TASK-115-118-STUDENT-WORLD.md`. It touches `StudentAppShell.tsx` and `PracticePage.tsx`, so it needs a small rebase against #314, #328, #343, #313 and #345. It does not touch `GuardianDashboard.tsx` (TASK-033) or `worker/guardian*.ts` (TASK-058).
- Pilot lead (Gopal and Pushpa): TASK-038 accessibility, TASK-039 end to end tests, TASK-050 tutor consent. All wait on earlier tasks now with OpenHands.
- Open and unassigned: none. Every open task is assigned to a lane.
- Duplicate to check: TASK-081 has OpenHands PRs #329 open and #326 draft, and another Freebuff PR #332 on branch `agent/freebuff/task-081-audit-log`. Keep one.

## Recent merges

- 2 January 2027: TASK-093 #354, TASK-059 #330, TASK-064 #325, TASK-080 #322, assignment claim rule #324, docs refresh #327, assignments #331, #333, #336, #341, agent state #334. Main head a52b026.
- 2 January 2027: TASK-040 #311, TASK-053 #310, TASK-037 #309, TASK-061 #312, TASK-046 #305, TASK-030 #267, TASK-048 #299, TASK-051, TASK-065.
- 1 January 2027: TASK-022 #295, TASK-025 #242, TASK-026 #245, TASK-027 #239, TASK-028 #240, TASK-032 #303, TASK-035 #307, TASK-041, TASK-042, TASK-044, TASK-045, TASK-049 #269.
- 31 December 2026: TASK-002 #168, TASK-003 #170, TASK-004 #174, TASK-005 #192, TASK-006 #186, TASK-007 #190, TASK-008 #194.

## Open pull requests

- Student world (TASK-115 to 118 plus Study circle), branch `agent/openhands/task-115-118-student-world`. Needs Freebuff review; do not merge or deploy without approval. The 0018 migration has not been run on Turso.

- #313 TASK-054, #314 TASK-060, #317 TASK-058, #319 TASK-057, #320 TASK-047, #328 TASK-106, #329 TASK-081 (and draft #326 TASK-081), #332 TASK-081 from another Freebuff branch.
- Drafts: #335 TASK-029, #337 TASK-036, #338 TASK-031, #339 TASK-067, #340 TASK-090.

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
