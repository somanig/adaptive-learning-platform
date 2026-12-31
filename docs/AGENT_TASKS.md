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

### TASK-002 - Geometry question templates for the Medhora app
- Agent: chatgpt
- Lane: 6, Medhora
- Branch: gpt/medhora-geometry from main
- Status: blocked
- Objective: the Medhora practice engine generates a valid, checked question for every one of the 288 curriculum rows. Today 255 are covered and 33 shape and geometry rows are not.
- Scope: work inside `medhora/` only. Mainly `medhora/shared/questionGenerator.ts`, its tests and its README. Add templates for the uncovered rows: 2D and 3D shapes, perpendicular and parallel lines, line symmetry, nets, special quadrilaterals, triangle, parallelogram, rhombus and trapezium properties, circle area and circumference. Each template must compute the correct answer itself and must pass the existing deterministic checker. Do not change curriculum data, do not change the curriculum table, and do not touch the P6 pilot files outside `medhora/`. Do not use an AI service.
- Done when: the coverage test reports all 288 curriculum rows covered, every generated question passes the checker, the existing tests still pass, and the README says how to run the checks.
- Checks: `npm run verify` inside `medhora/`, plus the repository required check CI gate green on the pull request.

#### Agent report
Implemented geometry templates for the previously uncovered 33 curriculum rows in `medhora/shared/questionGenerator.ts`, strengthened `medhora/tests/generator.test.ts` to generate and self-check ten questions per each of the 288 curriculum rows (2,880 generated questions), and documented the Medhora verification command in `medhora/README.md`. PR #168 is open: https://github.com/somanig/adaptive-learning-platform/pull/168 (head `a5dd29138ce401bcc0c8d5f9ef76938be6b92fc8`).

Blocked from completion because `npm run verify` inside `medhora/` could not be executed in this session: the available runtime cannot reach GitHub/npm to obtain the Medhora source/dependencies. The repository's root Cloud CI workflow does not run the Medhora package's verify command, so its eventual CI gate result cannot substitute for that required check. The PR's root CI run #1600 was queued/in progress at the last check; no green result is claimed. Freebuff needs to run `cd medhora && npm install && npm run verify` in a network-enabled checkout before this task can be considered complete.

### TASK-001 - Get PR #161 checks passing
- Agent: chatgpt
- Lane: 3, Learning screens
- Branch: gpt/medhora-student-journey
- Status: done
- Objective: pull request #161 fails its required check on its current head. Make all required checks pass on that branch without weakening any test.
- Scope: only the files in pull request #161. Do not touch other lanes, other pull requests or the curriculum folder. Do not merge.
- Done when: the required check CI gate is green on the latest commit of the branch.
- Checks: the GitHub Actions Cloud CI run on the latest commit of the branch.

#### Agent report
Fixed both failures on commits 61fd757 and fac2e18. Required CI gate passed. Verified by Freebuff: no test files changed, no tests weakened. Merged as 606b800.
