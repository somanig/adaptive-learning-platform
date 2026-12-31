# api/shared

Shared services used by the other modules. Plain TypeScript, no Firestore or Gemini imports.

## What it owns

- `ports.ts`: `SharedStore` (audit log and feature flags) and the record types.
- `memory.ts`: in-memory store for tests.
- `errors.ts`: `AppError` with a code and status, and a reply that never shows a stack trace.
- `validation.ts`: small checks for text, numbers, booleans and enums.
- `rateLimiter.ts`: fixed-window limiter per key and bucket. A bucket with no rule is refused.
- `audit.ts`: audit writer. It keeps only actor, action, target and time. Answers, names, emails and ages are never stored.
- `flags.ts`: known flags, all off by default. Unknown flag keys are refused.
- `monitoring.ts`: a monitor hook. The default does nothing; tests use the memory monitor.

## Run the tests

```
npm run test:shared
```
