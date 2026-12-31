# Working with two AI agents (Freebuff and ChatGPT)

The goal is speed. Freebuff and ChatGPT code in parallel without stepping on each other. Freebuff owns the final merge and production.

## 1. Why files, not chats

Chats are private. Freebuff cannot see ChatGPT chats, and ChatGPT cannot see Freebuff chats. The repository is the shared memory.

Both agents read and write these files in `docs/`:

- `docs/AGENT_STATE.md`: the board. Current state, live build, who works on what, batch size and handover counter.
- `docs/WORK_LOG.md`: the log. One short entry per session or pull request.
- `docs/HANDOVER.md`: the guide for a new developer or agent. Full refresh every 10,000 lines of code.

## 2. Rules

1. Read before you write. At the start of every session, read `docs/AGENT_STATE.md`, the newest entries of `docs/WORK_LOG.md`, and `docs/HANDOVER.md`.
2. One owner per function lane. The lanes are: 1 database and backend, 2 content, 3 learning screens, 4 review and admin screens, 5 quality and delivery. Claim your lane in `docs/AGENT_STATE.md` before you start. Do not edit files of another active lane.
3. Branch names: Freebuff uses `fb/<topic>`. ChatGPT uses `gpt/<topic>`. Never push to `main`.
4. ChatGPT opens a pull request and does not merge. Freebuff reviews it, runs the checks, and does the final merge and deploy.
5. Record what you did. Every pull request or session adds one entry to `docs/WORK_LOG.md`: date, agent, branch, pull request number, what changed, files, checks run, open items. Freebuff also updates `docs/AGENT_STATE.md`: live build, merged pull requests, batch counter, handover counter.
6. Put the state change on the same branch as the code change, so it reaches `main` with the code.
7. Secrets and privacy: no keys, tokens, card numbers or real learner data in docs, branches or commits.

## 3. Merge batches

- Do not merge or deploy small changes one by one. Keep work on branches until a batch has at least 5,000 changed lines (additions plus deletions). Then Freebuff runs the checks once, merges once and deploys once.
- Exception: a bug that blocks sign-in or testing can be merged early. Note the exception in the batch line of `docs/AGENT_STATE.md`.
- Deploy follows `docs/DEVELOPMENT_PROCESS.md`: Freebuff triggers it after merge, and the owner approves production.

## 4. Handover refresh every 10,000 lines

- `docs/AGENT_STATE.md` tracks `lines since last handover refresh`. Each merged pull request adds its changed lines.
- At 10,000 lines, the next merge must include a full refresh of `docs/HANDOVER.md`: what is live (build id), what changed, architecture, data and migrations, how to run and test, open risks, next steps. Then reset the counter.

## 5. Quick start for ChatGPT

1. Read `docs/AGENT_WORKFLOW.md`, `docs/AGENT_STATE.md`, `docs/HANDOVER.md`, and the top of `docs/WORK_LOG.md`.
2. Pick an idle lane, or take work the owner gave you, and write your name and branch in the lane table of `docs/AGENT_STATE.md` on your `gpt/<topic>` branch.
3. Do the work. Run the checks in `docs/DEVELOPMENT_PROCESS.md` that fit the risk of your change.
4. Add your `docs/WORK_LOG.md` entry on the same branch.
5. Open a pull request to `main`. Do not merge. Freebuff takes it from there.

## 6. Quick start for Freebuff

1. Read the same three files before you start work, so you know what ChatGPT changed.
2. Before you touch files, check the lane table in `docs/AGENT_STATE.md` for another active owner.
3. Review ChatGPT pull requests like any other change: check the code, the checks, and the work log entry.
4. Merge in batches of at least 5,000 lines, update `docs/AGENT_STATE.md`, and append to `docs/WORK_LOG.md`.
