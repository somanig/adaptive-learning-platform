# API Worker

The unified API Cloudflare Worker. It is plain TypeScript, has one entry, one
router, one route table per module, and one Wrangler config
(`api/worker/wrangler.jsonc`). Routes are thin: parse the request, run the
guards, call the module's public functions, and return JSON with `no-store`.
No business logic lives in this folder.

## Files

| File | Job |
|---|---|
| `index.ts` | Worker entry with a default `fetch` export |
| `app.ts` | Request pipeline: match, auth, rate limit, call route, audit, error map |
| `router.ts` | Route types and path/method matching |
| `errors.ts` | Safe error replies with no internals |
| `http.ts` | JSON reply helper with `no-store` and `nosniff` |
| `auth.ts` | Auth middleware over `api/identity` |
| `rateLimit.ts` | Rate limit key (user or IP), check over `api/shared`, monitor event |
| `audit.ts` | Request audit line and guardian audit sink over `api/shared` |
| `requestBody.ts` | JSON object body parser |
| `deps.ts` | `WorkerDeps` interface, rate limit rules, read clock, production store wiring |
| `scheduled.ts` | Scheduled retention tick: mode, job call, monitor event, failure rethrow |
| `retentionJob.ts` | Builds the Turso retention job from the environment, or null when unconfigured |
| `scheduledHealth.ts` | Daily health-email tick: skip, send, monitor event, failure rethrow |
| `healthEmail.ts` | Reads counts, evaluates the 24-hour rules and sends one email |
| `healthEmailJob.ts` | Builds the health job from Cloudflare, Turso and email secrets, or null |
| `cloudflareMetrics.ts` | Reads 24-hour Worker request and 5xx totals from Cloudflare Analytics |
| `answerMetrics.ts` | Counts correct MEDHORA practice attempts in the 24-hour window |
| `email.ts` | HTTP email transport behind the shared `EmailSender` port |
| `reads/` | MEDHORA read adapters over module public functions and the admin read port |
| `routes/` | One route table per module |

## Request pipeline

For every request the Worker does these steps in order:

1. Match the path and method. An unknown path gives 404. A known path with
   another method gives 405 with an `Allow` header.
2. Run the auth guard when the route names allowed roles. `api/identity`
   checks the Bearer token, reads the enabled profile and enforces the role.
   A missing or bad token gives 401. A wrong role gives 403. The Worker accepts
   the three identity roles plus the legacy `reviewer` role used by the staff
   review screens; the role still comes only from the enabled profile.
3. Check the route's rate limit bucket through `api/shared`. The key is the
   verified user id for signed-in callers, or the client IP for public callers.
   An exhausted bucket, or a bucket with no rule, gives a safe 429 with
   `Retry-After` and logs one `rate_limit.blocked` monitoring event.
4. Call the route handler, which calls the module's public functions.
5. Return JSON with `Cache-Control: no-store`.
6. Write one audit line per request through `api/shared` with the actor id,
   action `api.request` and the route id. No query, body, answer, name or email
   goes in the line. If the audit write fails, the reply is a safe 500.
7. Map errors to a safe reply. `AppError` keeps its code and message,
   `GuardianError` keeps its safe status and code, and any other error becomes
   a generic 500 reply with no stack trace or database text.

## Scheduled retention and health jobs

`index.ts` also exports `scheduled`. The cron trigger in `wrangler.jsonc` runs it once a day at 17:10 UTC
(01:10 Singapore). It runs no route and no request, and it never answers a browser.
The same tick runs the daily health email independently of retention.

Retention does this, in order:

1. Read `RETENTION_MODE`. `off` stops here; an empty value means `dry-run`; an unknown value means `off`.
2. Build the job from `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`. Missing values mean the tick skips and
   records `retention.skipped`.
3. Read the `retention.apply` flag and the newest restore point, then pass both to the safety gate in
   `api/guardian/retentionSafety.ts`. The gate also checks the environment, the clock and the policy.
