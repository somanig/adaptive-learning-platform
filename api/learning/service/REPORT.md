# TASK-059 report: re-check, transfer and retention in the live flow

**Branch:** `agent/openhands/task-059-recheck-transfer-retention` from `main`.

## Sources read

`docs/AGENT_CONTEXT.md`, `docs/CODING_RULES.md`, the TASK-059 block in `docs/tasks/ROADMAP_TASKS.md`, the learning rules in `docs/MASTER_DEVELOPMENT_ROADMAP.md`, `api/learning/service/` (TASK-030 base), the learning ports and rules (`engine.ts`, `ports.ts`, `recommendation.ts`, `rules.ts`, `stateTransitions.ts`, `progress.ts`, `masteryModel.ts`, `summary.ts`, `questionSelection.ts`), the practice session and attempt code, the content question-bank evaluator (`questionBankRepository.ts`), and the content review/release helpers used by the test fixtures.

## What changed

- The delivered item's purpose now sets the learning mode when the caller does not name one, so a transfer item is transfer evidence and a retention item is retention evidence in a real practice session.
- A misconception re-check now runs inside `submitAttempt`. The candidate codes are the learner's own stored hypotheses, the content evaluator decides which of them the delivered item explicitly re-checks, and only a correct unassisted independent, transfer or retention answer clears them. Guided, supported and unrelated correct answers leave the hypothesis open.
- The revisit prompt now covers every objective with a due `next_review_at`, preferring the objective the recommendation picked. This is how the spaced revisit rule reaches the next activity from a session on another objective.

## Files added or changed

| File | Change | Purpose | Lines now | Tests covering it |
|---|---|---|---|---|
| `api/learning/service/sessionMode.ts` | added | Item purpose to learning mode, with session-kind fallback | 32 | `recheckTransferSpacing.test.ts` |
| `api/learning/service/misconceptionRecheck.ts` | added | Narrow question-bank port, re-check gate and index-to-code mapping | 64 | `recheckTransferSpacing.test.ts` |
| `api/learning/service/attemptHandling.ts` | changed | Wire purpose-derived mode, misconception re-check and due revisit into `submitAttempt` | 199 | `wire.test.ts`, `recheckTransferSpacing.test.ts` |
| `api/learning/service/revisit.ts` | changed | `pickDueRevisit` chooses the due revisit across objectives | 60 | `recheckTransferSpacing.test.ts` |
| `api/learning/service/index.ts` | changed | Export the new modules | 6 | Typecheck |
| `api/learning/service/tests/contentFixtures.ts` | changed | Seed released bank items by purpose and misconception map | 132 | Helper only |
| `api/learning/service/tests/recheckTransferSpacing.test.ts` | added | Four cases: re-check clears only on a fresh unassisted independent match (guided and supported work do not), an unrelated correct answer does not clear, transfer follows independent evidence, spacing fires only when due and extends on success | 407 | Self |
| `api/learning/service/README.md` | changed | Ownership, ports and the new rules | 42 | Documentation |
| `api/learning/service/REPORT.md` | changed | This report | 90 | Documentation |

Total for the service after the change: about 1,380 lines including tests and docs. No file over 500 lines. No new package. No migration. No Firestore, Firebase, Gemini or network import. No change to `api/learning/` engine rules or ports, `api/practice/`, `api/content/`, `medhora/`, `cloudflare/`, `src/` or `server/`.

## Checks

- `npx tsc --noEmit`: passed (exit 0) after installing the type-only `eslint` package that `tests/questionBankMigration.test.ts` imports; `package.json` was not changed for it.
- `npm run test:learning-wire`: passed (9 tests, exit 0).
- `npm run test:learning`: passed (52 tests, exit 0).
- `npm run lint`: passed (exit 0).
- `npm run question-bank:validate-drafts`: passed (exit 0).
- `npm run build`: passed (exit 0).
- `npm run test`: passed (exit 0).
- `npx tsx --test tests/*.test.ts`: passed (exit 0).
- `npm run test:unit`: passed (exit 0).
- SQL migration: none added or run.
- Merge and deploy: not performed.

## Open items

1. A caller can still name a learning mode explicitly. That is kept for backwards compatibility with the TASK-030 wire tests. Making the item purpose always win is a later integrity change; it would need those tests to be rewritten around purpose-specific items.
2. A production Turso adapter for the learning, practice and content ports is separate work (TASK-021 and TASK-022).
3. The Worker learning routes still return 501, and the practice attempt route still calls `recordAttempt` directly. Route wiring is TASK-031.
4. No merge. No deploy.

---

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
