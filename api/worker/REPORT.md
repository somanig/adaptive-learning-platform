# API Worker reports

## TASK-031 — MEDHORA write routes report

### Outcome

Moved every MEDHORA write family named by the task onto the new Worker with
the old paths and reply keys:

| Route | Role | Module call | Old shape source |
|---|---|---|---|
| `POST /api/practice/answer` | student | `api/practice` `startSession` and `recordAttempt` | `handlePracticeAnswer` in `medhora/worker/index.ts` |
| `POST /api/guardian/link` | guardian | `linkChildByCode` | `handleLinkChild` in `medhora/worker/guardian.ts` |
| `POST /api/guardian/consent` | guardian | `grantOrWithdrawConsent` | existing route, shape kept |
| `POST /api/guardian/export` | guardian | `buildChildExport` | `handleExportData` in `medhora/worker/guardian.ts` |
| `POST /api/guardian/delete` | guardian | `deleteChildData` | `handleDeleteData` in `medhora/worker/guardian.ts` |
| `POST /api/review/:topicId/:questionId` | reviewer or admin | `api/admin` `recordReviewDecision` | `saveReviewDecision` in `medhora/worker/reviewRelease.ts` |
| `POST /api/signoff/:topicId/:questionId` | reviewer or admin | `api/content` `decideItemReview` | `saveQuestionSignoff` in `medhora/worker/reviewRelease.ts` |
| `POST /api/signoff-batch/:topicId` | reviewer or admin | `api/content` `signOffPassingItems` | `signOffPassingQuestions` |
| `POST /api/release/:topicId` | admin | `api/content` `releaseObjective` | `releaseSingleTopic` |
| `POST /api/withdraw/:topicId` | admin | `api/content` `withdrawObjective` | `withdrawSingleTopic` |
| `POST /api/release-batch` | admin | `api/content` `releaseObjectives` | `releaseTopics` |
| `POST /api/withdraw-batch` | admin | `api/content` `withdrawObjectives` | `withdrawTopics` |
| `PATCH /api/admin/accounts/:uid`, `PATCH /api/admin/users/:uid` | admin | `api/admin` `setUserRole` and `setUserEnabled` | `updateAccount` in `medhora/worker/accounts.ts` |
| `PATCH /api/admin/students/:uid/profile` | admin | `GuardianStore.putLearnerProfile` | admin profile PATCH in `medhora/worker/index.ts` |

Every route parses a JSON object, gets the learner or actor id from the verified
token, runs the role guard, checks guardian scope through the module, calls the
module and answers no-store JSON. One `api.request` audit line goes through
`api/shared` per request. Module decisions add their own safe audit lines.

The Worker auth now accepts the legacy `reviewer` role in addition to the three
identity roles. The role still comes only from the enabled profile. No browser
code, old Worker code or deploy workflow changed.

### Practice answer note

`POST /api/practice/answer` calls `requirePracticeConsent` before it stores
anything, so a child with no active practice or all consent gets 403, and a
withdrawal blocks the next answer. The unified Worker has no server-side
question table yet, so the route checks the `question` object the browser
already sends and stores the attempt through `api/practice`. It creates or
reuses one session per attempt id. A replay of the same attempt id returns the
stored result with `duplicate: true`. The learner id in the body is ignored.

### Files added and changed

