# Monitoring, metrics and alerts

This page carries out Phase 8 and TASK-047. It fixes the metric names, the label
rules, the proposed alert thresholds and the alert targets. **The thresholds are a
proposal: Gopal approves or changes them.** Nothing here is deployed.

## What is built

| Piece | Where | What it does |
|---|---|---|
| Metric names, labels, window summary, alert rules | `api/shared/metrics.ts` | One shared definition that the worker and dashboards both read |
| Request recording and alert dispatch | `medhora/worker/requestMetrics.ts` | Measures every MEDHORA API request and raises the rules |
| Wiring | `medhora/worker/index.ts` | Wraps the request handler; routes stay free of monitoring code |
| Alert receiver address | `medhora/worker/env.ts` | `ALERT_WEBHOOK_URL`, optional |

Nothing in this task writes learner data. A metric line never holds a name, an
email, an age, an answer or a child id; see the label rules below.

## Metric names

These strings are fixed. A dashboard or alert that uses one keeps working.

| Name | Level | When it is written |
|---|---|---|
| `medhora.request` | info | One line per successful or client-refused API request |
| `medhora.request.failed` | error | One line per request that answered 5xx |
| `medhora.signin.failed` | warn | One line per request that answered 401 |
| `medhora.consent.blocked` | info | One line per refusal caused by missing guardian consent |
| `medhora.alert.raised` | error | One line per alert the rules raise |

Each line is one JSON object: `name`, `level`, `at`, then `route`, `status`,
`durationMs`, and for an alert `ruleId`, `metric`, `observed`, `threshold`,
`windowMs`.

## Labels and the no-child-data rule

Labels come from a closed list, never from the request:

`health`, `config`, `practice.next`, `practice.answer`, `profile`, `summary`,
`curriculum`, `guardian`, `admin`, `other`.

A path is matched against fixed prefixes on a path boundary. Anything else,
including a path that holds an id, becomes `other`. A field outside the allowlist
is dropped, and a text value that holds `@`, a run of six or more digits, or
anything outside a short lowercase token is dropped too. That closes the open risk
"monitor fields are free-form" recorded in `docs/CHILD_SAFETY_READINESS.md`.

The four signals the task names map like this:

| Signal | How it is counted |
|---|---|
| Error rate | 5xx answers divided by all measured requests in the window |
| Latency | Request duration in milliseconds; the 95th percentile is used |
| Failed sign-ins | 401 answers |
| Blocked by consent | 403 answers with code `CONSENT_REQUIRED` or `ANALYTICS_CONSENT_REQUIRED` |

Health checks are measured but kept out of the alert window, so an uptime monitor
cannot flatter the error rate.

## Proposed thresholds for approval

Window: the last 5 minutes. A rule fires when the observed value **reaches** the
threshold. A rule that needs a minimum sample count stays quiet below it.

| Rule id | Signal | Fires at | Needs | Why this number |
|---|---|---|---|---|
| `error-rate-high` | error rate | 5% of requests | 20 requests | Above 5% of requests failing, a child is likely to meet a broken screen |
| `latency-p95-slow` | 95th percentile latency | 2000 ms | 20 requests | A question that takes over 2 seconds feels broken on a school device |
| `signin-failures-spike` | failed sign-ins | 10 in the window | none | Ten failures in five minutes is a real sign-in problem, not a typo |
| `consent-blocks-spike` | blocked by consent | 10 in the window | none | A jump suggests a consent or link fault, not one child being refused |

The same alert is raised at most once every 15 minutes, so a sustained fault does
not send a message on every request.

## Alert targets

Two targets, in order of preference. **Gopal chooses one.**

1. **Cloudflare Worker log alert (recommended, no new vendor).** Cloudflare keeps
   Worker logs; a notification policy on the `medhora.request.failed`,
   `medhora.alert.raised` and `medhora.consent.blocked` names sends mail or chat to
   the address the owner gives. Nothing new is deployed.
2. **Webhook receiver.** Set `ALERT_WEBHOOK_URL` to an HTTPS endpoint. The worker
   sends `{"alerts":[{"ruleId","metric","observed","threshold","note"}]}` and
   retries nothing. If the call fails, the request still answers normally and the
   failure stays in the log line.

Unset `ALERT_WEBHOOK_URL` means no outbound call at all. That is the default, and
it is what the tests use.

## Decisions needed from Gopal

- [ ] Approve or change the four thresholds above.
- [ ] Choose the alert target: Cloudflare log alert, or the webhook receiver, or both.
- [ ] Name the person and the address that receives an alert.
- [ ] Decide whether a child-data-free admin snapshot of the window is wanted later.
- [ ] Confirm the monitoring vendor question: no third-party analytics is wired today.

## What is not built, and why

- **No vendor dashboards.** Choosing a vendor is an owner decision; the metric
  names and labels are ready for whichever one is chosen.
- **No long-term metric store.** The worker keeps a rolling in-memory window of the
  last 1,000 samples for the alert rules. Isolates do not share memory, so the log
  stream is the record of truth and the dashboards read it.
- **No `api/worker/` wiring.** TASK-037's directive keeps this stream off the
  `api/worker` path, and the live MEDHORA backend is the Cloudflare Worker. The
  shared module is ready if that path is opened later.
- **No alert on practice content or child outcomes.** Those are product questions,
  not monitoring, and they would carry child data.

## Checking it works

```
npx tsx --test api/shared/tests/metrics.test.ts   # names, labels, thresholds, no personal data
cd medhora && npx vitest run tests/request-metrics.test.ts   # recording, alert at threshold, webhook
```

The tests prove: the metric names are fixed; a label never echoes a path or an id; a
failed sign-in, an error and a consent refusal are counted apart; an alert fires at
the threshold and stays quiet below it; the webhook payload holds counts only; and
a receiver that fails or is unset cannot break a request.
