# Monitoring metrics and alert rules

One page for the new API Worker (`api/worker/`) and `api/shared/`. Every metric
name is fixed in `api/shared/metrics.ts`. Every alert rule is fixed in
`api/shared/alerts.ts`. Thresholds and alert targets need Gopal's approval.

## Metrics

Labels hold fixed route ids, method names, status codes, bucket names, key
types and fixed reasons only. No user id, learner id, name, email, age, token,
IP address or request body is allowed in a label. The label cleaner drops any
other key.

| Metric name | Meaning | Labels | Alert rule and threshold | Alert target |
|---|---|---|---|---|
| `http.requests` | One API request handled | `method`, `route`, `status` | Base count for the error rate rule | `ops-log` |
| `http.errors` | One API request that answered 5xx | `method`, `route`, `status` | `error_rate_high`: 5% or more of the last 5 minutes, with at least 20 requests in that window | `ops-log` |
| `http.latency` | Request time in milliseconds | `route`, `ms` | `latency_p95_high`: 95th percentile is 2000 ms or more over 5 minutes, with at least 20 samples | `ops-log` |
| `auth.failed_sign_in` | One request refused with 401 by the auth guard | `route`, `status` | `failed_sign_ins_high`: 20 or more in 5 minutes | `ops-log` |
| `consent.blocked` | One request refused because guardian consent is missing (`consent_required`) | `reason`, `route` | `consent_blocked_high`: 10 or more in 5 minutes | `ops-log` |
| `rate_limit.blocked` | One request refused with 429 by a rate limit | `bucket`, `keyType`, `route` | `rate_limit_blocked_high`: 50 or more in 1 minute | `ops-log` |

`rate_limit.blocked` is the same event added for TASK-040. It is written once
per blocked request and never carries the user id or IP address.

## Alert rules for Gopal to approve

| Rule id | Metric | Fires when | Window | Minimum events | Severity | Target |
|---|---|---|---|---|---|---|
| `error_rate_high` | `http.errors` | 5% or more of requests are 5xx | 5 minutes | 20 requests | critical | `ops-log` |
| `latency_p95_high` | `http.latency` | 95th percentile is 2000 ms or more | 5 minutes | 20 samples | warn | `ops-log` |
| `failed_sign_ins_high` | `auth.failed_sign_in` | 20 or more failed sign-ins | 5 minutes | 20 | warn | `ops-log` |
| `consent_blocked_high` | `consent.blocked` | 10 or more blocked-by-consent refusals | 5 minutes | 10 | warn | `ops-log` |
| `rate_limit_blocked_high` | `rate_limit.blocked` | 50 or more blocked requests | 1 minute | 50 | warn | `ops-log` |

`ops-log` means one `alert.raised` monitoring event per fired rule, written to
the monitor hook from `api/shared/monitoring.ts` with fields `metric`,
`observed`, `ruleId`, `target`, `threshold` and `windowMs`. It holds no
personal data.

## Daily health email (TASK-069)

The daily cron in `api/worker/wrangler.jsonc` sends one plain-text health email
to the owner. It covers the last 24 hours and alerts when either condition is
true:

- server errors (5xx) are 5% or more of requests;
- zero successful answers were recorded.

The email always contains aggregate counts: requests, 5xx errors, error rate
and successful answers. It never contains a learner id, name, email, answer,
score or progress. The rules live in `api/shared/health.ts`; the email body is
built by `api/shared/healthEmail.ts`.

Required secrets (set with `wrangler secret put`, never committed):

| Secret | Purpose |
|---|---|
| `HEALTH_EMAIL_FROM` | verified sender address |
| `HEALTH_EMAIL_TO` | owner receiver address |
| `EMAIL_PROVIDER_URL` | HTTPS email relay endpoint |
| `EMAIL_PROVIDER_API_KEY` | bearer key for that relay |
| `CLOUDFLARE_ACCOUNT_ID` | account for Workers Analytics |
| `CLOUDFLARE_API_TOKEN` | read-only Workers Analytics token |
| `TURSO_DATABASE_URL` | canonical database |
| `TURSO_AUTH_TOKEN` | database token |

`CLOUDFLARE_WORKER_NAME` is optional and defaults to `medhora`. The relay
receives `{ from, to, subject, text }` with a bearer key, the same shape as a
Resend-compatible endpoint. Missing values make the health tick skip with
`health_email.skipped`; they never stop retention.

To check the owner mailbox without waiting for the cron, set the four email
secrets and run:

```sh
npm run health:test-email
```

That sends a synthetic alert through the same sender. The first live send is an
owner action; this task does not send email or deploy from the coding room.

## How the pieces work

- `api/shared/metrics.ts`: fixed metric names, label allowlists, label cleaner,
  `recordMetric`, `summariseMetrics` (plain counts for a window).
- `api/shared/alerts.ts`: `ALERT_RULES`, `evaluateAlerts(events, nowMs)` and
  `raiseAlerts(monitor, alerts)`. Evaluation is pure and uses event times.
- `api/worker/app.ts`: records `http.requests`, `http.errors`, `http.latency`
  and `auth.failed_sign_in` for every request; records `consent.blocked` when a
  handler throws the guardian `consent_required` error; records
  `rate_limit.blocked` when a rate limit refuses a request. A broken monitor
  never changes a reply.
- `api/shared/tests/samples/`: one sample event file per metric with made-up
  values only. `metrics.test.ts` and `monitoringHooks.test.ts` check event
  shapes against these files. `alerts.test.ts` checks the threshold and the
  no-personal-data rule for alerts.
- `api/shared/tests/samples/` file names: `http.requests.json`,
  `http.errors.json`, `http.latency.json`, `auth.failed_sign_in.json`,
  `consent.blocked.json`, `rate_limit.blocked.json`.

## Limits of this task

- The five-minute `ALERT_RULES` evaluation is still a library call; no
  dashboard page reads it yet. The separate daily health email reads its own
  24-hour counts. `summariseMetrics` gives the counts a dashboard needs.
- Consent refusal uses the guardian `consent_required` error path. The new
  Worker practice routes do not call `requirePracticeConsent` yet; when they
  do, the error path is already counted.
- No personal data in any metric event, sample or label. No keys or `.env`.
