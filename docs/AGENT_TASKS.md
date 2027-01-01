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
Done on branch `agent/freebuff/task-024-medhora-read-routes` from latest main. Moved every GET read handler that `medhora/worker/index.ts` serves today onto the new Worker with the same path, status code, JSON keys and `no-store` cache header: `GET /api/config`, `GET /api/subjects`, `GET /api/me/profile`, `GET /api/me/summary`, `GET /api/admin/summary`, `GET /api/admin/students` and `GET /api/admin/students/:uid`. Read adapters live in `api/worker/reads/`; the profile maps the guardian learner profile, the summary and admin student detail come from the practice module summary with topic titles from the content module, and admin aggregates sit behind a read-only `AdminReads` port until the admin module lands. One shape test per endpoint compares the reply with a recorded MEDHORA sample using made-up data only. The MEDHORA Worker has no separate curriculum, topics or questions endpoint; those stay bundled data or the practice route, and no write route moved (admin write methods stay 501). 45 worker tests pass, `npx tsc --noEmit` and `bun run build:worker` pass, and the existing suites stay green. `medhora/`, `cloudflare/`, browser code and deploy workflows are untouched. No deploy, no merge. Details and open items: `api/worker/REPORT.md`.

### TASK-045 - Child-safety and privacy review before real children
- Agent: freebuff
- Lane: 36, Safety review
- Branch: `agent/freebuff/task-045-safety-review` from main
- Status: rgybë8Ó_xr«±Ë­N­¢‰Z–·šw*Ú:+y§m…é«y§m¢‰hºÚn¶'sÖ>ÛÔ¢H§‡âzWlµÚ.¶‡ß±ëzç~àGet PR #161 checks passing (chatgpt). Merged as 606b800.
- TASK-002 - Geometry question templates for the Medhora app (chatgpt).
- TASK-003 - Student sign-in for the Medhora app (chatgpt).
- TASK-004 - Medhora cover and home look (chatgpt).
- TASK-005 - Admin dashboard and real student data for Medhora (chatgpt).
- TASK-006 - Medhora cover page rebuild to match the NovaStudy reference (chatgpt).
- TASK-007 - Sign-up questions and topic-accurate practice for Medhora (chatgpt).
- TASK-008 - Student app shell and home in the owner's reference format (chatgpt). Merged as 10da4ca, deployed.
- TASK-009 - Points and daily streak from real practice, plus fix for the flaky decimal test. Merged as 1c087b0. Deployed with TASK-012 on 2026-12-31.
- TASK-010 - Trim PR #198 to three practice modes and complete its report (chatgpt). Merged as 2fadc68, deployed.
- TASK-011 - Merge rules and the architecture doc (freebuff). Merged as 40bfadb.
- TASK-012 - Guardian link, consent, export and delete for MEDHORA, plus PDF removal and repo safety CI check. Merged as 4961af4. Freebuff fixed one bug before merge: only the practice or all consent scope lets a child practise. Deployed on 2026-12-31.
- TASK-015 - Shared services into api/shared: audit log, feature flags all off by default, rate limiter, safe error replies, input checks, monitoring hook and the add-only migration (freebuff). Merged as 1ade1ce. Not yet deployed.
- TASK-016 - Practice sessions and attempts into api/practice with a store interface (chatgpt, gpt6). Merged as 132d472. Not yet deployed.
- TASK-017 - Sign-in checks and roles into api/identity with a store interface (chatgpt, gpt1). Merged as e1bf4b56. Not yet deployed.
- TASK-018 - Guardian links, consent, export and delete into api/guardian with a store interface (freebuff). Merged as e7545bf. Not yet deployed.

## Safety rules

- S11. Anyone Gopal or a collaborator names may merge, whether a person or an agent. The required `CI gate` check stays on. Nobody may switch it off or bypass it to merge.
- S12. Whoever merges notes in the pull request which instruction from Gopal they acted on.
- S13. Freebuff checks every merge it did not make.
- S14. Changes to the deploy workflows, migrations, sign-in and safety checks are risky changes. Freebuff merges those, unless Gopal says otherwise for that specific pull request.
- S15. Each agent opens pull requests and commits under one GitHub account, named in its task.
