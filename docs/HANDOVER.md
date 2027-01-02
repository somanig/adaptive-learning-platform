# Developer handover

Architecture: [`docs/ARCHITECTURE.md`](ARCHITECTURE.md). Coding rules: [`docs/CODING_RULES.md`](CODING_RULES.md). One-page agent brief: [`docs/AGENT_CONTEXT.md`](AGENT_CONTEXT.md).

This guide helps a new coder or agent start work on the Adaptive Learning Platform without asking questions. It records the real state of `main` (at `65c050a`) as refreshed on 2 January 2027. The task-by-task status table and the end-to-end integration trace are in [`docs/CANONICAL_INTEGRATION_RECONCILIATION_2026-12-31.md`](CANONICAL_INTEGRATION_RECONCILIATION_2026-12-31.md).

## 1. What the platform is

MEDHORA is an adaptive learning platform for Singapore Primary Mathematics, Primary 1 to Primary 6 (P1 to P6). Students practise maths questions at their own level. The system checks answers and gives feedback.

A topic is visible to students only after content review and release. A topic is released only when the release gate passes.

Live state today:

- **MEDHORA (`medhora/`) is the live product app today.** Its Worker serves the web app and API at `https://medhora.gksomani.workers.dev` (Worker `medhora`) and reads the shared Turso database.
- **The old P6 pilot (`cloudflare/`) is an older live Worker** at `https://adaptive-p6-pilot.gksomani.workers.dev` (Worker `adaptive-p6-pilot`). It is a governed legacy release and is being retired once its logic is moved (TASK-043).
- **The single unified API Worker (`api/worker/`) is on `main` as a partial skeleton (TASK-023).** It has route tables, in-memory tests and a fail-closed production entry. It is not deployed, so no route is served live today. The live product routes are served by the MEDHORA Worker.
- **Turso is the target and current database** for both live apps. Cloudflare D1 is history only.

The repository is public. Use synthetic data only. Real names, emails, ages, answers and learner progress stay in Turso only and never go into git, docs, tests, logs or chat. Do not onboard real children until the open items in section 11 are closed by the owner.

## 2. Stack and folders

Stack:

- TypeScript for Workers, scripts, module code and tests.
- React and Vite for the browser apps.
- Cloudflare Workers for the live backend (MEDHORA today; the new API Worker is partly built and not deployed).
- Turso (libSQL) as the database.
- Firebase Authentication for sign-in only.
- Bun 1.5.0 and Node.js 24 for local tools and CI.

Folders:

- `medhora/` — the live MEDHORA app: React UI in `medhora/src/`, Worker in `medhora/worker/`, curriculum data in `medhora/data/`, SQL in `medhora/migrations/`, scripts in `medhora/scripts/`, tests in `medhora/tests/`, generator in `medhora/shared/questionGenerator.ts`.
- `api/` — backend modules as plain TypeScript with store interfaces and in-memory test stores, plus the partial API Worker skeleton in `api/worker/`. On `main` they run with in-memory test stores only. Production wiring is fail-closed and no module serves a live route yet.
- `cloudflare/` — legacy P6 pilot Worker, release logic, web UI, migrations and Turso data code.
- `src/` and `server/` — prototype front end and local Node server. Not live. The learning engine was ported in TASK-013 (merged) and the tutor port (TASK-020) is merged as `api/tutor/` behind an off flag. These folders retire in TASK-043.
- `content/` — draft question batches and reports.
- `scripts/` — build, validation, repository safety, docs link check, inspection, migration and deployment helpers.
- `tests/` — automated tests. Data is synthetic only.
- `docs/` — runbooks, decisions, task board, readiness records and this guide.
- `.github/workflows/` — Cloud CI, read-only inspection, controlled maintenance and manual deploy workflows.

## 3. Run it locally and checks (all run once)

These commands were run in a fresh clone of `main` at `abd63f7`, then the module commands and typecheck were re-run on `a64410e` on 31 December 2026, with Node.js v24.22.1 and Bun 1.3.14. Results are recorded next to each command. The reconciliation on `e353d7c` did not re-run them; it ran only `node scripts/verifyDocsLinks.mjs --all-docs` and `node scripts/checkRepoSafety.mjs`, and both passed.

