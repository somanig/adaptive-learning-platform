# Task assignments and room order

Set by the owner on 1 January 2027. This page overrides the Agent line inside each task block.

Method: One Room. Each coder keeps one coding chat as a room. It keeps the clone, the packages and the context. Read `docs/AGENT_CONTEXT.md` at the start of a room. After a pull request is open, send the next task of your list into the same room. Close the room after 4 tasks, or earlier if it gets slow. Open a new room and start again from `AGENT_CONTEXT.md`.

Rule for every coder: take the next task in your list. If its prerequisite is not on `main` yet, wait until it is merged, then start.

Roles: Freebuff, pilot lead, second coder. gpt1 is out of the project. No task goes to gpt1.

## Room 1

### Freebuff
1. TASK-013 learning engine port: done, merged.
2. TASK-019 admin module: done, merged.
3. TASK-041 backup before every migration and deploy guard: done, merged.
4. TASK-042 flag rollout plan and kill switches: done, merged.
Room 1 is complete. Freebuff opens a new room from `docs/AGENT_CONTEXT.md` for the next batch.

### pilot lead
1. TASK-021 Turso adapters for shared, identity and practice: done, merged.
2. TASK-023 new API Worker skeleton with module routes: done, merged.
3. TASK-024 move MEDHORA read routes onto the new Worker: running. Branch `agent/freebuff/task-024-medhora-read-routes`. Needs TASK-023 and TASK-019, both merged.
4. TASK-040 rate limits on every public route: next. Needs TASK-023, merged.
5. TASK-047 monitoring dashboards and alerts. Needs TASK-023, merged.

### second coder
1. TASK-025 curriculum tables and load the 288 objectives: done, merged.
2. TASK-026 merge old practice tables and role names: done, merged.
3. TASK-044 refresh handover docs: done, merged.
4. TASK-045 child-safety and privacy review: done, merged.
5. TASK-022 Turso adapters for content, guardian, admin and learning. Ready now: needs TASK-013, TASK-014, TASK-018, TASK-019 and TASK-021, all merged.
6. TASK-030 connect the learning engine to practice and checks. Ready now: needs TASK-013, TASK-014, TASK-016 and TASK-027, all merged.

## Room 2

### Freebuff
1. TASK-037 mastery and come-back prompts. Needs TASK-030 (now the second coder's task).
2. TASK-048 question bank queries at one million rows. Needs TASK-022 (now the second coder's task).
3. TASK-043 retire the pilot Worker and prototype folders. Needs TASK-032, TASK-034 and TASK-035. Last task of the set.

### pilot lead
1. TASK-020 tutor: finish the rebase on PR #234. Ready now.
2. TASK-029 guardian and consent screens. Needs TASK-023 and TASK-024.
3. TASK-031 MEDHORA write routes on the new Worker. Needs TASK-024.
4. TASK-032 student screens on the unified API. Needs TASK-031.
5. TASK-033 parent and guardian screens. Needs TASK-029.
6. TASK-034 reviewer screens. Needs TASK-031 (TASK-027 is merged).
7. TASK-035 admin screens. Needs TASK-019 and TASK-031.

### second coder
1. TASK-046 export and delete across all Turso stores. Needs TASK-022.
2. TASK-049 restore drill and rollback steps. The restore drill is merged from PR #236; the rollback runbook is left. Needs TASK-041.
3. TASK-050 tutor consent and flag wiring. Needs TASK-020 and TASK-033.
4. TASK-036, TASK-038 and TASK-039 after TASK-032 and TASK-033.

## Still unassigned
Any later work decided by the owner.
