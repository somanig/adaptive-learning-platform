# Adaptive Learning Platform (MEDHORA)

MEDHORA is an adaptive learning platform for Singapore Primary Mathematics, Primary 1 to Primary 6 (P1 to P6). Students practise maths questions at their own level. The system checks answers and gives feedback. A topic is visible to students only after content review and release.

- **Live app today:** MEDHORA in `medhora/` at `https://medhora.gksomani.workers.dev` (Worker `medhora`).
- **Legacy live Worker:** the old P6 pilot in `cloudflare/` at `https://adaptive-p6-pilot.gksomani.workers.dev`. It is being retired.
- **Partial, not live:** one unified API Worker in `api/worker/`. The modules and the Worker skeleton exist on `main` as plain TypeScript with in-memory tests. Production wiring is fail-closed and the Worker is not deployed, so it serves no live route today. Moving the MEDHORA read and write routes is still open.
- **Database:** Turso (libSQL), one shared database. Firebase Authentication is for sign-in only.

Architecture: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md). Handover guide for a new coder: [`docs/HANDOVER.md`](docs/HANDOVER.md). One-page agent brief: [`docs/AGENT_CONTEXT.md`](docs/AGENT_CONTEXT.md).

The repository is public. Use synthetic data only. Real names, emails, ages, answers and learner progress stay in Turso only and never go into git, docs, tests, logs or chat. Do not onboard real children until the open items in `docs/HANDOVER.md` section 11 are closed.

## Stack

- TypeScript for Workers, modules, scripts and tests.
- React and Vite for the browser app.
- Cloudflare Workers for the live backend.
- Turso (libSQL) for the database.
- Firebase Authentication for sign-in only.
- Bun 1.5.0 and Node.js 24 for local tools and CI.

## Folders

- `medhora/` — the live MEDHORA app: React UI, Worker, curriculum data, migrations, scripts and tests.
- `api/` — finished plain TypeScript modules on `main`: `shared`, `practice`, `identity`, `guardian`, `content`, `generator`, `curriculum`, `learning`, `admin`, `backup`, the partial API Worker skeleton (`api/worker/`), the Turso adapters for `shared`, `identity` and `practice` (`api/adapters/turso/`), and the add-only data merge (`api/migrations/merge/`). Modules have a store interface, in-memory test store, add-only SQL migration (unrun) and tests. Built for the single API Worker.
- `cloudflare/` — legacy P6 pilot Worker, release logic, web UI and migrations.
- `src/` and `server/` — prototype front end and local Node server. Not live. The learning engine was ported in TASK-013; the tutor port is in open PR #234 and these folders retire in TASK-043.
- `content/` — draft question batches and reports.
- `scripts/` — build, validation, repository safety, docs link check, inspection, migration and deploy helpers.
- `tests/` — automated tests with synthetic data.
- `docs/` — runbooks, decisions, task board and handover guide.
- `.github/workflows/` — Cloud CI, read-only inspection, controlled maintenance and manual deploy workflows.

