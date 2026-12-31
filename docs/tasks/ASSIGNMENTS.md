# Task assignments and room order

Set by the owner on 1 January 2027. This page overrides the Agent line inside each task block.

Method: One Room. Each coder keeps one coding chat as a room. It keeps the clone, the packages and the context. Read `docs/AGENT_CONTEXT.md` at the start of a room. After a pull request is open, send the next task of your list into the same room. Close the room after 4 tasks, or earlier if it gets slow. Open a new room and start again from `AGENT_CONTEXT.md`.

Rule for every coder: take the next task in your list. If its prerequisite is not on `main` yet, wait until it is merged, then start.

Roles: Freebuff, gpt1, pilot lead, second coder.

## Room 1

### Freebuff
1. TASK-013 learning engine port: running. Branch `agent/freebuff/task-013-learning-engine`.
2. TASK-019 admin module: next. Branch `agent/freebuff/task-019-admin-module`.
3. TASK-041 backup before every migration and deploy guard.
4. TASK-042 flag rollout plan and kill switches.
These four need no other task.

### pilot lead
1. TASK-021 Turso adapters for shared, identity and practice.
2. TASK-023 new API Worker skeleton with module routes.
3. TASK-024 move MEDHORA read routes onto the new Worker. Needs TASK-023.
4. TASK-040 rate limits on every public route. Needs TASK-023.
5. TASK-047 monitoring dashboards and alerts. Needs TASK-023.

### second coder
1. TASK-025 curriculum tables and load the 288 objectives.
2. TASK-026 merge old practice tables and role names. Start after TASK-025.
3. TASK-044 refresh handover docs. Ready now.
4. TASK-045 child-safety and privacy review. Ready now.

### gpt1
1. TASK-020 tutor: finish the rebase on PR #234.
2. TASK-027 content review queue and release flow: finish the full port on PR #239.
3. TASK-028 generator templates: finish the full port on PR #240.
4. TASK-034 reviewer screens. Needs TASK-027 and TASK-031.
5. TASK-035 admin screens. Needs TASK-019 and TASK-031.

## Room 2

### Freebuff
1. TASK-030 connect the learning engine to practice and checks. Needs TASK-013 and TASK-027.
2. TASK-037 mastery and come-back prompts. Needs TASK-030.
3. TASK-022 Turso adapters for content, guardian, admin and learning. Needs TASK-013, TASK-019 and TASK-021.
4. TASK-048 question bank queries at one million rows. Needs TASK-021 and TASK-022.

### pilot lead
1. TASK-029 guardian and consent screens. Needs TASK-023 and TASK-024.
2. TASK-031 MEDHORA write routes on the new Worker. Needs TASK-024.
3. TASK-032 student screens on the unified API. Needs TASK-031.
4. TASK-033 parent and guardian screens. Needs TASK-029.

### second coder
1. TASK-046 export and delete across all Turso stores. Needs TASK-022.
2. TASK-049 restore drill and rollback steps. The restore drill is merged from PR #236; the rollback runbook is left. Needs TASK-041.
3. TASK-050 tutor consent and flag wiring. Needs TASK-020 and TASK-033.

### gpt1
1. TASK-043 retire the pilot Worker and prototype folders. Needs TASK-032, TASK-034 and TASK-035. Last task of the set.

## Still unassigned
TASK-036, TASK-038, TASK-039 after TASK-032 and TASK-033, and any later work decided by the owner.