| Command | Purpose | Result in this refresh |
|---|---|---|
| `cd medhora && npm install --no-audit --no-fund` | Install MEDHORA dependencies | Passed |
| `cd medhora && npm run verify` | ESLint, typecheck, Vitest suite and production build for MEDHORA | Passed: 11 test files, 66 tests, build ok |
| `npx tsc --noEmit` | TypeScript check for the repository root (includes `api/`) | Passed |
| `bun run verify:fast` | Lint, typecheck and `test:unit` (CI small and normal tiers) | Passed |
| `npm run test:unit` | Application verification suite, root tests and every module test | Passed |
| `npm run test:shared` | `api/shared` tests | Passed: 24 tests |
| `npm run test:practice` | `api/practice` tests | Passed: 73 tests |
| `npm run test:identity` | `api/identity` tests | Passed: 82 tests |
| `npm run test:guardian` | `api/guardian` tests | Passed: 26 tests |
| `npm run test:content` | `api/content` tests | Passed: 98 tests |
| `npm run test:generator` | `api/generator` tests | Passed: 36 tests |
| `npm run test:adapters` | Turso adapter tests for shared, identity and practice | Passed: 15 tests |
| `npm run test:curriculum` | Curriculum loader and pilot topic map tests | Passed: 18 tests |
| `npm run test:merge` | Add-only data merge tests | Passed: 20 tests |
| `bun run lint` | Root TypeScript check (`tsc --noEmit`) | Passed |
| `bun run test` | Application verification suite | Passed: 64 checks |
| `bun run build` | Build browser app and Node server | Passed |
| `bunx tsx --test tests/*.test.ts` | All root TypeScript test files | Passed: 160 tests |
| `bun run question-bank:validate-drafts` | Validate P5/P6 draft batches | Passed |
| `node scripts/checkRepoSafety.mjs` | Repository safety check on the changed files | Passed on the branch diff |
| `node scripts/verifyDocsLinks.mjs --all-docs` | Relative link check on all Markdown files | Passed: 93 Markdown files checked, no broken links |

Notes:

- CI installs root dependencies with `bun install --frozen-lockfile` (Bun 1.5.0). This refresh did not run the frozen install because the local Bun was 1.3.14. CI runs it on every code change, so the lockfile is checked there.
- `npm install --legacy-peer-deps` is the fallback if a plain root install hits peer conflicts. Do not edit the lockfile by hand and do not commit `package-lock.json`.
- `tests/questionBankMigration.test.ts` imports `eslint`, which is not in root `package.json`. If typecheck complains, run `npm install --no-save --legacy-peer-deps eslint@10.17.0` and do not edit `package.json` for that.
- Never start the apps through a live database, and never put secrets in a command you paste into chat.

Local MEDHORA run: `cd medhora && npm run dev` for the web app and `npm run worker:dev` for the Worker. Set `VITE_API_BASE_URL` in the ignored `medhora/.env` file (see `medhora/.env.example`). These two dev server commands were not started in this refresh.

## 4. Module map: what is on `main` now

Each finished module under `api/<name>/` follows the same shape: `ports.ts` (store and reader interfaces), `memory.ts` (in-memory store for tests), small logic files, `tests/` with `node:test`, `migrations/0001_<name>.sql` (add-only), `README.md` and `REPORT.md`. No module imports Firestore, Firebase, Gemini, `src/`, `server/` or `cloudflare/`, and none makes network calls.

Finished modules on `main`:

