# Agent context

One page for every coding agent. Read this first, then only the files your task names.

## Repo and flow
- Repo: `somanig/adaptive-learning-platform`, public. Default branch `main`, protected. The required check is `CI gate`.
- Multi-agent rule: **Start from latest main, claim one task before you work, touch only the files your task needs, never edit the board or shared docs, open one PR and stop; Freebuff merges and resolves conflicts.** Read `docs/AGENT_COLLABORATION.md`. Shared docs (`docs/AGENT_STATE.md`, `docs/tasks/ASSIGNMENTS.md`, `docs/tasks/ROADMAP_TASKS.md`, `docs/WORK_LOG.md`, `docs/HANDOVER.md`, `docs/AGENT_CONTEXT.md`, `AGENTS.md`) belong to Freebuff. List hot files and any migration number in your claim on issue #302. Do not wait for hot-file clearance, CI or a merge: keep a shared hot-file edit small, open your PR, then take the next unclaimed ready task and continue. Never work a task another room already claimed. Put your report in the PR body.
- Jira (`KAN`, project medhora) is the owner's view of open work and is updated by Freebuff only. Rooms do not need Jira access. See `docs/JIRA_PROCESS.md`.
- Work on the branch your task names, cut from `main`. One pull request per task.
- Do not merge and do not deploy unless the task says so.
- Never put real names, emails, ages or learner data in code, tests, docs or commits. Use made-up sample ids only. Use roles, not names.
- Never commit keys or `.env`. The Turso URL and token, Firebase and Gemini keys live outside the repo.
- Coding rules: `docs/CODING_RULES.md`. One job per file. Aim 500 lines per file, 1200 maximum. Tests in their own files. Add-only SQL migrations. No new package without a reason in the report.
- No line target. Build the one job the task names, test it, then stop.
- Build fresh from your task block and `docs/ARCHITECTURE.md`. If the block says "what to port", read only the files it names, for behaviour, then write clean new code. Do not read the old app broadly.
- Write each file whole. Run the tests once at the end. Do not merge `main` into your branch; the integrator resolves conflicts.
- Open the pull request and report when your local tests pass. Do not wait for CI. Take the next unclaimed ready task and continue. The integrator runs CI and fixes or merges.

## Module pattern
Every new module under `api/<name>/` follows the same shape. Copy it from a finished module instead of inventing one:
- `ports.ts`: the store interface plus small reader interfaces. No vendor types.
- `memory.ts`: in-memory store for tests.
- small logic files, one job each. Pure functions where possible.
- `tests/`: node:test files run with `tsx --test api/<name>/tests/*.test.ts`.
- `migrations/0001_<name>.sql`: add-only, never run by the task.
- `README.md`: what the module owns, its ports, its rules, how to run its tests.
- `REPORT.md`: source files read, file table with line counts and what covers each file, total lines, each check with its result, open items. Keep it short.
- No Firestore, Firebase, Gemini or network calls inside `api/`. No import from `src/`, `server/` or `cloudflare/`.

## Finished modules on main
`api/shared/`, `api/practice/`, `api/identity/`, `api/guardian/`, `api/content/`, `api/curriculum/`, `api/learning/`, `api/admin/`, `api/backup/`, `api/generator/`, `api/tutor/` (off by default) and the Turso adapters in `api/adapters/`. Their migrations are merged and unrun. `api/worker/` holds the unified API Worker: health, public, identity, practice, guardian, content, learning and admin routes, with rate limits on every route. It is not deployed; the live app still runs `medhora/`.

## Checks
- `npm install --legacy-peer-deps` if plain install hits peer conflicts.
- `npx tsc --noEmit` for types.
- `npm run test:<module>` for the module tests, then `npm run test:unit`.
- `tests/questionBankMigration.test.ts` imports `eslint`, which is not in `package.json`. If tsc complains, run `npm install --no-save --legacy-peer-deps eslint@10.17.0` and do not edit `package.json` for that.
- You do not need to wait for `CI gate`. Open the pull request and report. Take the next unclaimed ready task and continue. The integrator checks CI and fixes or merges.

## Do not touch
`medhora/`, `cloudflare/`, `src/`, `server/` and other modules' folders, unless your task says to. Never edit the shared board and handover docs listed above.
