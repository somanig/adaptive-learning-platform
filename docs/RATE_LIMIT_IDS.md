# Rate-limit ids

One page for TASK-068 (roadmap 22). It lists every rate-limit id used in the
app and in the Wrangler config files, compares them, and states what the owner
must check in the Cloudflare account. No limit value was changed.

## 1. New API Worker (`api/worker/`)

The new Worker uses the in-memory `RateLimiter` in `api/shared/rateLimiter.ts`.
Its ids are bucket names only. It declares no Cloudflare `ratelimits` binding,
so these names never enter a Cloudflare namespace.

| Rule id (`api/worker/deps.ts`) | Limit | Routes that use it |
|---|---|---|
| `health` | 300/min | `health.get` |
| `read` | 120/min | `config.read`, `subjects.list`, `identity.me`, `identity.profile.read`, `practice.summary.read`, `guardian.children.list`, `content.pending.get`, `learning.pending.get`, `admin.summary.read`, `admin.students.list`, `admin.students.read` |
| `write` | 30/min | `practice.sessions.create`, `practice.attempts.create`, `guardian.consent.change`, `content.pending.post`, `learning.pending.post`, `admin.pending.post`, `admin.pending.put`, `admin.pending.patch`, `admin.pending.delete` |
| `login` | 10/min | `auth.login` |
| `report` | 5/min | `report.create` |

Route ids (23): `admin.pending.delete`, `admin.pending.patch`, `admin.pending.post`,
`admin.pending.put`, `admin.students.list`, `admin.students.read`,
`admin.summary.read`, `auth.login`, `config.read`, `content.pending.get`,
`content.pending.post`, `guardian.children.list`, `guardian.consent.change`,
`health.get`, `identity.me`, `identity.profile.read`, `learning.pending.get`,
`learning.pending.post`, `practice.attempts.create`, `practice.sessions.create`,
`practice.summary.read`, `report.create`, `subjects.list`.

## 2. Other app rate-limit ids

| Source | Ids | Notes |
|---|---|---|
| `server/middleware/apiRateLimit.ts` | key prefixes `general`, `sensitive` | Per-process Express limiter. Not a Cloudflare binding. |
| `medhora/worker/` | none | The MEDHORA Worker has no rate limiter. |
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

- Route ids: 23, all unique. Every route has a non-empty bucket.
- Bucket and rule ids: 5, all unique. Every route bucket has a rule, and every
  rule is used by at least one route.
- Cloudflare binding names: unique per Worker.
- Cloudflare namespace ids: `9026123001`, `9026123002`, `9026123003` are
  distinct and all are positive integers. No two Worker configs in the
  repository share a namespace id.
- The new API Worker's bucket names are in-memory keys, not Cloudflare
  namespaces, so they do not clash with any Cloudflare id.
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
