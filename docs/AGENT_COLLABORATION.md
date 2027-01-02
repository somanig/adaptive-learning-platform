# Agent collaboration and conflict prevention

One sentence for every agent:

> Start from latest main, claim one task before you work, touch only the files your task needs, never edit the board or shared docs, open one PR and stop; Freebuff merges and resolves conflicts.

This page is the working agreement for every coding agent in this repository. `docs/AGENT_CONTEXT.md` and `AGENTS.md` repeat the one-sentence rule.

## 1. Who owns what

- **Freebuff is the integrator.** Freebuff owns `main`, merges, deploys and the task board. No other agent merges a pull request or pushes to `main`.
- **One task, one branch, one pull request, one agent.** Do not put two tasks in one branch. Do not work a task another agent claimed.
- **The integrator is the only writer of shared files.** Agents never edit these files:
  - `docs/AGENT_STATE.md`
  - `docs/tasks/ASSIGNMENTS.md`
  - `docs/tasks/ROADMAP_TASKS.md`
  - `docs/tasks/EXECUTION_PLAN.md`
  - `docs/WORK_LOG.md`
  - `docs/HANDOVER.md`
  - `docs/AGENT_CONTEXT.md`
  - `AGENTS.md`
  - `.github/pull_request_template.md`
  - any other file listed as shared in a task block.
- Put your task report in the pull request body. You may also add one new file named for your task, such as `docs/tasks/TASK-098-MESSAGES.md`, if the task asks for a written report. Never change an existing report or board file.

## 2. Claim before you start

Before writing code, post one comment on issue #302:

- task id;
- branch name;
- the hot files from section 3 that you will touch;
- the migration file name and number, if your task adds one.

Then check open pull requests, recent branches and claims from other rooms. If the task is already claimed, skip it and take the next task in your list. Two agents never work on the same task.

## 3. Hot files and migrations

Some files are changed by many tasks. They are **hot files**:

- `medhora/worker/index.ts`
- `medhora/src/App.tsx`
- `medhora/src/components/StudentAppShell.tsx`
- `medhora/src/pages/AdminPage.tsx`
- `medhora/src/pages/TeacherPage.tsx`
- `medhora/src/pages/PracticePage.tsx`
- `api/worker/index.ts` and files in `api/worker/routes/`
- `package.json` files
- `docs/DATABASE.md` and any migration folder

Rules for hot files:

1. Keep your change to a hot file as small as possible: one import, one route line, one link or one registration.
2. List every hot file in your claim comment.
3. Only one open task may change a hot file at a time. If another open claim or pull request already touches that hot file, do the rest of your task or wait. Freebuff tells you when the hot file is free.
4. Build new code in your own module or screen file. Do not move existing code out of a hot file unless the task says so.

Rules for migrations:

1. Migrations are add-only and are run only by the deploy script.
2. Never reuse a migration number from an open branch, an open pull request or `main`. The integrator assigns the number, or approves the number in your claim comment.
3. Never edit a migration that has already been applied.

## 4. Branch and pull request

- Cut your branch from the latest `main` when you start. Do not merge `main` into your branch and do not rebase unless Freebuff asks you to.
- Push only to your own branch. Never push to another agent's branch or to `main`.
- Open one pull request per task. Open it as a draft once the claim is accepted if the task is long.
- After you open the pull request, run your local checks, write the report and stop. Do not wait for CI and do not merge.
- If a conflict appears later, Freebuff resolves it or tells you what to fix. Do not force-push over another agent's work.

## 5. Integrator merge queue

- Freebuff handles one hot file at a time. The task with the oldest accepted claim on that hot file merges first.
- Freebuff checks `CI gate` on the pull request head, merges, clears the hot file, then unblocks the next claim on that file.
- Freebuff updates the board and the handover documents after each merge.
- When several green pull requests conflict only in shared docs or small hot-file hooks, Freebuff builds one integration pull request that keeps both sides and closes the originals.

## 6. Agent checklist

Before you start:

- [ ] I read `docs/AGENT_CONTEXT.md` and this page.
- [ ] I checked the board, open pull requests and issue #302 for a claim on this task.
- [ ] I posted my claim with task id, branch, hot files and migration name.
- [ ] I listed every hot file I will touch, and no open claim owns one of them.
- [ ] I will not edit the board or shared docs.
- [ ] I will open one pull request and stop.

Sources of conflicts this prevents: two agents editing the same board lines, two agents adding the same migration number, two agents adding routes to the same entry file, and agents merging `main` into old branches after the board moved.
