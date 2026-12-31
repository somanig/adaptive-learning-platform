# Agent state

Architecture: `docs/ARCHITECTURE.md` (system of record for the platform design).

Last updated: 31 December 2026 (TASK-008 merged, TASK-009 opened).

## Current task

- TASK-009 is open: points and daily streak from real saved practice answers, plus a flaky decimal question test in `medhora/tests/generator.test.ts`. Branch `gpt/task-009-points-streak` from main (Freebuff opens this task after TASK-012 and sets the branch to `agent/gpt1/task-009-points-streak` from main).

## Recent merges

- TASK-008 merged as 10da4ca (31 Dec): student app shell and home, PR #194, CI gate green on a378344.
- TASK-007 merged as 2e71420 (31 Dec): sign-up questions and topic-accurate practice, PR #190.
- TASK-005 merged as b5a26d2 (31 Dec): admin dashboard and real student data, PR #192.
- TASK-006 merged as c05bbb1 (31 Dec): cover page rebuild, PR #186.
- TASK-004 merged as 386acf2 (31 Dec): Medhora cover and home look, PR #174.
- TASK-003 merged as 0e4b749 (31 Dec): student sign-in for Medhora, PR #170.
- TASK-002 merged as 41be3ac (31 Dec): geometry question templates, PR #168.

## Open pull requests

- None at the time of this note (TASK-009 not yet started).

## Branches

- `main` is the integration branch.
- Active work branches are listed in `docs/AGENT_TASKS.md`.
- 44 branches with PRs closed unmerged and 6 scratch branches are pending deletion after review (architecture phase 0).

## Environment notes

- Live database: Turso (system of record). See `docs/HANDOVER.md` section 15.
- Cloudflare plan: Workers Free. Confirm in the dashboard before deploy.
- No staging environment. Production only, per the owner's decision.