| Module | Owns | Main files | Migration (unrun) |
|---|---|---|---|
| `api/shared/` | Rate limiting, audit log, feature flags (off by default), structured errors, input checks, monitoring hook | `ports.ts`, `memory.ts`, `rateLimiter.ts`, `audit.ts`, `flags.ts`, `errors.ts`, `validation.ts`, `monitoring.ts` | `migrations/0001_shared.sql` |
| `api/practice/` | Practice, check and diagnostic sessions, attempts, answer checking, points and streak, summaries | `ports.ts`, `memory.ts`, `sessions.ts`, `attempts.ts`, `answerChecker.ts`, `mathEvaluator.ts`, `pointsStreak.ts`, `summary.ts` | `migrations/0001_practice.sql` |
| `api/identity/` | Sign-in checks, profile lookup, role guard, session read, request guard | `ports.ts`, `memory.ts`, `firebaseTokenVerifier.ts`, `profileLookup.ts`, `roleGuard.ts`, `roleResolution.ts`, `sessionRead.ts`, `requestGuard.ts`, `guardianAccess.ts` | `migrations/0001_identity.sql` |
| `api/guardian/` | Guardian links, consent, active-consent check, child export, deletion with child-free audit line | `ports.ts`, `memory.ts`, `linking.ts`, `consent.ts`, `export.ts`, `deletion.ts`, `roles.ts`, `errors.ts`, `validation.ts` | `migrations/0001_guardian.sql` |
| `api/content/` | Curriculum data, question bank repository, static fallback, validator, review queue and release flow | `ports.ts`, `memory.ts`, `repository.ts`, `questionBankRepository.ts`, `staticFallback.ts`, `reviewQueue.ts`, `reviewRelease.ts`, `reviewSignoff.ts`, `reviewChecks.ts`, `lib/` | `migrations/0001_content.sql` |
| `api/generator/` | Generator templates with computed answers, checks, store logging, report entry, global and per-objective kill switches | `ports.ts`, `service.ts`, `templates/`, `validation.ts`, `flags.ts`, `sharedFlags.ts`, `contentAdapter.ts`, `draftValidation.ts` | none; uses the content tables through a store |
| `api/curriculum/` | Curriculum tables (`subjects`, `levels`, `strands`, `objectives`, `legacy_topic_map`), idempotent loader for the 288 objectives and the 23 pilot topic map | `ports.ts`, `memory.ts`, `sqlStore.ts`, `loader.ts`, `load.ts`, `pilotTopicMap.ts`, `source.ts`, `rows.ts`, `errors.ts` | `migrations/0001_curriculum.sql` |
| `api/adapters/` | Real Turso adapters over the module ports for `shared`, `identity`, `practice`, `content`, `guardian`, `admin`, `learning`, learner records and retention (TASK-022 merged), plus the small `SqlClient` interface | `sqlClient.ts`, `turso/shared.ts`, `turso/identity.ts`, `turso/practice.ts`, `turso/content.ts`, `turso/contentQuestionBank.ts`, `turso/guardian.ts`, `turso/admin.ts`, `turso/learning.ts`, `turso/learnerRecords.ts`, `turso/retention.ts`, `turso/libsqlClient.ts`, `turso/rows.ts` | none of its own; uses the module migrations |
| `api/migrations/merge/` | Add-only merge of `practice_attempts` into `attempts` and the `parent` role into `guardian`, with a dry-run-by-default backfill script | `0001_merge.sql`, `attempts.ts`, `roles.ts`, `backfill.ts`, `checks.ts`, `cli.ts` | `0001_merge.sql` (runtime backfill script, not run) |
| `api/learning/` | Adaptive learning engine: evidence, mastery model, state transitions, recommendation, calibrated selection, diagnostic, progress and summary; `AttemptsReader` and `MasteryStore` ports | `ports.ts`, `memory.ts`, `engine.ts`, `masteryModel.ts`, `evidence.ts`, `questionSelection.ts`, `recommendation.ts`, `stateTransitions.ts`, `progress.ts`, `summary.ts`, `diagnostic.ts` | `migrations/0001_learning.sql` |
| `api/admin/` | Staff console logic: users, roles, review queue and decisions, release gate and releases, dashboard counts, safe audit views; `AdminStore` port | `ports.ts`, `memory.ts`, `users.ts`, `reviewQueue.ts`, `reviewDecision.ts`, `releaseGate.ts`, `releases.ts`, `dashboard.ts`, `auditView.ts` | none; uses shared and pilot tables |
| `api/worker/` | Unified API Worker skeleton: router, pipeline, auth, rate limit and audit over module functions, health and initial module routes; in-memory tests | `app.ts`, `router.ts`, `deps.ts`, `auth.ts`, `rateLimit.ts`, `audit.ts`, `routes/`, `tests/` | none; uses module migrations |
| `api/backup/` | Backup guard and migration runner: refuses a migration or deploy without a fresh Turso restore point and records it | `guard.ts`, `runner.ts`, `discovery.ts`, `ports.ts`, `memory.ts` | `migrations/0001_backup.sql` |
| `api/tutor/` | AI tutor behind the off flag `tutor.enabled`: one `ask(context)` entry, PII pre-screen, answer-leak guard, hint ladder, output filter, one exchange log line with no child data; no Gemini, Firebase, database or network calls | `service.ts`, `ports.ts`, `memory.ts`, `flags.ts`, `safety.ts`, `leakGuard.ts`, `hints.ts`, `prompts.ts`, `outputFilter.ts`, `exchangeLog.ts` | `migrations/0001_tutor.sql` (`tutor_exchanges`, unrun) |

