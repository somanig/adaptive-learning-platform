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
- `monitoring.ts`: a monitor hook, the memory monitor for tests and `recordRateLimitBlocked`, which writes a `rate_limit.blocked` event with route, bucket and key type only. A monitor failure never changes a reply.
- `metrics.ts`: fixed metric names, label allowlists, `recordMetric`, label cleaning and `summariseMetrics` window counts.
- `alerts.ts`: fixed alert rules and thresholds, `evaluateAlerts`, and `raiseAlerts` which writes `alert.raised` events with no personal data.
- `health.ts`: the pure 24-hour daily health rule for the 5% server-error and zero-successful-answer alerts.
- `email.ts`: the small `EmailSender` port. The transport adapter lives in `api/worker/`.
- `healthEmail.ts`: plain-text daily email builder. It carries aggregate counts and fixed reasons only.
- `docs/MONITORING.md` at repo root lists every metric, its meaning, its alert rule and threshold, and the daily health email configuration.

## Run the tests

```
npm run test:shared
```

Samples for metric event shapes are in `api/shared/tests/samples/`.