| File | Change | Purpose | Tests covering it |
|---|---|---|---|
| `api/worker/writes/practiceAnswer.ts` | added | Parse and save one practice answer through `api/practice` | `tests/writeRoutes.test.ts` |
| `api/worker/routes/practice.ts` | changed | Adds `POST /api/practice/answer` | `tests/writeRoutes.test.ts` |
| `api/worker/routes/guardian.ts` | changed | Adds link, export and delete | `tests/writeRoutes.test.ts` |
| `api/worker/routes/adminWrites.ts` | added | User role and enabled writes, student level and pathway, legacy review decision | `tests/writeRoutes.test.ts` |
| `api/worker/routes/review.ts` | added | Sign-off, release and withdrawal routes over `api/content` | `tests/writeRoutes.test.ts` |
| `api/worker/routes/index.ts` | changed | Adds review and admin write tables before the 501 wildcard | all route tests |
| `api/worker/auth.ts` | changed | Worker identity type and optional legacy reviewer role | `tests/writeRoutes.test.ts` |
| `api/worker/router.ts`, `app.ts`, `rateLimit.ts` | changed | Use the Worker identity type | all worker tests |
| `api/worker/deps.ts` | changed | Adds `adminStore` and `learnerRecords` | `tests/helpers.ts` |
| `api/guardian/ports.ts`, `memory.ts` | changed | Adds `putLearnerProfile` for the admin profile write | `api/guardian/tests/*` |
| `api/adapters/turso/guardian.ts` | changed | Upsert `guardian_learner_profiles` | `api/adapters/turso/tests/*` |
| `api/worker/tests/helpers.ts` | changed | Seeds admin store, learner records and the reviewer profile | shared by worker tests |
| `api/worker/tests/writeRoutes.test.ts` | added | 13 shape samples plus 401, 403, 429, audit and guardian scope cases | itself |
| `api/worker/tests/samples/*.json` | added | 13 made-up reply samples | `tests/writeRoutes.test.ts` |
| `api/worker/tests/pending.test.ts`, `tests/routeSamples.test.ts` | changed | Move the pending admin PATCH case to the question edit path | themselves |
| `api/worker/README.md`, `docs/RATE_LIMITS_PUBLIC_ROUTES.md` | changed | Route tables and write route notes | documentation review |

### Checks and results

- `npm run test:worker`: 111 tests, 111 pass, 0 fail (was 89).
- `npm run test:guardian`: 58 tests, 58 pass, 0 fail.
- `npm run test:adapters`: 44 tests, 44 pass, 0 fail.
- `npx tsc --noEmit`: only the pre-existing missing `eslint` type for
  `tests/questionBankMigration.test.ts`; no error in a changed file.
- No migration, no live Firestore write, no rules deploy, no hosting deploy,
  no merge.

### Open items

- `PATCH /api/admin/questions/:id` and `POST /api/enrollments/:uid` still answer
  501. `api/content` has no question edit function and `api/admin` has no
  enrollment decision function on main.
- `PUT /api/me/profile` stays out of this task. The learner profile port has no
  `practiseAsStudent` field, so the old profile write shape cannot be stored yet.
- Content sign-off and release routes use `api/content`. The legacy dimensional
  `/api/review` route uses `api/admin` and is kept for old clients; the two
  review systems still have separate release gates until one is retired.
- Production stays fail-closed: `createDepsFromEnv` still returns `null`.

## TASK-040 — Rate limits and abuse controls report

### Outcome and scope

Every route in the new Worker now has a required rate limit bucket, a safe
reply and a monitoring event when a limit is hit. The branch is rebased onto
newest main, so this table covers the TASK-024 read routes as well. Limit per
route:

| Route | Bucket | Limit |
|---|---|---|
| `GET /api/health` | `health` | 300/min per IP |
| `POST /api/auth/login` | `login` | 10/min per IP (tighter) |
| `POST /api/report` | `report` | 5/min per IP (tighter) |
| `GET /api/config` | `read` | 120/min per IP |
| `GET /api/subjects` | `read` | 120/min per IP |
| `GET /api/me` | `read` | 120/min per user |
| `GET /api/me/profile` | `read` | 120/min per user |
| `GET /api/me/summary` | `read` | 120/min per user |
| `POST /api/practice/sessions` | `write` | 30/min per user |
| `POST /api/practice/attempts` | `write` | 30/min per user |
| `GET /api/guardian/children` | `read` | 120/min per user |
| `POST /api/guardian/consent` | `write` | 30/min per user |
| `GET /api/content/*` | `read` | 120/min per IP (pending) |
| `POST /api/content/*` | `write` | 30/min per IP (pending) |
| `GET /api/learning/*` | `read` | 120/min per IP (pending) |
| `POST /api/learning/*` | `write` | 30/min per IP (pending) |
| `GET /api/admin/summary` | `read` | 120/min per user (admin) |
| `GET /api/admin/students` | `read` | 120/min per user (admin) |
| `GET /api/admin/students/:uid` | `read` | 120/min per user (admin) |
| `POST /api/admin/*` | `write` | 30/min per IP (pending) |
| `PUT /api/admin/*` | `write` | 30/min per IP (pending) |
| `PATCH /api/admin/*` | `write` | 30/min per IP (pending) |
| `DELETE /api/admin/*` | `write` | 30/min per IP (pending) |