Merged modules do not mean live routes. The live app is still `medhora/`.

Finished today on `main` (merged 2 January 2027 via PRs #361 and #362): TASK-057, 054, 058, 060, 020, 106, 067, 052, 115, 116, 117 and 118. `api/tutor/` is on `main` behind the off flag `tutor.enabled`. The student world (points wallet, Chill corner, Stories, Pet shop, Study circle) is on `main` behind migration 0018.

- Open pull requests and the remaining open tasks are listed on the task board in `docs/AGENT_TASKS.md` and in `docs/tasks/ASSIGNMENTS.md`. Check the board before you start, because work moves fast. No task PR is open now.

Known overlap: `api/identity` and `api/guardian` both define a `guardian_links` table. The merged TASK-022 adapters use the `api/guardian` table and leave the identity reader unchanged.

## 5. Planned single API Worker

`docs/ARCHITECTURE.md` section 4.1 plans one Cloudflare Worker at `api/worker/` with thin routes per module (`auth`, `content`, `practice`, `learning`, `guardian`, `admin`, `tutor`, `shared`). TASK-023 merged the skeleton and `/api/health` on `main` as `f0769a0`, with in-memory tests. `GET /api/me`, practice session and attempt writes, and guardian children and consent routes are wired to module functions. Production wiring is fail-closed: `createDepsFromEnv` returns `null`, so `GET /api/health` answers 200 and every other route answers a safe 503. The Worker is not deployed and serves no live route. Moving the live routes from the MEDHORA Worker into the API Worker is still open work. The MEDHORA Worker and the legacy pilot Worker stay in place until those routes are moved and approved.

## 6. Turso, add-only migrations and the migration rule

- One shared Turso database in Singapore holds MEDHORA tables and pilot tables. See [`docs/DATABASE.md`](DATABASE.md).
- **Migrations are add-only.** Add new tables and columns. Never drop or rename an old table or column in the same release. Old objects are dropped only in a later, separate release. See rule D1 in [`docs/CODING_RULES.md`](CODING_RULES.md).
- **Coding tasks never run migrations or scripts against live Turso.** Module migrations in `api/*/migrations/` are merged unrun. They are not yet wired into any deploy workflow.
- Live MEDHORA migrations are SQL files in `medhora/migrations/` (`0001` to `0019`). New on `main` since the last refresh: `0012_worked_examples.sql` (worked examples), `0013_practice_picks.sql` (adaptive picks with reason), `0014_starting_levels.sql` (starting check levels), `0018_points_and_student_world.sql` (points wallet and ledger plus Chill, Stories, Pet shop and Study circle) and `0019_classes.sql` (teacher classes, join codes and learner mapping). They are on `main` and still need to be applied on Turso if they have not been run yet; do not claim they were run. The `medhora-deploy.yml` workflow runs `node scripts/apply-migrations.mjs` and `node scripts/import-curriculum.mjs` on `main` after owner approval. That runner tracks applied files in `_migrations`.
- Legacy pilot migrations are SQL files in `cloudflare/migrations/`, tracked in `schema_migrations` by `scripts/tursoMigrations.ts`. Do not run them by hand.
- A backup or restore drill exists in `medhora/scripts/` (`npm run backup:database`, `backup:drill`, `restore:database`) and in the manual workflow `Database Backup and Restore Drill`. It must never upload or print rows. See [`docs/BACKUP_AND_RESTORE.md`](BACKUP_AND_RESTORE.md).
- The backup guard before every migration and the deploy guard are on `main` (TASK-041, merged as `69fa6c6`): `scripts/backupGuard.ts`, `scripts/migrationRunner.ts` and `api/backup/`. Both deploy workflows run the guard before migrations or deploy. The rollback runbook and its argument test are on `main` (TASK-049). A recorded live restore drill is now merged (TASK-067, via PR #361); the migration and restore steps still need a live run with owner approval.

## 7. Sign-in and roles

Firebase Authentication handles sign-in. The Worker verifies the Firebase ID token on every protected request, then reads the user row from Turso and checks that the account is enabled and has the right role.

Roles in the Turso `users` table are `student`, `guardian`, `reviewer` and `admin`. Teacher access is an enabled account with an active grant in the add-only `teacher_accounts` table, resolved as the effective `teacher` role; an `admin` role still takes precedence. The MEDHORA onboarding profile in `medhora_profiles` has a separate persona field: `student`, `parent` or `teacher`. The older `parent` role name is renamed to `guardian` by the add-only merge in `api/migrations/merge/` (TASK-026, merged as `a64410e`); the backfill script was not run.

- The first administrator is claimed once from the private `bootstrap_admin` table. Never commit that email or any account email.
- New users request access. An administrator approves or denies and picks a role.
- A disabled user row blocks access on the next request.
- Guardian routes check the guardian-child link in Turso. A different family gets `404`.
- Roles come from the server-side row only, never from the token or request body. An unknown role is refused, never treated as admin.

## 8. Deploy and rollback

Production deploy is manual only. There is no push trigger. Do not run `wrangler deploy` from a workspace or laptop.

### 8.1 MEDHORA (live app today)

Workflow: `.github/workflows/medhora-deploy.yml` (`Medhora Production Deploy`). It is dispatch-only.

Last successful deploy: commit `65c050a` (2 January 2027), tag `commit-65c050a`. Live bundle `assets/index-D7h0ONdN.js` plus the new routes below; `/api/health` returns 200. The routes `/api/me/starting-check`, `/api/world/wallet`, `/api/world/study-circle/owned`, `/api/me/doubts`, `/api/review-doubts`, `/api/study-plan`, `/api/leaderboard` and `/api/leaderboard/nickname` answer 401 when signed out, so they exist live. Integrator and production gate approver is Freebuff (standing approval from the owner).

1. Merge the pull request to `main` only after `CI gate` is green on the exact head commit.
2. Wait for Cloud CI on the merged `main` commit to pass. Pushes to `main` run the full risky job.
3. The repository owner dispatches `medhora-deploy.yml` on `main` with an `approval_reference` input that names the approved release decision.
4. The GitHub Environment `production` holds the run for **owner approval**. Freebuff approves production gates on the owner's standing instruction. Other agents never approve, dispatch or deploy.
5. The workflow checks that Cloud CI passed on the exact checked-out commit.
6. It installs MEDHORA dependencies, applies `medhora/migrations/`, imports curriculum data, builds the React app, sets Worker secrets, and deploys Worker `medhora` with tag `commit-<sha>`.
7. It smoke tests `https://medhora.gksomani.workers.dev`: `/api/health` has `ok: true`, `/api/config` has `configured: true`, and `/` and `/practice` serve the MEDHORA page.

### 8.2 Legacy P6 pilot

Retired by TASK-043 (PR #398). The legacy pilot Worker and prototype folders were removed from `main`. The old live pilot site may still be up at `https://adaptive-p6-pilot.gksomani.workers.dev` until the owner decides. The `cloudflare-deploy.yml` workflow is gone; use only `medhora-deploy.yml`.

### 8.3 Rollback

- **Worker code rollback:** Cloudflare keeps earlier Worker versions. Use the documented dry-run-first steps in [`docs/OPERATIONS_RUNBOOK.md`](OPERATIONS_RUNBOOK.md) (`scripts/rollback-cloudflare-worker.ts`) with owner approval, or redeploy an earlier reviewed `main` commit through the governed workflow. A Worker rollback changes code only, not Turso data.
- **Database restore:** only the repository owner authorises a restore. Take and verify a backup first, stop write work, record the approval reference, and follow [`docs/BACKUP_AND_RESTORE.md`](BACKUP_AND_RESTORE.md). Never restore over live Turso without a verified backup and owner approval.
- **Decision:** if smoke tests fail or errors rise, stop release work. The owner decides whether to roll back the Worker, restore the database, or both.

## 9. Task board and agent flow

Read [`docs/AGENT_CONTEXT.md`](AGENT_CONTEXT.md) first, then the task block, then only the files the task names. Do not read the whole architecture doc or every module.

- The task board is [`docs/AGENT_TASKS.md`](AGENT_TASKS.md). Freebuff owns it and is the only writer of task instructions. Open tasks live in `docs/tasks/TASK-021-035.md` and `docs/tasks/TASK-036-050.md` until they are assigned.
- `docs/tasks/ASSIGNMENTS.md` sets the room order and may override the Agent line in a block.
- Each block has Agent, Lane, Branch, Status, Objective, Scope, Rules, Tests/Build, CI and Done when. Follow it exactly. Do not edit files outside the scope.
- Work on a new branch cut from current `main`, named in the block (`agent/<name>/task-NNN-...`). One pull request per task. Do not reuse an old task branch. Do not push to `main`.
- Open one pull request to `main` with the task title. Do not merge and do not deploy unless the task says so. Agents never approve the `production` environment.
- When done, set the block to Status `review`, fill in the short Agent report, and move the block into `docs/AGENT_TASKS.md` if the task says to. If blocked, set Status `blocked` and say why.
- The required check on `main` is **`CI gate`**. Wait for it to be green on the exact PR head commit before you report. Never bypass or disable it. The merger notes in the pull request which owner instruction they acted on.
- The work loop and record files are in [`docs/AGENT_WORKFLOW.md`](AGENT_WORKFLOW.md). Full reports for merged tasks are in `api/<module>/REPORT.md` or the git history.

## 10. Checks and CI

Cloud CI uses risk-based tiers from the changed paths (`scripts/classifyCiChange.mjs`):

- **Docs:** every changed file is Markdown or a docs image. Runs the relative link check on changed files.
- **Small:** 5 or fewer files with no risky path. Runs `bun run verify:fast`.
- **Normal:** more than 5 files with no risky path. Runs `bun run verify:fast`, the production build and built-bundle security tests.
- **Risky:** any risky path (any `*.sql`, migrations, `cloudflare/**`, workflows, auth/identity/guardian files, `package.json`, lockfiles, build config, deploy scripts). Runs the full job: typecheck, application verification, build, all TypeScript test suites, Cloudflare build and dry-run, browser smoke tests, Firestore rules emulator tests, draft audit and draft validation.

`CI gate` passes only when the job for the selected tier passes and the MEDHORA checks pass. The deploy workflow checks that `CI gate` passed on the exact `main` commit.

Local checks to run before you push, smallest first:

```bash
npx tsc --noEmit
npm run test:<module>
bun run verify:fast
node scripts/checkRepoSafety.mjs
node scripts/verifyDocsLinks.mjs --all-docs
```

See [`docs/DEVELOPMENT_PROCESS.md`](DEVELOPMENT_PROCESS.md) for tiers, measured times and auto-merge rules.

## 11. What not to touch, and open items

Do not touch unless your task names it:

- `medhora/`, `cloudflare/`, `src/`, `server/`.
- Other modules' folders under `api/`.
- `docs/ARCHITECTURE.md` (only the owner changes it), existing applied migrations, deploy workflows, branch protection and safety checks.
- `package.json` outside the task's test wiring, and never add a package without a reason in the report (rule D3).
- Real learner data, real names, emails, ages, account emails or secret values, anywhere in git, docs, tests, logs or chat.

Open risks and owner decisions (as of 2 January 2027):

1. **Real children are blocked.** The repo is public and answer content sits in its git history. The owner must decide again before any real child joins (architecture section 10.6).
2. **Only production exists.** No staging environment, Workers Free plan. Upgrade triggers are in architecture section 11.
3. **New modules are not live.** `api/` modules and their migrations are on `main` unrun. The API Worker skeleton fails closed in production. Moving the live routes to the API Worker is still open work.
4. **Restore guard is on `main`; live proof is still pending.** TASK-041 merged the backup guard into both deploy workflows and TASK-049 merged the rollback runbook. TASK-067 (recorded restore drill) is merged now, but the drill still needs a live run and owner approval, and a named rollback operator is still needed.
5. **Legacy pilot retirement.** Done by TASK-043 (PR #398): `cloudflare/`, `src/` and `server/` were removed from `main` (about 97,700 lines). The old live pilot site may still be up at `https://adaptive-p6-pilot.gksomani.workers.dev` until the owner decides.
6. **Schema overlap.** Two `guardian_links` definitions exist (`api/identity`, `api/guardian`). The merged TASK-022 adapters use the `api/guardian` table. The identity definition is still on `main`.
7. **Content release.** Most topics still have no reviewed and released check bank. Human review is needed.
8. **Monitoring and alerts.** Metrics, alert rules and thresholds are on `main` (TASK-047). Wiring an external alert receiver still needs an owner decision.

## 12. Where secrets live

Secrets live **outside the repository**, in GitHub Actions secrets, GitHub Actions variables, Cloudflare Worker secrets and ignored local `.env` files. Never write a value in a file, commit, command shown to others, chat or log.

Names only:

- Database: `TURSO_DATABASE_URL` (GitHub variable and Worker secret), `TURSO_AUTH_TOKEN` (GitHub secret and Worker secret).
- Cloudflare: `CLOUDFLARE_API_TOKEN` (GitHub secret), `CLOUDFLARE_ACCOUNT_ID`, `CF_ACCOUNT_ID`, `CF_D1_DATABASE_ID` (legacy D1 only), `CF_FREE_PLAN_CONFIRMED`, `DEPLOYMENT_BUILD_ID`, `CLOUDFLARE_WORKER_URL`.
- Firebase: `FIREBASE_PROJECT_ID`, `FIREBASE_WEB_CONFIG` (Worker secret and GitHub secret).
- Local Node development only (ignored `.env`): `FIREBASE_PROJECT_ID`, `FIREBASE_DATABASE_ID`, `FIREBASE_USE_EMULATOR`, `BOOTSTRAP_ADMIN_EMAIL`, `GOOGLE_APPLICATION_CREDENTIALS`.

Front-end build variables use the `VITE_` prefix. CI supplies public placeholder values for local builds. Never put server secrets in `VITE_*` variables; the browser reads only the public Firebase fields from `GET /api/config`.

## 13. MEDHORA Worker routes today

Routes are in `medhora/worker/index.ts`, with handler code in the other files under `medhora/worker/`. All routes except `/api/health`, `/api/config` and `/api/subjects` need a Firebase ID token; a missing or bad token returns `401`.

Public routes:

| Method and path | What it does |
|---|---|
| `GET /api/health` | Health check. |
| `GET /api/config` | Public Firebase web config fields, or `configured: false`. |
| `GET /api/subjects` | Empty subjects list for now. |

Signed-in account and practice routes:

| Method and path | What it does |
|---|---|
| `GET /api/me` | Signed-in account role and enabled state. |
| `GET`, `PUT` `/api/me/profile` | Read or save the signed-in user's `medhora_profiles` row. |
| `GET /api/me/curriculum` | Curriculum for the saved level and pathway. |
| `GET /api/me/progress` | Student's own progress. Needs a student profile. |
| `GET /api/me/summary` | Student's own attempt summary. Needs a student profile. |
| `GET`, `PUT`, `POST`, `DELETE` `/api/me/practice-resume` | Read, save or clear a saved practice session. |
| `GET /api/me/next-steps` | Student's next steps. Needs a student profile. |
| `GET`, `POST` `/api/enrollment` | Read the signed-in user's access state, or request access. |
| `GET /api/practice/next?curriculumId=<id>` | Starts a practice question for the saved level and pathway. |
| `POST /api/practice/answer` | Checks an answer and saves it in `practice_attempts`. Repeated `attemptId` returns the saved outcome. |

Starting check and student world routes (live as of 2 January 2027; all need a Firebase ID token and return 401 when signed out):

| Method and path | What it does |
|---|---|
| `GET /api/me/starting-check` | Result of the new-student starting check (TASK-057). |
| `GET /api/world/wallet` | Points wallet balance and recent ledger entries (TASK-115). |
| `GET /api/world/study-circle/owned` | Study circles owned by the signed-in teacher (TASK-118/121). |

Student doubt box and study plan routes (live as of 2 January 2027; all need a Firebase ID token and return 401 when signed out):

| Method and path | What it does |
|---|---|
| `POST`, `GET /api/me/doubts` | Ask a doubt about a practice question, and list the learner's own doubts (TASK-076). |
| `GET /api/review-doubts` | Reviewer queue of open doubts (TASK-076). |
| `POST /api/review-doubts/{id}` | Reviewer answers or closes one doubt (TASK-076). |
| `GET`, `POST /api/study-plan` | Read or build a student-chosen study plan (TASK-105). |

Streak leaderboard routes (live as of 2 January 2027; opt-in gates apply):

| Method and path | What it does |
|---|---|
| `GET /api/leaderboard` | Class streak leaderboard (TASK-119). |
| `POST /api/leaderboard/nickname` | Student sets their leaderboard nickname (TASK-119). |
| `POST /api/guardian/leaderboard` | Guardian opt-in switch for sharing (TASK-119). |

Admin routes need an enabled `admin` role; other roles get `403`.

| Method and path | What it does |
|---|---|
| `GET /api/admin/summary` | Platform counts. |
| `GET /api/admin/students?search=<text>` | Searchable student list. |
| `GET /api/admin/students/<uid>` | One student's profile and summary. |
| `PATCH /api/admin/students/<uid>/profile` | Changes level and pathway. |
| `GET`, `PATCH` `/api/admin/questions/<id>` | Read or edit one question. |
| `GET /api/admin/accounts`, also `/api/admin/users` | All accounts. |
| `PATCH /api/admin/accounts/<uid>`, also `/api/admin/users/<uid>` | Change role or enabled state. |
| `GET /api/admin/audit` | Audit entries with filters. |
| `GET /api/enrollments` | Enrollment requests. |
| `POST /api/enrollments/<uid>` | Approve or deny one request. |

Content review routes need a reviewer or admin role:

- `GET /api/review-reports`, `GET /api/review-samples`
- `GET /api/review-queue/<topic>`, `GET` or `POST` `/api/review/<topic>/<questionId>`
- `GET /api/signoff-queue/<topic>`, `POST /api/signoff/<topic>/<questionId>`
- `POST /api/signoff-batch/<topic>` signs off all passing questions in one topic
- `GET /api/release-gate/<topic>`, `GET /api/release-gates`
- `POST /api/release-batch`, `POST /api/withdraw-batch`
- `POST /api/release/<topic>`, `POST /api/withdraw/<topic>` (admin only)

Guardian routes live in `medhora/worker/guardian.ts`. They need a Firebase ID token; guardian routes also need an enabled `guardian` role.

| Method and path | What it does |
|---|---|
| `GET /api/me/consent-status` | Signed-in student's link code, link state and active consent scopes. |
| `POST /api/guardian/link` | Guardian links a child by short code. |
| `GET /api/guardian/children` | Guardian lists linked children and consent state. |
| `POST /api/guardian/consent` | Guardian grants or withdraws consent. |
| `POST /api/guardian/export` | Guardian exports one linked child's records. |
| `POST /api/guardian/delete` | Guardian deletes one linked child's records and keeps one audit line with no child data. |

Unknown routes return `404`; CORS preflight returns `204`. The browser paths `/practice` and `/admin` serve the MEDHORA page.

## 14. More documentation

- [`docs/ARCHITECTURE.md`](ARCHITECTURE.md) — architecture decisions and phases.
- [`docs/AGENT_CONTEXT.md`](AGENT_CONTEXT.md) — one-page brief for coding agents.
- [`docs/AGENT_WORKFLOW.md`](AGENT_WORKFLOW.md) — work loop and record files.
- [`docs/CODING_RULES.md`](CODING_RULES.md) — binding coding rules.
- [`docs/DEVELOPMENT_PROCESS.md`](DEVELOPMENT_PROCESS.md) — CI tiers and checks.
- [`docs/BACKUP_AND_RESTORE.md`](BACKUP_AND_RESTORE.md) — backup and restore drill.
- [`docs/OPERATIONS_RUNBOOK.md`](OPERATIONS_RUNBOOK.md) — health, Worker rollback, topic withdraw.
- [`docs/DATABASE.md`](DATABASE.md) — the shared Turso database.
- [`docs/CONTENT_REVIEW_AND_RELEASE.md`](CONTENT_REVIEW_AND_RELEASE.md) — review and release.
- [`docs/GUARDIAN_CONSENT_EXPORT_DELETION.md`](GUARDIAN_CONSENT_EXPORT_DELETION.md) — guardian, consent, export and delete.
- [`docs/TERMS_OF_USE.md`](TERMS_OF_USE.md), [`docs/PRIVACY_NOTICE.md`](PRIVACY_NOTICE.md), [`docs/INCIDENT_AND_SAFEGUARDING_RUNBOOK.md`](INCIDENT_AND_SAFEGUARDING_RUNBOOK.md).
