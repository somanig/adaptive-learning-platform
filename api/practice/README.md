# api/practice

Plain TypeScript module owning practice sessions, check sessions, diagnostic sessions, answer evaluation, attempt recording, misconception events, points, streaks and learner practice summaries.

## Ownership and boundaries

- Owns the `sessions`, `attempts` and `misconception_events` tables defined in `migrations/0001_practice.sql`.
- Does not own or write mastery. Mastery is written only by the learning engine.
- Contains no Firestore, Gemini, database-client or question-generator imports.
- Each attempt references exactly one reviewed-bank `itemId` or generated `generatedItemId`.
- Attempt response, result and optional selected `practiceMethod` are persisted as the learner's practice evidence. `migrations/0002_practice_method.sql` adds a constrained nullable column so historical attempts remain readable. Tests use synthetic identifiers and content only.
- `MemoryPracticeStore` is the test adapter. A production Turso adapter and route wiring are separate integration work.

## Interfaces

- `PracticeStore` in `ports.ts` defines session, attempt and misconception-event reads and writes. `MemoryPracticeStore` in `memory.ts` implements it for tests. `createAttemptIfAbsent` is the idempotent insert boundary.
- `AnswerChecker` in `ports.ts` separates answer checking from question generation. `answerChecker.ts` preserves MEDHORA's numeric/fraction and multiple-choice rules and delegates evaluator-backed questions to the deterministic evaluator port.
- `evaluatorTypes.ts` defines the local evaluator contract. `mathEvaluator.ts` ports deterministic exact-choice, rational, numeric, percentage, ratio, tolerance, equivalent-form, simplified-form and skip handling.
- `sessions.ts` supports `practice`, `check` and `diagnostic` kinds. Start and finish accept an injectable clock; finish uses the clock when no end timestamp is supplied.
- `attempts.ts` validates learner/session/objective ownership, item identity, response metadata and timestamps; it saves skips distinctly and creates idempotent misconception events for incorrect answers.
- `pointsStreak.ts` ports the MEDHORA rules: 10 points for correct, 4 for incorrect, 0 for skipped, de-duplicated by attempt ID, with consecutive active days calculated in Singapore time.
- `summary.ts` returns session-kind counts, outcome counts, activity dates, recent attempts, objective accuracy, points and streak. It supports an injected metrics provider for compatibility and uses the ported points/streak functions by default.
- `dailyPlan.ts` builds the short daily task: up to three objectives taken from learning engine evidence (a due revisit first, then the lowest strength, then the longest untouched), three questions each, with the first objectives of the learner's level used only when the child has no evidence yet. The task never ranks or labels a child.
- `dailyStreak.ts` reads daily progress from this learner's own answered attempts in Singapore time. A day counts only when it reached the day's target, so a single tap never keeps a streak. `singaporeToday` and `answeredCountsBySingaporeDate` are the shared helpers.
- `badges.ts` awards four simple badges from finished days: first daily task, three days running, a full week and ten daily tasks. Badge wording is effort based, never ability based.
- `pointsStreak.streakEndingOn` is the shared consecutive-day counter. `computeDailyStreak` now calls it, so the points streak and the daily streak use one rule.

## Running tests

From the repository root:

```sh
npx tsx --test api/practice/tests/*.test.ts
```

The root `test:unit` script also runs `test:practice`.