`api/worker/rateLimit.ts` keys signed-in callers by verified user id and public
callers by the `CF-Connecting-IP` header. A missing or oversized IP header
falls into one `unknown` bucket. A limit hit gives a 429 reply with only
`error` and `message`, `Cache-Control: no-store` and `Retry-After`, and logs one
`rate_limit.blocked` event through `api/shared/monitoring.ts`.

`POST /api/auth/login` and `POST /api/report` are added as pending 501 routes
with their own tighter buckets. Their real handlers arrive with later tasks.
`api/shared/monitoring.ts` adds `recordRateLimitBlocked`; a broken monitor never
changes the reply.

Scope kept to `api/worker/`, `api/shared/`, docs and tests. `medhora/`,
`cloudflare/`, `src/`, `server/` and deploy workflows are untouched. No limit
in the old Worker changed. No new package. No migration. No merge or deploy.

### Files added and changed

| File | Change | Purpose | Lines now | Tests covering it |
|---|---|---|---:|---|
| `api/worker/rateLimit.ts` | changed | User/IP key helper, limit check, blocked event | 48 | `tests/rateLimit*.test.ts` |
| `api/worker/router.ts` | changed | `rateLimit` is now required on every route | 98 | `tests/rateLimit.test.ts` |
| `api/worker/app.ts` | changed | Passes request, monitor and route id to the limit check | 102 | `tests/rateLimit*.test.ts` |
| `api/worker/deps.ts` | changed | Adds `monitor` dep and health, login, report rules | 42 | `tests/helpers.ts`, `tests/rateLimit*.test.ts` |
| `api/worker/routes/health.ts` | changed | Health route uses its own bucket | 11 | `tests/rateLimit.test.ts`, `tests/health.test.ts` |
| `api/worker/routes/pending.ts` | changed | Pending routes get a default bucket or their own | 25 | `tests/pending.test.ts`, `tests/routeSamples.test.ts` |
| `api/worker/routes/auth.ts` | added | Pending `POST /api/auth/login` with login bucket | 7 | `tests/rateLimitRoutes.test.ts`, `tests/routeSamples.test.ts` |
| `api/worker/routes/report.ts` | added | Pending `POST /api/report` with report bucket | 7 | `tests/rateLimitRoutes.test.ts`, `tests/routeSamples.test.ts` |
| `api/worker/routes/index.ts` | changed | Adds the auth and report route tables | 24 | all route tests |
| `api/shared/monitoring.ts` | changed | Adds `recordRateLimitBlocked` event writer | 76 | `tests/rateLimitMonitor.test.ts`, `tests/monitoring.test.ts` |
| `api/shared/tests/monitoring.test.ts` | changed | Covers the blocked event and its safe fields | 55 | itself |
| `api/worker/tests/helpers.ts` | changed | Memory monitor, default rules, IP headers | 126 | shared by all worker tests |
| `api/worker/tests/rateLimit.test.ts` | changed | 429 with no details, unknown bucket, every route has a rule | 57 | itself |
| `api/worker/tests/rateLimitKeys.test.ts` | added | Per-user key, per-IP key, unknown IP, key separation | 72 | itself |
| `api/worker/tests/rateLimitRoutes.test.ts` | added | Login 10/min, report 5/min, tighter than write | 66 | itself |
| `api/worker/tests/rateLimitMonitor.test.ts` | added | Event logged, no IP or user id, broken monitor safe | 70 | itself |
| `api/worker/tests/replyShape.ts` | added | Loads a sample file and checks reply shape | 42 | `tests/routeSamples.test.ts` |
| `api/worker/tests/routeSamples.test.ts` | added | Checks every route reply against its sample file | 214 | itself |
| `api/worker/tests/samples/*.json` | added | 23 sample replies (one per route), made-up data only | — | `tests/routeSamples.test.ts` |
| `api/worker/README.md` | changed | Route limits, keys, monitor event, sample folder | 105 | Docs review |
| `api/worker/REPORT.md` | changed | This report | — | Docs review |
| `docs/RATE_LIMITS_PUBLIC_ROUTES.md` | added | One-page route, limit and reply field contract (23 routes) | 48 | Docs review |
| `api/shared/README.md` | changed | Notes the blocked event helper | 22 | Docs review |
| `docs/AGENT_TASKS.md` | changed | TASK-040 block at top of Active tasks with report | — | Docs review |
| `docs/tasks/TASK-036-050.md` | changed | TASK-040 block removed | — | Docs review |

