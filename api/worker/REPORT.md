# API Worker reports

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
