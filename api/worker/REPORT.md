# TASK-023 — API Worker skeleton report

## Outcome and scope

Created `api/worker/`: one Worker entry, a router, one route table per module,
one Wrangler config, and route tests with in-memory stores. The pipeline runs
auth through `api/identity`, rate limit and audit through `api/shared`, maps
errors to safe replies, and returns JSON with `no-store`. Content, learning and
admin tables return 501 and are easy to replace with real thin routes later.

Only `api/worker/`, root `package.json`, `.github/workflows/cloud-ci.yml`,
`scripts/classifyCiChange.mjs`, `tests/ciChangeTiers.test.ts`, `.gitignore`
and the task board docs are changed. `medhora/`, `cloudflare/` and deploy
workflows are untouched. No merge, no deployment, no migration.

## Source files read

- `docs/tasks/TASK-021-035.md` — TASK-023 block and done conditions.
- `docs/AGENT_TASKS.md` — task board format, active tasks and safety rules.
- `docs/CODING_RULES.md` — F1–F7, M1–M4, T1–T4, S1–S4, Q1–Q4, D1–D3.
- `docs/ARCHITECTURE.md` — sections 4, 4.1, 5 and Phase 2.
- `scripts/classifyCiChange.mjs` and `tests/ciChangeTiers.test.ts` — CI tiers.
- `medhora/worker/index.ts` — existing route shapes, health, auth and JSON
  reply headers.
- `api/shared/` — `errors.ts`, `audit.ts`, `rateLimiter.ts`, `ports.ts`,
  `memory.ts`, `flags.ts`, `validation.ts`, `monitoring.ts`, `index.ts`.
- `api/identity/` — `requestGuard.ts`, `roleGuard.ts`, `sessionRead.ts`,
  `guardianAccess.ts`, `profileLookup.ts`, `firebaseTokenVerifier.ts`,
  `ports.ts`, `memory.ts`, `index.ts` and tests.
- `api/practice/` — `sessions.ts`, `attempts.ts`, `answerChecker.ts`,
  `ports.ts`, `memory.ts`, `index.ts`.
- `api/guardian/` — `consent.ts`, `linking.ts`, `export.ts`, `deletion.ts`,
  `roles.ts`, `errors.ts`, `ports.ts`, `memory.ts`, `index.ts`.
- `api/identity/REPORT.md` and `api/identity/README.md` for report format.
- `.github/workflows/cloud-ci.yml`, `package.json`, `tsconfig.json`,
  `medhora/wrangler.toml`.

## Files added and changed