4. Run one retention pass with a row cap of `RETENTION_MAX_ROWS` (default 2000) per data type.
5. Record one monitor event: `retention.dry_run`, `retention.applied` or `retention.failed`. A failed tick
   rethrows, so the platform marks the invocation failed.

The health email does this, in order:

1. Build the job from the sender, receiver, email provider, Cloudflare Analytics and Turso secrets.
   Missing values record `health_email.skipped` with `not_configured` and do not fail the cron.
2. Read the last 24 hours of requests and 5xx totals from Cloudflare Workers Analytics, and count correct
   `practice_attempts` rows in the same window.
3. Alert when 5xx errors are at least 5% of requests, or when there are zero successful answers.
4. Send one plain-text email with aggregate counts only, then record `health_email.sent` or
   `health_email.failed`. A failed send rethrows so the platform marks the run failed.

The owner can send a synthetic alert through the same transport with
`npm run health:test-email` after setting the secrets. The retention schedule and safety checks are in
`docs/RETENTION_POLICY.md`; the health conditions and secrets are in `docs/MONITORING.md`.

## Route tables

Every route has a required `rateLimit.bucket`. `deps.ts` sets the rules:

| Bucket | Limit | Used by |
|---|---|---|
| `health` | 300/min | `GET /api/health` |
| `read` | 120/min | signed-in and public reads, pending GET routes |
| `write` | 30/min | signed-in writes and pending POST/PUT/PATCH/DELETE routes |
| `login` | 10/min | `POST /api/auth/login` |
| `report` | 5/min | `POST /api/report` |

`docs/RATE_LIMITS_PUBLIC_ROUTES.md` lists every route, its limit and its reply
fields. Samples for each route are in `api/worker/tests/samples/`.

| Module | Routes | State |
|---|---|---|
| health | `GET /api/health` | wired, 200 `{ ok: true }` |
| auth | `POST /api/auth/login` | pending 501, login bucket |
| report | `POST /api/report`, `GET /api/report` | wired; create is student only on the report bucket, queue is admin only on the read bucket |
| public | `GET /api/config`, `GET /api/subjects` | wired, public, MEDHORA read shapes |
| identity | `GET /api/me`, `GET /api/me/profile` | wired, any signed-in role |
| practice | `POST /api/practice/answer`, `POST /api/practice/sessions`, `POST /api/practice/attempts`, `GET /api/me/summary` | wired; writes student only, summary needs a student profile |
| guardian | `POST /api/guardian/link`, `GET /api/guardian/children`, `POST /api/guardian/consent`, `POST /api/guardian/export`, `POST /api/guardian/delete` | wired, guardian only |
| review | `POST /api/review/:topicId/:questionId`, `POST /api/signoff/:topicId/:questionId`, `POST /api/signoff-batch/:topicId`, `POST /api/release/:topicId`, `POST /api/withdraw/:topicId`, `POST /api/release-batch`, `POST /api/withdraw-batch` | wired; review and sign-off need reviewer or admin, release and withdraw need admin |
| content | `/api/content/*` | not wired, 501 |
| learning | `/api/learning/*` | not wired, 501 |
| admin | `GET /api/admin/summary`, `GET /api/admin/students`, `GET /api/admin/students/:uid`, `PATCH /api/admin/accounts/:uid`, `PATCH /api/admin/users/:uid`, `PATCH /api/admin/students/:uid/profile`; other write methods under `/api/admin/*` | reads and listed writes wired, admin only; question edits and enrollment decisions stay 501 |

`routes/pending.ts` builds the 501 tables. To wire a module later, replace the
`pendingRoutes(...)` call in its route file with thin handlers for the same
paths and methods. The router, guards, rate limit and audit stay unchanged.
Every pending route still has a rate limit bucket.

The learner id on practice routes always comes from the verified token. A
`learnerId` field in the body is ignored.

## Monitoring hooks