### Checks and results

- `npm run test:shared`: 33 pass, 0 fail.
- `npm run test:worker`: 80 pass, 0 fail (on newest main; includes 23 route sample checks and all rate limit tests).
- `npx tsc --noEmit`: exit 0 (after the eslint no-save install noted in docs/AGENT_CONTEXT.md).
- `npm run build:worker` (wrangler dry run): exit 0, no deploy.
- `npm run test:unit`: exit 0, all module suites pass (28 and 14 tests in the output shown).
- `node scripts/checkRepoSafety.mjs origin/main HEAD`: passed (47 changed files scanned).

### Open items and exceptions

- Login and report handlers are not on main yet. The routes are pending 501
  placeholders that carry the tighter buckets, so the future handlers inherit
  the limits. Their keys currently fall back to IP because those routes are
  public until wired.
- Production `createDepsFromEnv` still returns `null`; the monitor is wired
  when stores are wired. `noopMonitor` is the safe default choice for that
  wiring.
- No coding-rule exceptions. No new package. Sample data uses made-up ids
  (`student-a`, `guardian-a`, `admin-a`, `obj-1`) only.

## TASK-023 — API Worker skeleton report

### Outcome and scope

Created `api/worker/`: one Worker entry, a router, one route table per module,
one Wrangler config, and route tests with in-memory stores. The pipeline runs
auth through `api/identity`, rate limit and audit through `api/shared`, maps
errors to safe replies, and returns JSON with `no-store`. Content, learning and
admin tables returned 501 and are easy to replace with real thin routes later.

Only `api/worker/`, root `package.json`, `.github/workflows/cloud-ci.yml`,
`scripts/classifyCiChange.mjs`, `tests/ciChangeTiers.test.ts`, `.gitignore`
and the task board docs were changed. `medhora/`, `cloudflare/` and deploy
workflows were untouched. No merge, no deployment, no migration.

### Source files read

- `docs/tasks/TASK-021-035.md` TASK-023 block, `docs/AGENT_TASKS.md`,
  `docs/CODING_RULES.md`, `docs/ARCHITECTURE.md` (sections 4, 4.1, 5, Phase 2).
- `scripts/classifyCiChange.mjs`, `tests/ciChangeTiers.test.ts`.
- `medhora/worker/index.ts` for route shapes, health, auth and reply headers.
- `api/shared/`, `api/identity/`, `api/practice/`, `api/guardian/` public
  modules, ports, memory stores and tests.
- `.github/workflows/cloud-ci.yml`, `package.json`, `tsconfig.json`,
  `medhora/wrangler.toml`.

### Checks and results

- `npm run test:worker`: 37 pass, 0 fail.
- `bun run lint` (`tsc --noEmit`): exit 0.
- Strict typecheck of `api/worker/index.ts` and tests: exit 0.
- `bun run build:worker` (wrangler dry run): pass, no deploy.
- `npm run test:unit`: exit 0, all module suites pass (28 and 14 tests in the output shown).
- Cloud CI on PR #246: `CI gate` green. Merged as f0769a0.

## TASK-024 — MEDHORA read routes report

### Outcome and scope

Moved the MEDHORA Worker read handlers onto the new Worker with the same
paths, status codes, JSON keys and `no-store` cache header:

| Endpoint | Auth | Shape source |
|---|---|---|
| `GET /api/config` | public | `firebaseWebConfig` in `medhora/worker/index.ts` |
| `GET /api/subjects` | public | `/api/subjects` in `medhora/worker/index.ts` (`{ subjects: [] }`) |
| `GET /api/me/profile` | any signed-in role | `handleProfile` GET in `medhora/worker/index.ts` |
| `GET /api/me/summary` | student practice profile | `getStudentSummary` in `medhora/worker/index.ts` |
| `GET /api/admin/summary` | admin | `getAdminSummary` in `medhora/worker/index.ts` |
| `GET /api/admin/students` | admin | `listStudents` in `medhora/worker/index.ts` |
| `GET /api/admin/students/:uid` | admin | `studentDetail` in `medhora/worker/index.ts` |

