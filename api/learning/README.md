# api/learning

Plain TypeScript port of the prototype adaptive learning engine. It decides the next practice item, updates mastery, sets `next_review_at` and reports progress.

## Ownership and boundaries

- Owns mastery state and the `mastery` / `mastery_applied_attempts` tables in `migrations/0001_learning.sql`.
- Does not import `src/`, `server/`, `cloudflare/`, Firestore, Gemini or network clients.
- Reuses curriculum data and types from `api/content/`.
- `MemoryAttemptsReader`, `MemoryMasteryStore` and `MemoryQuestionChooser` are the test adapters.

## Ports

- `AttemptsReader` (`ports.ts`) reads recent attempts for one learner, newest first.
- `MasteryStore` (`ports.ts`) reads and writes mastery per learner and objective, and keeps an idempotency ledger so a duplicate attempt is not counted twice.
- `QuestionChooser` (`ports.ts`) supplies already eligible, student-safe question records.
- `CalibratedQuestionLookup` (`ports.ts`) verifies a calibrated candidate against its backing store.

## Rules

- Practice and generated items move a learner towards mastery but never confirm it.
- Only a released bank item in a `check` session can confirm mastery.
- `next_review_at` drives revisit prompts. When it has passed, a confirmed objective moves to `retention_check_due`.
- No streak penalties, ranking or ability labels. Student copy uses calm labels.
- A learner may read only their own mastery.
- Mastery strength is the prototype legacy evidence score; scheduled revisit is its decay.

## Student pathways (TASK-090)

A pathway is a route the app proposes through steps. Each step carries an evidence rule, and a required step finishes only when that rule is met. The pathway never decides mastery: mastery stays with the engine, and a check that claims independence still needs a released bank question.

| File | Job |
|---|---|
| `pathwayPlan.ts` | the step and rule types, plus `proposePathway` |
| `pathwayEvidence.ts` | `evaluateStepRule`: does the saved evidence meet this rule? |
| `pathwayProgress.ts` | apply evidence, `finishStep`, `skipStep`, `nextStep`, `pathwayCompletion` |

Rules:

- An objective already held and not yet due gets no step. A due revisit gets one required `revisit` step.
- Anything else gets a required `practise` step (three correct answers by default) then a required `confirm` step.
- `confirm` and `retention` steps need a released bank question in a `check` session, the same rule as `canConfirmMastery`. A `retention` step also needs that answer after the revisit date.
- `finishStep` re-reads the evidence and refuses a required step whose rule is unmet. It never trusts a caller's flag.
- Steps run in order: a later step stays locked until every required step before it is finished.
- An optional step may be skipped; a required step may not. A skipped step cannot be finished later.
- A wrong, skipped, unreadable or unavailable answer never counts towards `practise`.
- Hints do not block a `practise` step. The hint penalty belongs to mastery strength, not to the route.

`PathwayStore` (`ports.ts`), `MemoryPathwayStore` (`memory.ts`) and `migrations/0002_learning_pathways.sql` hold a learner's route. The migration is add-only and is not run by the task.

## Running tests

From the repository root:

```sh
npm run test:learning
```

The root `test:unit` script runs this suite after `test:content`. `npm run test:learning` covers the pathway files (`pathwayProposal`, `pathwayEvidence`, `pathwayProgress`).
