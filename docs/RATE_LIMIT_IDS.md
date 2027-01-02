# Rate-limit ids

One page for TASK-068 (roadmap 22). It lists every rate-limit id used in the
app and in the Wrangler config files, compares them, and states what the owner
must check in the Cloudflare account. No limit value was changed.

## 1. New API Worker (`api/worker/`)

The new Worker uses the in-memory `RateLimiter` in `api/shared/rateLimiter.ts`.
Its ids are bucket names only. It declares no Cloudflare `ratelimits` binding,
so these names never enter a Cloudflare namespace.

### Rule ids (5)

A rule is a bucket name with one limit and one window. A route that names a
rule that does not exist is refused, so the default is closed.

| Rule id (`api/worker/deps.ts`) | Limit | Routes |
|---|---|---|
| `health` | 300 / 60 s | 1 |
| `read` | 120 / 60 s | 14 |
| `write` | 30 / 60 s | 23 |
| `login` | 10 / 60 s | 1 |
| `report` | 5 / 60 s | 1 |

### Route ids (40)

Every route in `buildRoutes()` has one unique route id and names one rule.

| Route id | Rule |
|---|---|
| `admin.accounts.update` | `write` |
| `admin.pending.delete` | `write` |
| `admin.pending.patch` | `write` |
| `admin.pending.post` | `write` |
| `admin.pending.put` | `write` |
| `admin.review.decision.create` | `write` |
| `admin.students.list` | `read` |
| `admin.students.profile.update` | `write` |
| `admin.students.read` | `read` |
| `admin.summary.read` | `read` |
| `admin.users.update` | `write` |
| `auth.login` | `login` |
| `config.read` | `read` |
| `content.pending.get` | `read` |
| `content.pending.post` | `write` |
| `daily.task.read` | `read` |
| `guardian.children.list` | `read` |
| `guardian.consent.change` | `write` |
| `guardian.delete.create` | `write` |
| `guardian.export.create` | `write` |
| `guardian.link.create` | `write` |
| `guardian.monthlySummary.read` | `read` |
| `health.get` | `health` |
| `identity.me` | `read` |
| `identity.profile.read` | `read` |
| `learning.pending.get` | `read` |
| `learning.pending.post` | `write` |
| `practice.answer.create` | `write` |
| `practice.attempts.create` | `write` |
| `practice.sessions.create` | `write` |
| `practice.summary.read` | `read` |
| `report.create` | `report` |
| `report.list` | `read` |
| `review.release.batch` | `write` |
| `review.release.create` | `write` |
| `review.signoff.batch` | `write` |
| `review.signoff.create` | `write` |
| `review.withdraw.batch` | `write` |
| `review.withdraw.create` | `write` |
| `subjects.list` | `read` |

## 2. Other app rate-limit ids

| Source | Ids | Notes |
|---|---|---|
| `server/middleware/apiRateLimit.ts` | key prefixes `general`, `sensitive` | Per-process Express limiter. Not a Cloudflare binding. |
| `medhora/worker/hintSource.ts` | no bucket id; Turso key `medhora-hint:<uid hash>` | Daily tutor hint limit of 20 calls (`MAX_HINTS_PER_DAY`) counted in table `tutor_hint_calls`. A database counter, not a Cloudflare binding, so it cannot clash with a namespace id. |
| `cloudflare/worker.ts` | binding names `API_IP_LIMITER`, `USER_API_LIMITER`, `USER_WRITE_LIMITER` | Uses the bindings from `wrangler.jsonc`. |

## 3. Cloudflare config rate-limit ids

Only `wrangler.jsonc` (Worker `adaptive-p6-pilot`) declares `ratelimits`
bindings. The other tracked Wrangler configs declare none.

| Config | Worker | Binding name | `namespace_id` | Limit |
|---|---|---|---|---|
| `wrangler.jsonc` | `adaptive-p6-pilot` | `API_IP_LIMITER` | `9026123001` | 240 / 60 s |
| `wrangler.jsonc` | `adaptive-p6-pilot` | `USER_API_LIMITER` | `9026123002` | 120 / 60 s |
| `wrangler.jsonc` | `adaptive-p6-pilot` | `USER_WRITE_LIMITER` | `9026123003` | 30 / 60 s |
| `api/worker/wrangler.jsonc` | `medhora-api` | none | none | none |
| `medhora/wrangler.toml` | `medhora-worker` | none | none | none |
| `medhora/wrangler.deploy.toml` | `medhora` | none | none | none |

## 4. Comparison result

- Route ids: 40, all unique. Every route has a non-empty bucket that names a rule.
- Bucket and rule ids: 5, all unique. Every rule is used by at least one route,
  and the route counts in the rule table match the route table.
- Cloudflare binding names: unique per Worker.
- Cloudflare namespace ids: `9026123001`, `9026123002`, `9026123003` are
  distinct and all are positive integers. No two Worker configs in the
  repository share a namespace id.
- The new API Worker's bucket names are in-memory keys, not Cloudflare
  namespaces, so they do not clash with any Cloudflare id. The MEDHORA tutor
  hint limit is a Turso row count keyed by a learner hash, so it has no id that
  can clash either.
- No clash was found in the repository, so no config value was changed.

## 5. What the owner must check in Cloudflare

The repository cannot prove account-wide uniqueness. Cloudflare requires each
`namespace_id` to be unique in the account. Two bindings with the same
`namespace_id` share counters across Workers, even if the limits differ.
Cloudflare also states that rate limiting bindings are not shown in the
Cloudflare dashboard, so use the API.

1. List every Worker in the account:
   `GET /accounts/{account_id}/workers/scripts`
   (or `npx wrangler deployments` for a known Worker).
2. For each Worker, read its bindings:
   `GET /accounts/{account_id}/workers/scripts/{script_name}/settings`
   and, when versions are used,
   `GET /accounts/{account_id}/workers/scripts/{script_name}/versions`.
   Look for bindings with `type: "ratelimit"` and read their `namespace_id`.
3. Confirm that only `adaptive-p6-pilot` uses `9026123001`, `9026123002` and
   `9026123003`. No other Worker in the account may use them.
4. If another Worker uses one of these ids, it is a clash. Choose a new,
   unused positive integer for one side in that Worker's Wrangler config and
   deploy it as usual (limits stay the same). Do not change production
   Cloudflare from this task.
5. Record the result in the production readiness gate document.

## 6. Guard test

`api/worker/tests/rateLimitIds.test.ts` runs with `npm run test:worker` and
`npm run test:unit`. It collects route ids, bucket ids, rule ids and the
Cloudflare bindings from `wrangler.jsonc`, `api/worker/wrangler.jsonc`,
`medhora/wrangler.toml` and `medhora/wrangler.deploy.toml`. It fails on a
missing or duplicate id, on a route with no rule, and on a `namespace_id` that
is shared by two Worker configs or by two bindings in the same Worker.

It also reads this page. A new or renamed route, a changed rule, a wrong route
count or a new Cloudflare binding fails the test until the page is updated, so
the list the owner checks cannot drift from the code.
