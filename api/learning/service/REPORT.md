# TASK-030 report: connect the learning engine to practice and checks

**Branch:** `agent/freebuff/task-030-engine-wire` from `main`.

## Sources read

`docs/AGENT_CONTEXT.md`, the TASK-030 block in `docs/tasks/TASK-021-035.md`, `docs/AGENT_TASKS.md`, the ports of `api/learning/`, `api/practice/` and `api/content/`, and the module files needed to call the existing functions: `api/learning/engine.ts`, `questionSelection.ts`, `recommendation.ts`, `rules.ts`, `progress.ts`, `stateTransitions.ts`, `config.ts`, `memory.ts`; `api/practice/sessions.ts`, `attempts.ts`, `memory.ts`; `api/content/reviewRelease.ts`, `reviewSignoff.ts`, `reviewQueue.ts`, `questionBankRepository.ts`, `memory.ts`, and content test fixtures for the in-memory release setup.

## Files added or changed

| File | Lines | Purpose | Tests covering it |
|---|---:|---|---|
| `api/learning/service/attemptHandling.ts` | 108 | Records an attempt, feeds the engine once, returns mastery, next item and revisit prompt | `wire.test.ts` |
| `api/learning/service/checkHandling.ts` | 23 | Released-only check item lookup used before check attempts and to serve check items | `wire.test.ts` |
| `api/learning/service/nextItem.ts` | 55 | Engine factory and next-item selection from the recommendation pipeline | `wire.test.ts` |
| `api/learning/service/revisit.ts` | 29 | Revisit date and due prompt from `next_review_at` | `wire.test.ts` |
| `api/learning/service/index.ts` | 4 | Public exports | Typecheck |
| `api/learning/service/tests/contentFixtures.ts` | 94 | Test helper: in-memory content store with one approved and released bank item | Helper only |
| `api/learning/service/tests/wire.test.ts` | 266 | Five cases: attempt updates mastery once; generated never confirms; released check confirms; revisit date set; duplicate does not double count | Self |
| `api/learning/service/README.md` | 36 | Ownership, ports, rules and test command | Documentation |
| `api/learning/service/REPORT.md` | 37 | This report | Documentation |
| `package.json` | changed | Added `test:learning-wire` and chained it into `test:unit` | npm scripts |
| `docs/AGENT_TASKS.md`, `docs/tasks/TASK-021-035.md` | docs | Moved the TASK-030 block to the active board with Agent freebuff and Status review | Board |

Total for the service: about 665 lines including tests and docs. No new dependency. No migration. No Firestore, Firebase, Gemini or network import. No change to `api/learning/` engine rules or ports, `api/practice/`, `api/content/` or `medhora/`.

## Checks

- `npx tsc --noEmit`: passed (exit 0).
- `npm run test:learning-wire`: passed (5 tests, exit 0).
- `node scripts/checkRepoSafety.mjs`: passed (exit 0).

## Open items

1. A production Turso adapter for the learning, practice and content ports is separate work (TASK-022 and TASK-021).
2. The Worker learning routes still return 501. Route wiring is TASK-031.
3. No merge. No deploy.