The MEDHORA Worker has no separate curriculum, topics or questions endpoint
today: curriculum and topic data load from bundled JSON in the browser, and a
question comes from `GET /api/practice/next`, a practice route that stays with
the practice work. This task moved every read handler the MEDHORA Worker
actually serves. No write route moved: the existing practice and guardian
writes stay as they were, and admin write methods under `/api/admin/*` stay 501
until TASK-031.

Only `api/worker/` and the two board docs changed. `medhora/`, `cloudflare/`,
browser code and deploy workflows are untouched. No merge, no deploy, no
migration, no new package.

### Source files read

- `docs/AGENT_CONTEXT.md` (One Room method and scope/speed rules).
- `docs/tasks/TASK-021-035.md` TASK-024 block and `docs/AGENT_TASKS.md`.
- `medhora/worker/index.ts` (all read handlers and reply headers).
- `medhora/src/lib/api.ts` (browser reply types) and `medhora/src/pages/`
  calls, only to confirm which endpoints the browser uses today.
- `api/worker/` on main (routes, deps, helpers, tests).
- `api/practice/summary.ts`, `api/practice/ports.ts`, `api/practice/memory.ts`.
- `api/guardian/ports.ts`, `api/guardian/memory.ts`.
- `api/content/repository.ts`, `api/content/data/curriculum.ts`,
  `api/content/memory.ts`.
- `api/shared/errors.ts`.

### Files added and changed

| File | Change | Purpose | Lines now | Tests covering it |
|---|---|---|---:|---|
| `api/worker/reads/webConfig.ts` | added | Parse the public Firebase web config from env | 35 | `tests/medhoraReads.test.ts` |
| `api/worker/reads/profile.ts` | added | Map guardian learner profile to MEDHORA profile shape | 40 | `tests/medhoraReads.test.ts` |
| `api/worker/reads/summary.ts` | added | Build MEDHORA summary from practice summary and content titles | 76 | `tests/medhoraReads.test.ts` |
| `api/worker/reads/adminReads.ts` | added | Admin read port and student detail reply | 64 | `tests/medhoraReads.test.ts` |
| `api/worker/routes/public.ts` | added | `GET /api/config`, `GET /api/subjects` | 24 | `tests/medhoraReads.test.ts` |
| `api/worker/routes/identity.ts` | changed | Adds `GET /api/me/profile` | 29 | `tests/medhoraReads.test.ts` |
| `api/worker/routes/practice.ts` | changed | Adds `GET /api/me/summary` | 60 | `tests/medhoraReads.test.ts` |
| `api/worker/routes/admin.ts` | changed | Admin read routes; write methods stay 501 | 54 | `tests/medhoraReads.test.ts`, `tests/pending.test.ts` |
| `api/worker/routes/index.ts` | changed | Adds the public route table | 22 | all route tests |
| `api/worker/deps.ts` | changed | Adds `contentStore`, `adminReads`, `publicConfig`, read clock | 46 | `tests/helpers.ts` and all route tests |
| `api/worker/env.ts` | changed | Adds `FIREBASE_WEB_CONFIG` binding name | 7 | typecheck |
| `api/worker/tests/helpers.ts` | changed | Seeds content store, admin reads, learner practice and fixed clock | 175 | shared by all worker tests |
| `api/worker/tests/memoryAdminReads.ts` | added | In-memory admin read port for tests | 46 | `tests/medhoraReads.test.ts` |
| `api/worker/tests/readSamples.ts` | added | Recorded reply samples (made-up data) and shape check | 126 | `tests/medhoraReads.test.ts` |
| `api/worker/tests/medhoraReads.test.ts` | added | One shape test per read endpoint plus 401/403/404 cases | 150 | itself |
| `api/worker/tests/pending.test.ts` | changed | Drops the moved admin summary 501 case | 28 | itself |
| `api/worker/README.md` | changed | Route table, read adapter notes and wiring | 100 | documentation review |
| `api/worker/REPORT.md` | changed | This report | — | documentation review |
| `docs/AGENT_TASKS.md` | changed | TASK-024 block at top of Active tasks with report | — | documentation review |
| `docs/tasks/TASK-021-035.md` | changed | TASK-024 block removed | — | documentation review |

