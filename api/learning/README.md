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

## Running tests

From the repository root:

```sh
npm run test:learning
```

The root `test:unit` script runs this suite after `test:content`.
