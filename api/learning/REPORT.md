# TASK-013 report: adaptive learning engine port

**Branch:** `agent/freebuff/task-013-learning-engine` from `main` (`0f3387c`).

## Source files read

`docs/ARCHITECTURE.md` (sections 5.4, 6, 7), `docs/CODING_RULES.md`, `docs/AGENT_TASKS.md` (TASK-013), `src/lib/adaptiveEngine.ts`, `src/lib/questionRepository.ts`, `src/types/domain.ts`, `src/types/questionBank.ts`, `src/data/syntheticSeeds.ts`, `cloudflare/adaptiveSelection.ts`, `server/services/p6CalibratedSelection.ts`, `tests/adaptiveQuestionSelection.test.ts`, `tests/p6CalibratedSelection.test.ts`, `tests/cloudflareAdaptiveSelection.test.ts`, `tests/phase2AdaptiveDelivery.test.ts`, `tests/phase21SecurityIsolation.test.ts`, `tests/runVerification.ts`, `api/practice/*` and `api/content/*` for the module pattern.

## Ported behaviour

- Qualitative mastery states, evidence criteria, confidence, misconception tags, hint demotion, correlated retry groups, diagnostic provisional evidence, retention checks and legacy evidence strength (`stateTransitions.ts`, `progress.ts`, `masteryModel.ts`).
- Strength is the prototype legacy evidence score. Decay is the scheduled revisit from `next_review_at`, which moves a confirmed objective to `retention_check_due`.
- Check vs practice: only released bank items in `check` sessions can confirm mastery; practice and generated items cap at `approaching_independent`.
- Calibrated difficulty selection (`chooseAdaptiveDifficulty`), calibrated candidate ranking and backing-store verification.
- Next-item recommendation pipeline, diagnostic session restore, six-layer evidence bundle, and student progress summary with calm labels.
- Idempotent attempt processing, duplicate-attempt ledger, own-learner mastery access.
- No Firestore, Gemini, `server/`, `src/` or `cloudflare/` dependency.

## Files added

| File | Lines | Purpose | Tests covering it |
|---|---:|---|---|
| `api/learning/calibratedDifficulty.ts` | 33 | Calibrated 1-10 difficulty and band mapping | `calibratedDifficulty.test.ts` |
| `api/learning/calibratedSelection.ts` | 86 | Rank calibrated P6 candidates and verify them | `calibratedSelection.test.ts` |
| `api/learning/config.ts` | 24 | Default adaptive config | Used by all engine tests |
| `api/learning/diagnostic.ts` | 89 | Diagnostic item selection and exact restore | `diagnostic.test.ts` |
| `api/learning/engine.ts` | 137 | `LearningEngine` facade over the ports | `engineRules.test.ts` |
| `api/learning/evidence.ts` | 152 | Six-layer evidence bundle | `evidenceBundle.test.ts` |
| `api/learning/index.ts` | 16 | Public exports | Typecheck |
| `api/learning/labels.ts` | 50 | Internal and student-facing labels | `labels.test.ts` |
| `api/learning/masteryModel.ts` | 46 | Strength and revisit decay helpers | `masteryModel.test.ts`, `engineRules.test.ts` |
| `api/learning/memory.ts` | 89 | In-memory reader, mastery store and chooser | `memory.test.ts`, `engineRules.test.ts` |
| `api/learning/migrations/0001_learning.sql` | 24 | Add-only mastery schema and ledger | Not run |
| `api/learning/ports.ts` | 86 | `AttemptsReader`, `MasteryStore`, chooser ports | `memory.test.ts` |
| `api/learning/progress.ts` | 73 | Empty progress and qualitative criteria | `stateTransitions.test.ts` |
| `api/learning/questionSelection.ts` | 312 | Difficulty band, pool and diagnostic selection | `recommendation.test.ts`, `diagnostic.test.ts` |
| `api/learning/recommendation.ts` | 335 | Next-item recommendation pipeline | `recommendation.test.ts`, `engineRules.test.ts` |
| `api/learning/rules.ts` | 90 | Check/practice rules and mastery record mapping | `engineRules.test.ts` |
| `api/learning/stateTransitions.ts` | 274 | Qualitative state transition engine | `stateTransitions.test.ts` |
| `api/learning/summary.ts` | 52 | Own-learner student progress summary | `summary.test.ts`, `engineRules.test.ts` |
| `api/learning/tests/helpers.ts` | 81 | Synthetic question and attempt fixtures | Helper only |
| `api/learning/tests/*.test.ts` (11 files) | 823 | Ported prototype and interface tests | Self |
| `api/learning/README.md` | 36 | Ownership, ports and rules | Documentation |
| `api/learning/REPORT.md` | ~65 | This report | Documentation |
| `package.json` | changed | Added `test:learning`; chained at end of `test:unit` after `test:content` | npm scripts |

Total: approximately 2,969 lines across code, tests and docs. No new package dependency. No file over 500 lines. No copied data files.

## Checks

- `npx tsc --noEmit`: passed (exit 0).
- `npm run test:learning`: passed (49 tests, exit 0).
- `npm run test:unit`: passed (exit 0), including `test:shared`, `test:practice`, `test:identity`, `test:guardian`, `test:content` and `test:learning`.
- SQL migration: not run, as required.
- Merge and deploy: not performed.

## Open items

1. A production Turso adapter for `AttemptsReader`, `MasteryStore` and the question chooser is separate integration work.
2. Connecting `practice` attempts to `LearningEngine` is part of Phase 6 step 4 and was not changed here.
3. `mastery_applied_attempts` is add-only and has not been applied to any database.
