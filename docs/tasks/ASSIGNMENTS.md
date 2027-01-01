# Task assignments and room order

Set by the owner on 1 January 2027, updated 2 January 2027. This page overrides the Agent line inside each task block.

Method: One Room. Each coder keeps one coding chat as a room. It keeps the clone, the packages and the context. Read `docs/AGENT_CONTEXT.md` at the start of a room. After a pull request is open, send the next task of your list in to the same room. Close the room after 4 tasks, or earlier if it gets slow. Open a new room and start again from `AGENT_CONTEXT.md`.

Rule for every coder: take the next task in your list. If its prerequisite is not on `main` yet, wait until it is merged, then start. No room merges `main` itself.

Roles: Freebuff, pilot lead, second coder, OpenHands. gpt1 is out of the project. No task goes to gpt1.

## Room 1 (closed)

### Freebuff
1. TASK-013 learning engine port: done, merged.
2. TASK-019 admin module: done, merged.
3. TASK-041 backup before every migration and deploy guard: done, merged.
4. TASK-042 flag rollout plan and kill switches: done, merged.

## Room 3

### Freebuff
1. TASK-032 student screens on the unified API: done, merged.
2. TASK-037 progress screen: moved to OpenHands.
3. TASK-035 admin screens on the unified API: running now. Needs TASK-019 and TASK-031, both merged.
4. TASK-053 admin question edit withdraws the topic. Start after TASK-035 is merged.
5. TASK-080 account and role admin screen. Start after TASK-035 is merged.
6. TASK-043 retire the pilot Worker and prototype folders. Needs TASK-032, TASK-034 and TASK-035.

## OpenHands

1. TASK-037 progress screen with mastery and come back to this. Ready now.
2. TASK-061 student next steps page. Ready now.
3. TASK-054 worked examples before practice. Ready now.
4. TASK-060 daily practice, streak and badges. Ready now.

## second coder

1. TASK-025 curriculum tables and load the 288 objectives: done, merged.
2. TASK-026 merge old practice tables and role names: done, merged.
3. TASK-044 refresh handover docs: done, merged.
4. TASK-045 child-safety and privacy review: done, merged.
5. TASK-022 Turso adapters for content, guardian, admin and learning: done, merged.
6. TASK-030 connect the learning engine to practice and checks: done, merged.
7. TASK-046 export and delete across all Turso stores: done, merged.
8. TASK-049 restore drill and rollback steps: done, merged.
9. TASK-040 rate limits and abuse controls on every public route of the live medhora Worker: assigned 2 January 2027, ready now.
10. TASK-068 rate-limit ids unique. Start after TASK-040 is merged.
11. TASK-047 monitoring dashboards and alerts. Ready now.
12. TASK-064 child data policy and retention expiry. Ready now.
13. Next room: TASK-058 adaptive next question with saved reason, then TASK-072 read-aloud, text size and keyboard use (needs TASK-038).

## pilot lead

1. TASK-021 Turso adapters for shared, identity and practice: done, merged.
2. TASK-023 new API Worker skeleton with module routes: done, merged.
3. TASK-024 move MEDHORA read routes onto the new Worker: needs TASK-023 and TASK-019, both merged.
4. TASK-020 tutor: finish the rebase on PR #234. Ready now.
5. TASK-029 guardian and consent screens. Needs TASK-023 and TASK-024.
6. TASK-031 MEDHORA write routes on the new Worker. Needs TASK-024.
7. TASK-033 parent and guardian screens. Needs TASK-029.
8. TASK-034 reviewer screens. Needs TASK-031 (TASK-027 is merged).
9. TASK-050 tutor consent and flag wiring. Needs TASK-020 and TASK-033.
10. TASK-036, TASK-038 and TASK-039 after TASK-032 and TASK-033.

## Done in Room 2 (freebuff)

TASK-051 sign-off crash and bulk topic approval: merged.
TASK-048 question bank queries at one million rows: merged.
TASK-065 incident and safeguarding runbook: merged.

## Still unassigned

Any later work decided by the owner.
