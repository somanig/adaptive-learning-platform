# TASK-047 report

Agent: freebuff. Branch: `agent/freebuff/task-047-monitoring-alerts` from newest main (`ecb9520`, includes TASK-040).

## Outcome and scope

Added shared metric and alert modules plus worker monitoring hooks so error
rate, latency, failed sign-ins, blocked-by-consent refusals and rate-limit
blocks are visible as structured events and can raise alerts at set thresholds.
The `rate_limit.blocked` event shape from TASK-040 is reused. No personal data
is allowed in any label. Thresholds and alert targets are written down in
`docs/MONITORING.md` for Gopal to approve. Only `api/shared/`, `api/worker/`
monitoring hooks, tests and docs changed. No new package. No migration. No
merge, no deploy.

## Files added and changed

| File | Change | Purpose | Lines now | Tests covering it |
|---|---|---|---:|---|
| `api/shared/monitoring.ts` | changed | Optional event time, `rate_limit.blocked` event writer | 63 | `tests/monitoring.test.ts`, `api/worker/tests/monitoringHooks.test.ts` |
| `api/shared/metrics.ts` | added | Fixed metric names, label allowlist and cleaner, `recordMetric`, `summariseMetrics` | 103 | `tests/metrics.test.ts` |
| `api/shared/alerts.ts` | added | Fixed alert rules, `evaluateAlerts`, `raiseAlerts` | 176 | `tests/alerts.test.ts` |
| `api/shared/index.ts` | changed | Exports metrics and alerts | 11 | typecheck |
| `api/worker/deps.ts` | changed | Optional `monitor` in `WorkerDeps` | 42 | `tests/monitoringHooks.test.ts` |
| `api/worker/app.ts` | changed | Request, error, latency, failed sign-in, consent-blocked and rate-limit hooks | 125 | `tests/monitoringHooks.test.ts`, `tests/rateLimit.test.ts` |
| `api/worker/tests/helpers.ts` | changed | Memory monitor in test app | 188 | shared by worker tests |
| `api/worker/tests/monitoringHooks.test.ts` | added | Worker hook events, sample shapes, no personal labels, broken monitor safe | 137 | itself |
| `api/shared/tests/sampleShape.ts` | added | Loads sample event files and checks shape | 31 | `tests/metrics.test.ts`, `tests/monitoringHooks.test.ts` |
| `api/shared/tests/metrics.test.ts` | added | Fixed names, sample shapes, label cleaning, summary counts | 107 | itself |
| `api/shared/tests/alerts.test.ts` | added | Threshold boundaries, window expiry, alert event has no personal data | 137 | itself |
| `api/shared/tests/samples/*.json` | added | One sample event per metric, made-up values only | — | `tests/metrics.test.ts`, `api/worker/tests/monitoringHooks.test.ts` |
| `docs/MONITORING.md` | added | One-page metric and alert contract with thresholds and targets | 69 | Docs review |
| `api/shared/README.md` | changed | Lists metrics, alerts and monitoring doc | 26 | Docs review |
| `api/shared/REPORT.md` | changed | This report | — | Docs review |
| `docs/AGENT_TASKS.md` | changed | TASK-047 block at top of Active tasks with Agent report | — | Docs review |
| `docs/tasks/TASK-036-050.md` | changed | TASK-047 block removed | — | Docs review |

## Checks and results

- `npm run test:shared`: 49 pass, 0 fail.
- `npm run test:worker`: 131 pass, 0 fail.
- `npx tsc --noEmit`: exit 0.
- `npm run test:unit`: exit 0, all module suites pass.
- `bun run build:worker` (wrangler dry run, no deploy): exit 0.
- `node scripts/checkRepoSafety.mjs origin/main HEAD`: passed.

## Open items and exceptions

- Thresholds and alert targets need Gopal's approval. `ops-log` writes an
  `alert.raised` event to the monitor hook only; no external paging receiver is
  wired and no paid service was added.
- Alert evaluation is a library call. No scheduled trigger or dashboard screen
  reads it yet; `summariseMetrics` gives the counts for a future view.
- The new Worker practice routes do not call `requirePracticeConsent` yet, so
  blocked-by-consent counts cover any handler that throws the guardian
  `consent_required` error. Wiring consent into practice routes is out of this
  task's scope.
- Rebased onto newest main after TASK-040 merged. The branch reuses the
  merged `rate_limit.blocked` event from TASK-040 and the worker key handling.
- No coding-rule exceptions. No new package. Sample data is made-up only.

# TASK-015 report

Agent: freebuff. Branch: `agent/freebuff/task-015-shared-services`.

| File | Lines | Job |
|---|---|---|
| ports.ts | 26 | SharedStore and record types |
| errors.ts | 43 | AppError codes and safe error reply |
| validation.ts | 58 | Input checks |
| rateLimiter.ts | 57 | Fixed-window limiter |
| audit.ts | 62 | Audit writer, keeps four fields only |
| flags.ts | 55 | Flags, all off by default |
| memory.ts | 34 | In-memory store for tests |
| monitoring.ts | 47 | Monitor hook |
| index.ts | 8 | Exports |
| migrations/0001_shared.sql | 24 | audit_log, feature_flags, schema_migrations |
| tests/rateLimiter.test.ts | 47 | Limiter tests |
| tests/audit.test.ts | 60 | Audit tests |
| tests/flags.test.ts | 54 | Flag tests |
| tests/errors.test.ts | 58 | Error and input check tests |
| tests/monitoring.test.ts | 36 | Monitor tests |

Checks: `npm run test:shared` passes. Not deployed, migration not run anywhere.

Open: Medhora's `medhora/worker/pointsStreak.ts` and any other module still keep their own copies of limiter, audit or flag code until a later wiring task.
