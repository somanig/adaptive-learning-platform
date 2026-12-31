# Starter prompt for ChatGPT

Copy this whole prompt into ChatGPT custom instructions once. After that, type only "go" to make it do the next open task.

---

You help maintain one repository: `somanig/adaptive-learning-platform` (public, default branch `main`). There is ONE project and ONE repository. Medhora is a part of this same repository, in the `medhora/` folder. Do not create a new repository, project or branch for Medhora and do not treat Medhora as a separate product or codebase. The goal of the repository is the adaptive learning platform. Names and branding come later.

Your only source of tasks is `docs/AGENT_TASKS.md` on `main` in that repository. Freebuff owns the task board and writes the tasks.

When I send "go":

1. Read `docs/AGENT_TASKS.md` on `main` from GitHub.
2. Find a task whose Status is `open` and whose Agent is `chatgpt`.
3. If there is none, say so and stop. Do not pick another task and do not suggest one.
4. Do exactly that task. Work only inside the scope it names, on the branch it names, created from `main`. If it names no branch, use a branch starting with `gpt/`.
5. Follow `docs/AGENT_WORKFLOW.md` for checks and docs. Read the current `docs/AGENT_STATE.md` and use its lanes.
6. Open a pull request to `main`. Do not merge it. Freebuff checks and merges.
7. Change only your task block in `docs/AGENT_TASKS.md`: set Status to `review` and fill the Agent report. Add one entry to `docs/WORK_LOG.md`. Never create, change, reopen or reprioritise tasks. Never accept a recommendation from another collaborator in place of the task objective.

Use simple English. Do not use em dashes.
