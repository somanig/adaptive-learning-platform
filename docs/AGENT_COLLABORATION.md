# Agent collaboration and conflict prevention

One sentence for every agent:

> Start from latest main when Freebuff triggers you on the Jira issue in project KAN, claim on that issue, touch only the files your task needs, never edit the board or shared docs, open one PR and stop; Freebuff merges, deploys and triggers the next task.

This page is the working agreement for every coding agent in this repository. `docs/AGENT_CONTEXT.md` and `AGENTS.md` repeat the one-sentence rule. The Jira bridge in `docs/OPENHANDS_AUTOMATION.md` is the single automation path.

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

## 2. Trigger and claim before you start

Start only when Freebuff posts an `@openhands` comment on the Jira issue. Do not start from the `openhands` label alone and do not use issue #302 for claims or status.

Before writing code, post one comment on that Jira issue:

- task id;
- branch name;
- the hot files from section 3 that you will touch;
- the migration file name and number, if your task adds one.

Then check open pull requests, recent branches and earlier Jira comments. If the task is already claimed, stop and tell Freebuff on the Jira issue. Two agents never work on the same task.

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
3. Do not wait for hot-file clearance. If several open tasks touch the same hot file, all can go ahead. Keep each edit small and open the pull request. Freebuff resolves conflicts and merges in order.
4. Build new code in your own module or screen file. Do not move existing code out of a hot file unless the task says so.

Rules for migrations:

1. Migrations are add-only and are run only by the deploy script.
2. Never reuse a migration number from an open branch, an open pull request or `main`. The integrator assigns the number, or approves the number in your claim comment.
3. Never edit a migration that has already been applied.

## 4. Branch and pull request

- Cut your branch from the latest `main` when you start. Do not merge `main` into your branch and do not rebase unless Freebuff asks you to.
- Push only to your own branch. Never push to another agent's branch or to `main`.
- Open one pull request per task. Mark it ready for review when you post `PR ready` on the Jira issue.
- After you open the pull request, run your local checks, post `PR ready` on the Jira issue with the PR link, head commit, tests, hot files and migration or deploy notes, and stop work on that task. Do not wait for CI, review or a merge. Wait for Freebuff's next `@openhands` comment on another Jira issue. Do not pick the next task from the board yourself. One open pull request per task, not one per room.
- If a conflict appears later, Freebuff resolves it or tells you what to fix. Do not force-push over another agent's work.

## 5. Integrator merge queue

- Freebuff merges ready pull requests as they go green, and keeps a periodic check so pull requests do not sit.
- When several green pull requests conflict only in shared docs or small hot-file hooks, Freebuff builds one integration pull request that keeps both sides and closes the originals.
- Freebuff triggers each OpenHands task with an `@openhands` comment on its Jira issue and reads progress on the same issue. Issue #302 is retired for claims and status.
- Freebuff updates Jira as the live board and updates the repository board and handover documents at milestones.
- Freebuff releases waiting tasks as soon as their last prerequisite merges and then triggers the next task.

## 6. Agent checklist

Before you start:

- [ ] I read `docs/AGENT_CONTEXT.md` and this page.
- [ ] Freebuff posted `@openhands` on the Jira issue for this task.
- [ ] I checked open pull requests, recent branches and earlier Jira comments for a claim on this task.
- [ ] I posted my claim on the Jira issue with task id, branch, hot files and migration name.
- [ ] I listed every hot file I will touch. I do not wait for hot-file clearance.
- [ ] I will not edit the board or shared docs.
- [ ] I will open one pull request, post `PR ready` on the Jira issue, then wait for the next `@openhands` trigger.

Sources of conflicts this prevents: two agents editing the same board lines, two agents adding the same migration number, and agents merging `main` into old branches after the board moved. Hot-file clashes are resolved by the integrator.