### Checks and results

- `npm run test:worker`: 45 tests, 45 pass, 0 fail (was 37; 9 new read tests,
  1 pending case moved).
- `npx tsc --noEmit` (`npm run lint`): exit 0.
- `bun run build:worker` (wrangler dry run on `api/worker/wrangler.jsonc`):
  pass, bundle built, no deploy.
- `npm run test:unit`: exit 0, all module suites pass (28 and 14 tests in the output shown).
- Cloud CI: not yet run at report time; the `CI gate` on the pull request is
  the check of record.
- Migration: none. Deployment: none. Merge: none.

### Open items and exceptions

- Admin aggregates: no `api/admin` module (TASK-019) or Turso adapter for it
  (TASK-022) is on main, so `adminReads` is a read-only port in `api/worker`
  (`reads/adminReads.ts`). Tests use an in-memory port. It has no write method.
- Profile opt-in: the guardian learner profile has no `practise_as_student`
  column, so `practiseAsStudent` is true for the `student` persona and false
  for `parent` and `teacher`. Today's MEDHORA Worker also lets a parent or
  teacher who opted in view the summary and practise. Closing that gap needs a
  field on the learner profile port, outside this task's scope.
- Production stays fail-closed: `createDepsFromEnv` still returns `null`, so
  `GET /api/health` answers 200 and other routes get a safe 503 until the
  content and guardian adapters (TASK-022) and the admin module (TASK-019)
  land. `readPublicWebConfig` is ready for that wiring.
- Invalid percent escapes in a student uid give 404 from the router, where the
  MEDHORA Worker gave 400. The router reply is still safe.
- No coding-rule exceptions. All new files are well under 500 lines. Test data
  uses made-up ids and sample names only. No keys in any file.

## TASK-036 — report this question

**Status:** Implemented on the task branch. CI gate pending for the resulting head.

- `routes/report.ts` replaces the `report.create` placeholder. `POST /api/report` is student only, uses the 5/min `report` bucket, reads only `itemId`, `reason` and `objectiveId`, and rejects any other field so a child cannot send free text. A first report answers 201; a repeat for the same child, item and UTC day answers 200 with `duplicate: true`.
- `GET /api/report` is the reviewer queue view for an administrator. It returns the newest reports first and never returns a learner id, name, email, age, answer or free text.
- The handler is thin: it calls `submitQuestionReport` or `listQuestionReportsForReview` in `api/content` and maps `QuestionReportInputError` to a safe 400. No review rule changed.
- `report.create` and `report.list` reply samples were added or updated. The rate-limit tests now sign in for the report route and use the login route for the public IP-limit case.

| File | Change | Purpose | Lines now | Tests covering it |
|---|---|---|---:|---|
| `api/worker/routes/report.ts` | changed | Real create and queue routes | 65 | `api/worker/tests/questionReportRoutes.test.ts` |
| `api/worker/tests/questionReportRoutes.test.ts` | new | Auth, once-only, duplicate, rate limit, no child data | 126 | Self |
| `api/worker/tests/routeSamples.test.ts` | changed | Live report create/list samples | 215 | Self |
| `api/worker/tests/samples/report.create.json` | changed | Success reply shape | 11 | Route sample test |
| `api/worker/tests/samples/report.list.json` | new | Queue reply shape | 12 | Route sample test |
| `api/worker/tests/rateLimitRoutes.test.ts` | changed | Signed-in report limit | 76 | Self |
| `api/worker/tests/rateLimitMonitor.test.ts` | changed | Public IP case uses login | 68 | Self |
| `api/worker/README.md`, `docs/RATE_LIMITS_PUBLIC_ROUTES.md` | changed | Route table and limits | — | Documentation review |

