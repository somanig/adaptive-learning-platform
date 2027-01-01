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

### TASK-030 - Connect the learning engine to practice and checks
- Agent: freebuff
- Lane: 21, Learning wire
- Branch: `agent/freebuff/task-030-engine-wire` from main
- Status: review
- Needs first: TASK-013, TASK-014 and TASK-027 on main, and TASK-016.
- Objective: every practice attempt goes to the learning engine, which updates mastery and returns the next item, and only reviewed-bank check sessions can confirm mastery. Carries out Phase 6 and section 6 steps 4 and 5.
- Scope: create `api/learning/service/` wiring only, using the ports of `api/learning/`, `api/practice/` and `api/content/`. Do not change engine rules. Do not touch `medhora/` or other modules.
- Rules: generated practice moves a learner towards mastery only; checks use released items only; spaced revisit comes from `next_review_at`; no streak penalty, ranking or ability label.
- Tests: attempt updates mastery once; generated answer never confirms mastery; released check answer can confirm; revisit date set; duplicate attempt does not double count.
- CI: `test:learning-wire`. Do not deploy.

#### Agent report
Done on branch `agent/freebuff/task-030-engine-wire` from current `main`. Added `api/learning/service/` wiring only: attempt handling, check handling, next-item selection and revisit date, with README and REPORT.md. No change to engine rules or ports, `api/practice/`, `api/content/` or `medhora/`. Five tests in `api/learning/service/tests/wire.test.ts` use in-memory stores and cover the five listed cases. Added `test:learning-wire` to `package.json` and chained it into `test:unit`. Checks: `npx tsc --noEmit` passed, `npm run test:learning-wire` passed, `node scripts/checkRepoSafety.mjs` passed. No migration, no new dependency, no deploy, no merge. Open: Worker learning routes still 501 (TASK-031), production Turso adapters are TASK-021 and TASK-022.

### TASK-024 - Move MEDHORA read routes onto the new Worker
- Agent: freebuff
- Lane: 16, Routes
- Branch: `agent/freebuff/task-024-medhora-read-routes` from main
- Status: review
- Needs first: TASK-023 on main.
- Objective: MEDHORA's read endpoints (curriculum, topics, questions, profile, admin counts) are served by the new Worker with the same JSON shape as today. Carries out Phase 2.
- Scope: edit only `api/worker/` routes and adapters for these reads. Do not change `medhora/` code, browser code or any write route. Keep the old Worker untouched as the fallback.
- What to port: read the matching handlers in `medhora/worker/index.ts`. Keep response keys, status codes and cache headers the same. Add one test per endpoint comparing JSON shape against a recorded sample with made-up data.
- Done when: every listed read endpoint has a test, the build is green, and no write route moved yet. Do not deploy.

#### Agent report
Done on branch `agent/freebuff/task-024-medhora-read-routes` from latest main. Moved every GET read handler that `medhora/worker/index.ts` serves today onto the new Worker with the same path, status code, JSON keys and `no-store` cache header: `GET /api/config`, `GET /api/subjects`, `GET /api/me/profile`, `GET /api/me/summary`, `GET /api/admin/summary`, `GET /api/admin/students` and `GET /api/admin/students/:uid`. Read adapters live in `api/worker/reads/`; the profile maps the guardian learner profile, the summary and admin student detail come from the practice module summary with topic titles from the content module, and admin aggregates sit behind a read-only `AdminReads` port until the admin module lands. One shape test per endpoint compares the reply with a recorded MEDHORA sample using made-up data only. The MEDHORA Worker has no separate curricumu, topics or questions endpoint; those stay bundled data or the practice route, and no write route moved (admin write methods stay 501). 45 worker tests pass, `npx tsc --noEmit` and `bun run build:worker` pass, and the existing suites stay green. `medhora/`, `cloudflare/`, browser code and deploy workflows are untouched. No deploy, no merge. Details and open items: `api/worker/REPORT.md`.

### TASK-045 - Child-safety and privacy review before real children
- Agent: freebuff
- Lane: 36, Safety review
- Branch: `agent/freebuff/task-045-safety-review from main
- Status: re