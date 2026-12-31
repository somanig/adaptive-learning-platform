# API Worker reports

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
- `npm run test:unit`: exit 0, all module suites pass.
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
| `api/worker/reads/summary.ts` | added | Build MEDHORA summary from practice summary and content titles | 71 | `tests/medhoraReads.test.ts` |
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
- `npm run test:unit`: exit 0, all module suites pass.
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
