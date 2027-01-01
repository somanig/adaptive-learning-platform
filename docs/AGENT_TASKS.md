# Agent task board

This file is the one place where tasks for other agents are set. Freebuff owns it and is the only writer of task instructions.

## How it works

- Freebuff writes the tasks, checks finished work against them, fixes or merges it, and then writes the next task.
- Other agents (ChatGPT, Claude, Gemini and others later) take their next task from here. They do not create, change, reprioritise or reopen tasks, and they do not propose what should be done next.
- Workers now: gpt1 (ChatGPT), CL1 (Claude), GEM1 (Gemini) and gpt6 (ChatGPT). A task whose Agent line names `chatgpt` is for gpt1 and follows `docs/gpt1/PROTOCOL.md`. One that names `claude` is for CL1 and follows `docs/cl1/PROTOCOL.md`. One that names `gemini` is for GEM1 and follows `docs/gem1/PROTOCOL.md`. Each writes its report in its own folder: `docs/gpt1/REPORT.md`, `docs/cl1/REPORT.md` or `docs/gem1/REPORT.md`. A task whose Agent line says `freebuff` is done by Freebuff directly. A task whose Agent line says `to be named by Gopal` is for whoever Gopal gives it to.
- Other agents only edit the task assigned to them: the Status line and the Agent report section inside that task block. Nothing else in this file.
- Freebuff never opens two tasks that change the same file at the same time. Agents may work on several tasks in parallel, each on its own branch `agent/<name>/task-NNN`.
- Every task names the section of `docs/ARCHITECTURE.md` it carries out.
- Every task follows `docs/CODING_RULES.md`: one job per file, aim for 500 lines or fewer per file with 1200 as the limit, real tests, no padding.
- When an agent finishes, it sets Status to review, fills in the Agent report, and stops. It waits for Freebuff.
- If an agent cannot finish, it sets Status to blocked, says why in the report, and stops.
- Safe merges: anyone Gopal or a collaborator names may merge. The `CI gate` check stays on and is never bypassed. Freebuff checks every merge it did not make.

## Task block format

```
### TASK-000 - short title
- Agent: chatgpt | claude | gemini | freebuff | to be named by Gopal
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

### TASK-049 - Restore drill and rollback steps
- Agent: freebuff
- Lane: 40, Operations
- Branch: `agent/freebuff/task-049-restore-drill` from main
- Status: review
- Needs first: TASK-041 on main.
- Objective: one script takes a backup and one restores it into a scratch database, and the steps are written in a short runbook. Carries out Phase 1.
- Scope: scripts and a doc. Never run a restore on live Turso from this task.
- Tests: dry run only; the drill was run once on a scratch copy and the result recorded.
- Done when: the runbook matches the scripts and Gopal has the drill result.

#### Agent report
Done on branch `agent/freebuff/task-049-restore-drill` from current `main`. The restore drill from PR #236 and the backup guard from TASK-041 were already on `main`, so this task added only what was missing: section 8 rollback runbook in `docs/BACKUP_AND_RESTORE.md` (when to roll back the Worker, when to restore the database, exact commands, owner approval and how to check it worked), and one small test file `scripts/tests/restoreRollbackArgs.test.ts` using made-up values, chained into `test:backup`. Ran the backup, restore and drill scripts once on a synthetic scratch copy (no live Turso): backup 2 tables and 3 rows, restore compare PASS, drill PASS with temp files deleted. A made-up live-looking restore target was refused without `--allow-live`. Live rollback, live backup and live restore commands are marked not run in the runbook. Checks: `npx tsc --noEmit` passed, `npm run test:backup` passed. No restore on live Turso, no deploy, no merge.

### TASK-024 - Move MEDHORA read routes onto the new Worker
- Agent: freebuff
- Lane: 16, Routes
- Branch: `agent/freebuff/task-024-medhora-read-routes` from main
- Status: review
- Needs first: TASK-023 on main.
- Objective: MEDHORA's read endpoints (curriculum, topics, questions, profile, admin counts) are served by the new Worker with the same JSON shape as today. Carries out Phase 2.
- Scope: edit only `api/worker/` routes and adapters for these reads. Do not change `medhora/` code, browser code or any write route. Keep the old Worker untouched as the fallback.
- What to port: read the matching handlers in `medhora/worker/index.ts`. Keep response keys, status codes and cache headers the same. Add one test per endpoint comparing JSON shape against a recorded sample with made-up data.
- Done, ","encoding": "base64"}]}