| File | Change | Purpose | Lines now | Tests covering it |
|---|---|---|---:|---|
| `api/worker/index.ts` | added | Worker entry; health and fail-closed 503 until stores are wired | 32 | build check; route tests use `app.ts` |
| `api/worker/app.ts` | added | Request pipeline: match, auth, limit, route, audit, errors | 93 | `tests/audit.test.ts`, `tests/auth.test.ts`, `tests/errors.test.ts` |
| `api/worker/router.ts` | added | Route types and path/method matching with params and wildcard | 97 | `tests/routing.test.ts`, `tests/pending.test.ts` |
| `api/worker/errors.ts` | added | Safe error replies; rate limit, 404 and 405 replies | 43 | `tests/errors.test.ts`, `tests/rateLimit.test.ts`, `tests/routing.test.ts` |
| `api/worker/http.ts` | added | JSON reply with `no-store` and `nosniff` | 17 | `tests/health.test.ts`, all route tests |
| `api/worker/auth.ts` | added | Auth middleware over `api/identity` `guardRequest` | 12 | `tests/auth.test.ts` |
| `api/worker/rateLimit.ts` | added | Rate limit check over `api/shared` `RateLimiter` | 13 | `tests/rateLimit.test.ts` |
| `api/worker/audit.ts` | added | One `api.request` audit line per request; guardian audit sink adapter | 37 | `tests/audit.test.ts` |
| `api/worker/requestBody.ts` | added | JSON object body parser | 12 | `tests/errors.test.ts` |
| `api/worker/deps.ts` | added | `WorkerDeps`, rate limit rules, production store wiring | 34 | `tests/helpers.ts` and all route tests |
| `api/worker/env.ts` | added | Worker env binding names | 6 | Typecheck only |
| `api/worker/wrangler.jsonc` | added | One Wrangler config for the Worker; no secrets | 15 | `build:worker` dry run |
| `api/worker/routes/index.ts` | added | Combines the module route tables | 20 | all route tests |
| `api/worker/routes/health.ts` | added | `GET /api/health` | 10 | `tests/health.test.ts` |
| `api/worker/routes/identity.ts` | added | `GET /api/me` | 16 | `tests/auth.test.ts` |
| `api/worker/routes/practice.ts` | added | Practice session and attempt routes | 36 | `tests/practiceRoutes.test.ts` |
| `api/worker/routes/practiceInput.ts` | added | Input parsing for practice routes; learner id from token | 109 | `tests/practiceRoutes.test.ts`, `tests/errors.test.ts` |
| `api/worker/routes/guardian.ts` | added | Guardian children and consent routes | 53 | `tests/guardianRoutes.test.ts`, `tests/audit.test.ts` |
| `api/worker/routes/pending.ts` | added | 501 route factory for unwired modules | 14 | `tests/pending.test.ts` |
| `api/worker/routes/content.ts` | added | Content table, 501 | 7 | `tests/pending.test.ts` |
| `api/worker/routes/learning.ts` | added | Learning table, 501 | 7 | `tests/pending.test.ts` |
| `api/worker/routes/admin.ts` | added | Admin table, 501 | 8 | `tests/pending.test.ts` |
| `api/worker/tests/helpers.ts` | added | In-memory deps, fake verifier, request and seed helpers | 111 | shared by all worker tests |
| `api/worker/tests/health.test.ts` | added | Health 200, no-store, 405 | 23 | itself |
| `api/worker/tests/routing.test.ts` | added | Unknown route 404, method 405, trailing slash | 32 | itself |
| `api/worker/tests/auth.test.ts` | added | Missing token 401, wrong role 403, disabled 403, allowed identity | 51 | itself |
| `api/worker/tests/errors.test.ts` | added | Module error safe reply, guardian error, bad JSON, bad input | 88 | itself |
| `api/worker/tests/rateLimit.test.ts` | added | 429, `Retry-After`, unknown bucket, per-user limit | 55 | itself |
| `api/worker/tests/audit.test.ts` | added | One audit line per request, no details, fail closed, guardian audit | 83 | itself |
| `api/worker/tests/pending.test.ts` | added | 501 for content, learning and admin | 29 | itself |
| `api/worker/tests/practiceRoutes.test.ts` | added | Session start, attempt once, duplicate, bad input | 101 | itself |
| `api/worker/tests/guardianRoutes.test.ts` | added | Linked children list, consent grant and withdraw, bad scope | 62 | itself |
| `api/worker/README.md` | added | Worker ownership, pipeline, routes, wiring, test and build commands | 88 | Documentation review |
| `api/worker/REPORT.md` | added | This report | 110 | Report review |
| `package.json` | changed | Adds `test:worker`, chains it into `test:unit`; adds `build:worker` | 74 | CI runs `bun run test:worker` and `bun run build:worker` |
| `.github/workflows/cloud-ci.yml` | changed | Risky tier runs `test:worker` and `build:worker` | 352 | Cloud CI |
| `scripts/classifyCiChange.mjs` | changed | `api/worker/` changes use the worker API risk filter (risky tier) | 197 | `tests/ciChangeTiers.test.ts` |
| `tests/ciChangeTiers.test.ts` | changed | Adds `api/worker/` risky tier cases | 75 | itself |
| `.gitignore` | changed | Ignores `.worker-build/` dry-run output | 26 | Build check |
| `docs/AGENT_TASKS.md` | changed | TASK-023 block moved to the top of Active tasks with report | — | Documentation review |
| `docs/tasks/TASK-021-035.md` | changed | TASK-023 block removed | — | Documentation review |

## Checks and results

- `npm run test:worker` (tsx node:test, 37 tests, 9 suites): pass, 0 fail.
- `bun run lint` (`tsc --noEmit`): exit 0.
- Strict typecheck of `api/worker/index.ts` and `api/worker/tests/*.test.ts`
  with `tsc --strict`: exit 0.
- `bun run build:worker` (wrangler `deploy --dry-run` on
  `api/worker/wrangler.jsonc`): pass, bundle built, no deploy.
- `bunx tsx --test tests/ciChangeTiers.test.ts`: 8 pass, 0 fail.
- `npm run test:identity`, `npm run test:guardian`, `npm run test:content`:
  all pass, 0 fail.
- `npm run test:unit` (full unit chain: verification, shared, practice,
  identity, guardian, content and worker): exit 0; identity 82 pass, guardian
  26 pass, content 36 pass, worker 37 pass, 0 fail.
- Cloud CI: not yet run at report time; the `CI gate` on the pull request is
  the check of record.
- Migration: none. Deployment: none. Merge: none.

## Open items and exceptions

- Production store wiring is deliberately fail-closed: `createDepsFromEnv`
  returns `null` because the Turso adapters (TASK-021, TASK-022) are not on main
  yet. `GET /api/health` answers 200 and other routes get a safe 503 until then.
- No coding-rule exceptions. All new files are well under 500 lines.
- No new package was added. `wrangler`, `tsx` and `typescript` were already
  root dev dependencies.
- Test data uses made-up ids (`student-a`, `guardian-a`, `admin-a`, `obj-1`)
  only. No real names, emails, ages or learner data. No keys in any file.