**Checks:** `npm run test:worker` (98 pass), `npm run test:content` (106 pass), `npm run test:adapters` (45 pass), `npm run lint` and `npm run build:worker` on the task branch. No new dependency. No deployment or merge.

## TASK-069 — alert thresholds and daily health email

**Status:** Implemented on the task branch. CI gate pending for the resulting head.

- Added a pure 24-hour health rule in `api/shared/health.ts`: alert at 5% or more 5xx errors, or when no correct practice attempt exists in the window.
- Added the `EmailSender` port and a plain-text daily email builder in `api/shared/`. The body carries aggregate counts and fixed reasons only.
- Added the worker transport and readers: `email.ts` posts a Resend-compatible JSON message with a bearer secret; `cloudflareMetrics.ts` reads Workers Analytics request/error totals; `answerMetrics.ts` counts correct live `practice_attempts` rows.
- The existing daily cron now runs retention and the health email independently. Missing health secrets record `health_email.skipped`; a failed send records `health_email.failed` and rethrows. No email address enters a monitor event.
- Added `npm run health:test-email`, which sends a synthetic alert through the same sender after the four email secrets are set.

| File | Change | Purpose | Lines now | Tests covering it |
|---|---|---|---:|---|
| `api/shared/health.ts` | added | 24-hour health rule | 68 | `api/shared/tests/health.test.ts` |
| `api/shared/email.ts` | added | Email port | 18 | typecheck |
| `api/shared/healthEmail.ts` | added | Plain-text email builder | 55 | `api/shared/tests/healthEmail.test.ts` |
| `api/shared/index.ts` | changed | Export health and email helpers | 13 | typecheck |
| `api/worker/healthEmail.ts` | added | Daily job over metrics and sender | 34 | `api/worker/tests/healthEmail.test.ts` |
| `api/worker/scheduledHealth.ts` | added | Scheduled skip/send/fail runner | 46 | `api/worker/tests/scheduledHealth.test.ts` |
| `api/worker/healthEmailJob.ts` | added | Production job from secrets | 51 | `api/worker/tests/healthEmailJob.test.ts` |
| `api/worker/cloudflareMetrics.ts` | added | Workers Analytics request/error reader | 92 | `api/worker/tests/cloudflareMetrics.test.ts` |
| `api/worker/answerMetrics.ts` | added | Correct answer counter | 22 | `api/worker/tests/answerMetrics.test.ts` |
| `api/worker/email.ts` | added | HTTP email transport | 50 | `api/worker/tests/email.test.ts` |
| `api/worker/env.ts` | changed | Health and analytics secrets | 24 | typecheck |
| `api/worker/index.ts` | changed | Run health email on the daily cron | 49 | worker tests |
| `api/worker/wrangler.jsonc` | changed | Cron and secret notes | — | `npm run build:worker` |
| `scripts/sendHealthTestEmail.ts` | added | Synthetic alert sender | 30 | `npm run health:test-email` (owner, with secrets) |
| `package.json` | changed | Add the test-email script | — | script run |
| `api/worker/tests/healthEmail.test.ts` | added | Job reads, evaluates and sends | 66 | this file |
| `api/worker/tests/scheduledHealth.test.ts` | added | Skip, sent and failed ticks | 61 | this file |
| `api/worker/tests/healthEmailJob.test.ts` | added | Factory fails closed on missing secrets | 26 | this file |
| `api/worker/tests/cloudflareMetrics.test.ts` | added | Parse, window, provider errors | 82 | this file |
| `api/worker/tests/answerMetrics.test.ts` | added | Live table query, datetime window and invalid counts | 81 | this file |
| `api/worker/tests/email.test.ts` | added | Message shape, HTTPS guard and provider failure | 55 | this file |
| `api/shared/tests/health.test.ts` | added | Thresholds and invalid counts | 47 | this file |
| `api/shared/tests/healthEmail.test.ts` | added | Subject, body and address guards | 35 | this file |
| `docs/MONITORING.md`, `api/shared/README.md`, `api/worker/README.md` | changed | Conditions, secrets and job notes | — | documentation review |

**Checks:** `npm run test:shared` (57 pass), `npm run test:worker` (159 pass), `npx tsc --noEmit` (exit 0). No new package, migration, live send, deployment or merge.