Not on `main` yet: `api/tutor` (TASK-020, open PR #234), the Turso adapters for content, guardian, admin and learning (TASK-022, open PR #267), the MEDHORA read routes on the API Worker (TASK-024, open PR #264), the learning-engine wiring (TASK-030, open PR #268) and the rollback runbook plus argument test (TASK-049, open PR #269). `api/worker`, `api/learning`, `api/admin` and `api/backup` are on `main`.

## Checks and results

These commands were run in a clone of `main` at `abd63f7` and re-checked on `a64410e` on 31 December 2026 (Node.js v24.22.1, Bun 1.3.14). The reconciliation on `e353d7c` ran only the docs link and repository safety checks, and both passed:

| Command | Purpose | Result |
|---|---|---|
| `npx tsc --noEmit` | TypeScript check for the root and `api/` | Passed |
| `bun run verify:fast` | Lint, typecheck and unit tests (CI small and normal tiers) | Passed |
| `npm run test:shared` | Shared module tests | 24 passed |
| `npm run test:practice` | Practice module tests | 73 passed |
| `npm run test:identity` | Identity module tests | 82 passed |
| `npm run test:guardian` | Guardian module tests | 26 passed |
| `npm run test:content` | Content module tests | 98 passed |
| `npm run test:generator` | Generator module tests | 36 passed |
| `npm run test:adapters` | Turso adapter tests for shared, identity and practice | 15 passed |
| `npm run test:curriculum` | Curriculum loader and mapper tests | 18 passed |
| `npm run test:merge` | Add-only data merge tests | 20 passed |
| `npm run test:worker` | API Worker route tests (not re-run in the docs refresh) | CI runs this suite |
| `npm run test:learning`, `test:admin`, `test:backup` | Learning, admin and backup module tests (not re-run in the docs refresh) | CI runs these suites |
| `npm run test:unit` | Application verification and all root and module tests | Passed |
| `node scripts/checkRepoSafety.mjs` | Repository safety check on changed files | Passed |
| `node scripts/verifyDocsLinks.mjs --all-docs` | Relative Markdown link check | Passed: 93 files |
| `cd medhora && npm install --no-audit --no-fund` | Install MEDHORA dependencies | Passed |
| `cd medhora && npm run verify` | MEDHORA lint, typecheck, tests and build | Passed: 11 test files, 66 tests |

CI installs root dependencies with `bun install --frozen-lockfile` (Bun 1.5.0). The frozen install was not run during this docs refresh because the local Bun was 1.3.14; CI checks the lockfile on every code change. If a plain root install hits peer conflicts, use `npm install --legacy-peer-deps`.

Cloud CI uses risk-based tiers (docs, small, normal, risky) picked from changed paths. The required check on `main` is **`CI gate`**. See [`docs/DEVELOPMENT_PROCESS.md`](docs/DEVELOPMENT_PROCESS.md).

## Sign-in and roles

The Worker verifies the Firebase ID token on every protected request, then reads the `users` row from Turso and checks that the account is enabled and has the right role. Roles are `student`, `guardian`, `reviewer` and `admin`. The older `parent` role name is renamed to `guardian` by the add-only merge in `api/migrations/merge/` (TASK-026, merged as `a64410e`); the backfill was not run. The MEDHORA onboarding profile in `medhora_profiles` has a separate persona field: `student`, `parent` or `teacher`. Roles come from the server-side row only; an unknown role is refused, never treated as admin.

## Database and migrations

- One shared Turso database holds MEDHORA and pilot tables. Turso is the database today. Cloudflare D1 is history only.
- Migrations are **add-only**: add tables and columns, never drop or rename an old table or column in the same release (rule D1 in [`docs/CODING_RULES.md`](docs/CODING_RULES.md)).
- **Coding tasks never run migrations or scripts against live Turso.** Module migrations under `api/*/migrations/` and the MEDHORA migrations in `medhora/migrations/` are applied only through the approved deploy path, after a backup.
- The MEDHORA deploy workflow runs the backup guard (`scripts/backupGuard.ts`, TASK-041) before it applies `medhora/migrations/` and imports curriculum data on `main`. The legacy pilot deploy workflow has the same guard. The rollback runbook and restore argument test are in open PR #269 (TASK-049). See [`docs/BACKUP_AND_RESTORE.md`](docs/BACKUP_AND_RESTORE.md) and [`docs/DATABASE.md`](docs/DATABASE.md).

## Deploy and rollback

Production deploy is manual only. There is no push trigger. Do not run `wrangler deploy` from a workspace or laptop.

1. Merge a pull request to `main` only after `CI gate` is green on the exact head commit.
2. The repository owner dispatches `.github/workflows/medhora-deploy.yml` on `main` with an `approval_reference`.
3. The GitHub Environment `production` holds the run for **owner approval**. Only the repository owner approves production. Agents never dispatch, approve or deploy.
4. The workflow checks that Cloud CI passed on the exact commit, runs migrations and curriculum import, builds, sets Worker secrets, deploys Worker `medhora`, and smoke tests the live site.

Rollback: Worker code rollback uses earlier Cloudflare Worker versions with owner approval (dry run first; see [`docs/OPERATIONS_RUNBOOK.md`](docs/OPERATIONS_RUNBOOK.md)), or redeploy an earlier reviewed `main` commit. A Worker rollback changes code only. A database restore needs a verified backup and owner approval (see [`docs/BACKUP_AND_RESTORE.md`](docs/BACKUP_AND_RESTORE.md)). Never restore over live Turso without both.

## Task board and agent flow

- Task instructions live in [`docs/AGENT_TASKS.md`](docs/AGENT_TASKS.md); unassigned tasks are in `docs/tasks/`. Room order is in [`docs/tasks/ASSIGNMENTS.md`](docs/tasks/ASSIGNMENTS.md).
- Read `docs/AGENT_CONTEXT.md` first, then the task block, then only the files the task names.
- Work on the branch named in the task, cut from current `main`. One pull request per task. Do not push to `main`.
- Do not merge and do not deploy. Wait for `CI gate` to be green on the exact PR head. Set the task block to Status `review` with a short agent report.
- Follow [`docs/CODING_RULES.md`](docs/CODING_RULES.md) and [`docs/AGENT_WORKFLOW.md`](docs/AGENT_WORKFLOW.md). Do not touch `medhora/`, `cloudflare/`, `src/`, `server/` or other modules unless the task says so.

## Secrets

Secrets live outside the repository: GitHub Actions secrets and variables, Cloudflare Worker secrets, and ignored local `.env` files. Names only: `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` for Turso, `CLOUDFLARE_API_TOKEN` for Cloudflare, and `FIREBASE_PROJECT_ID` and `FIREBASE_WEB_CONFIG` for Firebase. Never commit `.env`, `wrangler.local.jsonc`, a database dump or a secret value. Front-end build variables use the `VITE_` prefix and hold no server secrets.

## More documentation

- [`docs/HANDOVER.md`](docs/HANDOVER.md) — full handover guide: live state, modules, Worker routes, migrations, deploy and rollback, task flow, checks, secrets and open items.
- [`docs/OPERATIONS_RUNBOOK.md`](docs/OPERATIONS_RUNBOOK.md) — health, Worker rollback and topic withdraw.
- [`docs/BACKUP_AND_RESTORE.md`](docs/BACKUP_AND_RESTORE.md) — backup and restore drill.
- [`docs/DEVELOPMENT_PROCESS.md`](docs/DEVELOPMENT_PROCESS.md) — CI tiers and checks.
- [`docs/CONTENT_REVIEW_AND_RELEASE.md`](docs/CONTENT_REVIEW_AND_RELEASE.md) — content review and release.
- [`docs/GUARDIAN_CONSENT_EXPORT_DELETION.md`](docs/GUARDIAN_CONSENT_EXPORT_DELETION.md) — guardian, consent, export and deletion.
- Legal and safeguarding: [`docs/TERMS_OF_USE.md`](docs/TERMS_OF_USE.md), [`docs/PRIVACY_NOTICE.md`](docs/PRIVACY_NOTICE.md), [`docs/INCIDENT_AND_SAFEGUARDING_RUNBOOK.md`](docs/INCIDENT_AND_SAFEGUARDING_RUNBOOK.md).
