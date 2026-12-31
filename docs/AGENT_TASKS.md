# Agent task board

This file is the one place where tasks for other agents are set. Freebuff owns it and is the only writer of task instructions.

## How it works

- Freebuff writes the tasks, checks finished work against them, fixes or merges it, and then writes the next task.
- Other agents (ChatGPT now, Gemini and others later) take their next task from here. They do not create, change, reprioritise or reopen tasks, and they do not propose what should be done next.
- Other agents only edit the task assigned to them: the Status line and the Agent report section inside that task block. Nothing else in this file.
- One agent works on one task at a time, in the lane named in the task, and follows docs/AGENT_WORKFLOW.md for branches, checks, work log and state.
- When an agent finishes, it sets Status to review, fills in the Agent report, and stops. It waits for Freebuff.
- If an agent cannot finish, it sets Status to blocked, says why in the report, and stops.
- Freebuff verifies the work against the task, makes any needed fixes, merges to main, sets Status to done, and writes the next task.

## Task block format

Each task uses this exact shape so any agent can read it:

```
### TASK-000 - short title
- Agent: chatgpt
- Lane: lane number and name
- Branch: branch the agent must work on
- Status: open | in progress | review | done | blocked
- Objective: what must be true when done, in one or two sentences
- Scope: what to change, and what to leave alone
- Done when: clear checks and outcomes
- Checks: commands or checks that must pass

#### Agent report
What the agent did, files changed, check results, anything still open.
```

## Active tasks

### TASK-001 - Get PR #161 checks passing
- Agent: chatgpt
- Lane: 3, Learning screens
- Branch: gpt/medhora-student-journey
- Status: review
- Objective: pull request #161 fails its required check on its current head. Make all required checks pass on that branch without weakening any test.
- Scope: only the files in pull request #161. Do not touch other lanes, other pull requests or the curriculum folder. Do not merge.
- Done when: the required check CI gate is green on the latest commit of the branch.
- Checks: the GitHub Actions Cloud CI run on the latest commit of the branch.

#### Agent report
Fixed the learner-screen labels expected by the browser journey and improved primary-action contrast without weakening tests. Files changed for the task: `cloudflare/web/main.tsx`, `cloudflare/web/style.css`. Cloud CI run #1592 on exact branch head `fac2e186297fac811709c337c36bd0b63e62c584` completed successfully; required `CI gate` passed, and the full risky job (including TypeScript tests, Cloudflare Worker build, Chromium install and desktop/mobile browser smoke tests) passed. PR #161 was subsequently merged by the repository owner (merge commit `606b80013cba7ab997c9e6d494d567abf6c10935`). No merge or deployment was performed by ChatGPT.
