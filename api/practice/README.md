# `api/practice`

Plain TypeScript module for practice sessions, check sessions, attempts, and scoring.

## Ownership

- **Owns:** `sessions`, `attempts`, and `misconception_events` (see `migrations/0001_practice.sql`).
- **Does not own:** `mastery` (mastery is written only by the `learning` module).
- **No external SDKs:** No Firestore or Gemini imports.

## Interfaces

- `PracticeStore` (`ports.ts`): read and write methods for sessions, attempts, and misconception events. `MemoryPracticeStore` (`memory.ts`) provides an in-memory implementation for tests.
- `AnswerChecker` (`ports.ts`): `check(question, input): boolean`, decoupling attempt recording from any specific question generator.

## Running tests

From the repository root:

```bash
npm run test:practice
```