`app.ts` records fixed metrics through `api/shared/metrics.ts` on every
request: `http.requests`, `http.errors` (5xx), `http.latency`,
`auth.failed_sign_in` (401), `consent.blocked` (guardian `consent_required`)
and `rate_limit.blocked` (429). Labels hold fixed route ids and facts only, never
a user id, learner id, email, name, token or IP address. A broken monitor never
changes a reply. Metric meanings, alert rules and thresholds are in
`docs/MONITORING.md`.

## Production wiring

`deps.ts` exposes `createDepsFromEnv`. It returns `null` today because the
content and guardian Turso stores arrive with TASK-022 and the admin module
with TASK-019. While it returns `null`, the production entry fails closed:
`GET /api/health` answers 200 and every other route gets a safe 503. When the
stores land, build the identity, practice, content, guardian and shared stores
and the admin read port there with `FirebaseTokenVerifier`,
`createRateLimiter`, a monitor and `readPublicWebConfig`, and the full route set
turns on.

## MEDHORA read routes (TASK-024)

The read routes keep the MEDHORA paths, status codes, JSON keys and `no-store`
cache header. `reads/profile.ts` maps the guardian learner profile to
`GET /api/me/profile`. `reads/summary.ts` builds `GET /api/me/summary` from the
practice module summary and maps objective ids to topic titles through the
content module; the admin student detail spreads the same summary.
`reads/adminReads.ts` holds the admin read port (`AdminReads`). The admin
module is wired through `WorkerDeps.adminStore`; unmatched admin write paths
stay 501 until a module method exists for them.

## MEDHORA write routes (TASK-031)

The write routes keep the MEDHORA paths and JSON keys:

| Route | Role | Module call |
|---|---|---|
| `POST /api/practice/answer` | student | `api/practice` session start and `recordAttempt` |
| `POST /api/guardian/link`, `POST /api/guardian/consent`, `POST /api/guardian/export`, `POST /api/guardian/delete` | guardian | `api/guardian` link, consent, export and deletion |
| `POST /api/review/:topicId/:questionId` | reviewer or admin | `api/admin` review decision |
| `POST /api/signoff/:topicId/:questionId`, `POST /api/signoff-batch/:topicId` | reviewer or admin | `api/content` sign-off |
| `POST /api/release/:topicId`, `POST /api/release-batch`, `POST /api/withdraw/:topicId`, `POST /api/withdraw-batch` | admin | `api/content` release and withdrawal |
| `PATCH /api/admin/accounts/:uid`, `PATCH /api/admin/users/:uid` | admin | `api/admin` role and enabled flags |
| `PATCH /api/admin/students/:uid/profile` | admin | `GuardianStore.putLearnerProfile` |

`POST /api/practice/answer` first calls `requirePracticeConsent`, so a child
without an active practice or all consent gets 403 and no attempt is stored.
It then checks the `question` object sent by the browser, because the unified
Worker has no server-side question table yet. The attempt is stored through
`api/practice`, and a replay of the same attempt id returns the stored result
with `duplicate: true`. The learner id always comes from the verified token.

`api/worker/routes/adminWrites.ts` holds the admin user writes and the legacy
dimensional review route. `api/worker/routes/review.ts` holds the content
sign-off and release routes. Both write one `api.request` audit line through
`api/shared`; module decisions add their own safe audit lines.

Admin question edits and enrollment decisions still answer 501: `api/content`
and `api/admin` have no write function for them on main. `PUT /api/me/profile`
also stays out of this task because the learner profile port has no
`practiseAsStudent` field.

Secrets are set with `wrangler secret put` (for example `FIREBASE_PROJECT_ID`).
No key or value is committed.

## Tests and build

```sh
npm run test:worker
npm run build:worker
```

`test:worker` runs the route tests with in-memory stores, a fake token
verifier and a memory monitor. `build:worker` runs `wrangler deploy --dry-run` against
`api/worker/wrangler.jsonc` to check the bundle. Neither command deploys.

Test fixtures use made-up sample ids only. No real names, emails, ages or
learner data are used.
