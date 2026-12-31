# Developer handover

Architecture: `docs/ARCHITECTURE.md`.

This guide helps the next developer start work on the Adaptive Learning Platform. Read it before you change code, data or workflows.

## 1. What the product is

The product is an adaptive learning platform for Singapore Primary Mathematics, Primary 1 to Primary 6 (P1 to P6).

Students practise mathematics questions at their own level. The system gives questions and feedback.

A topic is visible to students only after content review and release. A topic is released only when the release gate passes. No topic is released by the seed.

This one repository has two live web apps:

- The old P6 pilot at https://adaptive-p6-pilot.gksomani.workers.dev (Worker `adaptive-p6-pilot`). It is a small, governed release.
- Medhora at https://medhora.gksomani.workers.dev (Worker `medhora`). Medhora is the product the team works on now.

Use synthetic data only. Do not onboard real children or enter real learner data until the open items in section 12 are closed.

## 2. Stack and folder layout

Stack:

- TypeScript for the server, Worker, scripts and tests.
- React and Vite for the browser app.
- Node.js and Express for the local development server.
- Cloudflare Workers for the live backend.
- Turso (libSQL) for the live database. Turso is the system of record.
- Firebase Authentication for sign-in only. Firebase is not the live application database.
- Bun 1.5.0 and Node.js 24 for local tools and CI.

Folders:

- `cloudflare/worker.ts` — the live Worker. It serves the API and checks sign-in tokens.
- `cloudflare/reviewRelease.ts` — the release gate and release/withdraw logic.
- `cloudflare/web/` — the Cloudflare pilot browser UI, including the reviewer and admin panel.
- `cloudflare/migrations/` — ordered SQL migration files for the P6 pilot schema in Turso.
- `src/` — the main React front end.
- `server/` — the local Node API, routes, services and middleware.
- `content/` — draft question batches and reports.
- `scripts/` — build, validation, inspection, migration and deployment scripts.
- `tests/` — automated tests. Test data is synthetic only.
- `docs/` — runbooks, decisions, readiness records and this guide.
- `medhora/` — the Medhora app, the product the team works on now. It has a React app built with Vite, a Cloudflare Worker in `medhora/worker/`, curriculum data in `medhora/data/`, SQL migrations in `medhora/migrations/`, scripts in `medhora/scripts/`, tests in `medhora/tests/`, and the question generator in `medhora/shared/questionGenerator.ts`. See section 16.
- `.github/workflows/` — CI, read-only inspection, controlled live maintenance and production deploy workflows.

## 3. Run it locally

Use Bun 1.5.0. Older Bun versions fail on the lockfile. Check with `bun --version`.

If you need Bun 1.5.0:

```bash
curl -fsSL https://bun.com/install | BUN_INSTALL="$HOME/.bun" bash -s "bun-v1.5.0"
"$HOME/.bun/bin/bun" --version
```

Install locked dependencies:

```bash
bun install --frozen-lockfile
```

Common commands:

| Command | Purpose |
|---|---|
| `bun run dev` | Start the local Node development server on port 3000 |
| `bun run lint` | TypeScript typecheck |
| `bun run typecheck` | TypeScript typecheck (same compiler check as lint) |
| `bun run verify:fast` | Fast local check: lint, typecheck and unit tests only |
| `bun run test` | Application verification suite |
| `bun run build` | Build the browser app and Node server |
| `bun run cf:build` | Build the Cloudflare Worker bundle |
| `bun run question-bank:validate-drafts` | Validate P5/P6 draft batches |
| `bunx tsx --test tests/*.test.ts` | Run all TypeScript test files |

For local Node development you also need the ignored `.env` file and Firebase Admin access. See `docs/firebase-local-setup.md`. For Cloudflare work you need the Cloudflare values listed in the next section. Never commit `.env`, `wrangler.local.jsonc` or any secret value.

## 4. Environment variables and repository secrets

Names only. Never put values in the repository, chat, logs or documentation.

GitHub Actions secrets:

- `CLOUDFLARE_API_TOKEN` — Cloudflare API token for D1 and Worker inspection and deploy.
- `FIREBASE_WEB_CONFIG` — public Firebase web configuration JSON for the separate live identity project.

GitHub Actions repository variables:

- `CF_ACCOUNT_ID` — Cloudflare account ID.
- `CF_D1_DATABASE_ID` — live D1 database ID.
- `CF_FREE_PLAN_CONFIRMED` — must be `yes` only when the account is on the Workers Free plan.
- `FIREBASE_PROJECT_ID` — live Firebase identity project ID.

Values used by Cloudflare scripts and the deploy workflow (supplied at run time, not committed):

- `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `CF_ACCOUNT_ID`, `CF_D1_DATABASE_ID`, `CF_FREE_PLAN_CONFIRMED`, `FIREBASE_PROJECT_ID`, `FIREBASE_WEB_CONFIG`.
- `DEPLOYMENT_BUILD_ID` — set by the deploy workflow to the checked-out commit SHA.
- `CLOUDFLARE_WORKER_URL` — optional base URL for the smoke test script.

Local Node development variables (in the ignored `.env` file, names only):

- `FIREBASE_PROJECT_ID`, `FIREBASE_DATABASE_ID`, `FIREBASE_USE_EMULATOR`, `BOOTSTRAP_ADMIN_EMAIL`, `GOOGLE_APPLICATION_CREDENTIALS`.

Front end build variables use the `VITE_` prefix. CI supplies placeholder public values for local builds. Do not put server secrets in `VITE_` variables.

## 5. Sign-in and authorisation

Firebase Authentication handles sign-in only. The browser gets a Firebase ID token. The Worker verifies that token on every protected request. The Worker then reads the user row from Turso and checks that the account is enabled and has the right role.

Roles in the Turso `users` table are `student`, `guardian`, `reviewer` and `admin`. The Medhora onboarding profile adds a separate `medhora_profiles` table with persona `student`, `parent` or `teacher`.

- The first administrator is claimed once from the private `bootstrap_admin` table. Never commit that email.
- Other verified users request access. An administrator approves or denies the request and picks a role.
- A disabled user row blocks access on the next request.
- Each guardian endpoint checks the guardian-child link in Turso. A different family gets `404`.
- Reviewer and admin routes check the role in Turso on the server. A reviewer cannot release or withdraw a topic.
- Turso is authoritative for roles, enrolment, content, review, release, attempts and progress.

## 6. Live environment facts

As checked on 30 December 2026:

- P6 pilot Worker name: `adaptive-p6-pilot`.
- P6 pilot live URL: https://adaptive-p6-pilot.gksomani.workers.dev
- Medhora Worker name: `medhora`.
- Medhora live URL: https://medhora.gksomani.workers.dev
- Live database: Turso database `adaptive-p6-pilot`, region APAC (see section 15). Both apps share this database.
- Old D1 database name (before the move to Turso): `adaptive-p6-pilot`. D1 is no longer the system of record.
- Topics: 23.
- Questions: 8,800.
- Released topics: 0 at the last documented inspection. Check the live state with the read-only inspection workflow before you rely on this number.
- Cloudflare plan: Workers Free. Confirm this in the dashboard before deploy.
- Old D1 Time Travel backups were on before the move to Turso. Check the Turso dashboard for current backup and restore options.

The tracked `wrangler.jsonc` keeps a placeholder database UUID. Workflows create the ignored `wrangler.local.jsonc` from the repository secrets and variables. Do not edit the placeholder to a live value.

## 7. Database changes

The live database is Turso, not D1 (see section 15). Never edit a migration that has already been applied live. Add a new migration file instead.

P6 pilot schema changes:

- Ordered, numbered SQL files in `cloudflare/migrations/`.
- Apply them with the Turso migration runner `bunx tsx scripts/tursoMigrations.ts`. It tracks applied files in `schema_migrations` and is idempotent.
- On the shared Turso database, migrations from both apps run against the same database. Check the table names first.

Medhora schema changes:

- Ordered, numbered SQL files in `medhora/migrations/` (`0001_users_and_profiles.sql` to `0005_medhora_profiles.sql`).
- Apply them with `cd medhora && node scripts/apply-migrations.mjs` (`npm run db:migrate`). It tracks applied files in the `_migrations` table and skips them on later runs.
- The `medhora-deploy.yml` workflow runs this migration step before it deploys. To add a Medhora table or column, add a new numbered file under `medhora/migrations/`.
- Never run migrations by hand from a laptop against the live database.

Old D1 history:

Before the move to Turso, the P6 pilot used Cloudflare D1 and the governed workflow `.github/workflows/cloudflare-phase2-controlled-live.yml`. That workflow checked the confirmation text, took a Time Travel restore point, ran a restore drill, checked the pending migration set, recorded SHA-256 checksums, applied the migrations with Wrangler D1 migrations, verified schema and `d1_migrations`, and uploaded aggregate evidence. Do not run D1 migrations now: D1 is no longer the system of record.

Never re-apply a migration already recorded in live `d1_migrations`, such as `0001_init.sql`, `0002_enrollment.sql`, `0003_independent_reviewers.sql`, `0003_admin_profile.sql`, `0004_guardian_children.sql`, `0005_guardian_consent.sql`, `0006_guardian_deletion.sql`, `0010_question_signoffs.sql` or `0011_release_audit.sql`.

Known reconciliation item: `0003_admin_profile.sql` is recorded in live `d1_migrations` but has no matching file in `cloudflare/migrations/`. Reconcile this before you squash or rebuild the migration history.

## 8. How to deploy

Production deploy is manual only. There is no push trigger.

### 8.1 Medhora deploy

Workflow: `.github/workflows/medhora-deploy.yml` (name `Medhora Production Deploy`).

1. Merge the pull request to `main` after `CI gate` passes on the exact head commit.
2. Dispatch `medhora-deploy.yml` on `main` with the required input `approval_reference` (text that names the approved release decision).
3. The GitHub Environment `production` holds the run for owner approval.
4. The workflow checks that `CI gate` passed on the exact checked-out `main` commit.
5. It installs Medhora dependencies, applies `medhora/migrations/` to the shared Turso database, and imports the curriculum data from `medhora/data/`.
6. It builds the React app and sets the Worker secrets (`TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `FIREBASE_PROJECT_ID`, `FIREBASE_WEB_CONFIG`).
7. It deploys with `wrangler.deploy.toml` as Worker `medhora`, with the built app assets from `medhora/dist` and Worker first on `/api/*`. The deploy gets the tag `commit-<sha>`.
8. It smoke tests `https://medhora.gksomani.workers.dev`: `/api/health` has `ok: true`, `/api/config` has `configured: true`, and `/` and `/practice` serve the MEDHORA page.

### 8.2 P6 pilot deploy

1. Merge your pull request to `main` only after the required check `CI gate` passes on the exact head commit. The gate runs only the tier job that the change needs; see [Development process and checks](DEVELOPMENT_PROCESS.md).
2. Wait for Cloud CI on the merged `main` commit to pass. Pushes to `main` always run the full checks.
3. Dispatch `.github/workflows/cloudflare-deploy.yml` on `main` with an `approval_reference` input. Example: `owner-approved-go-live-2026-12-30`.
4. The GitHub Environment `production` holds the run for owner approval. Only the repository owner can approve it.
5. After approval, the workflow checks that Cloud CI passed on the exact checked-out commit.
6. The workflow builds with `DEPLOYMENT_BUILD_ID` set to the checked-out commit SHA, deploys the Worker with tag `commit-<sha>`, records the Worker version, and uploads a deployment record artifact.
7. The smoke test runs read-only requests. It checks:
   - `/api/config` returns 200, `configured: true`, the build label equals the deployed commit, and security headers are present.
   - `/api/me` returns 401 without a token.
   - `/api/topics` returns 401 without a token.

Do not run `wrangler deploy` from a workspace. Do not dispatch the workflow in a retry loop. Dispatch once and wait.

The build label bug is fixed: the label now comes from `git rev-parse HEAD` of the checked-out commit, not the dispatch-time SHA. This stops the smoke test from failing when the run starts from an older head.

## 9. Backup, restore and rollback

The live database is Turso. The old D1 backup process is history only.

- Old D1: backup and restore used Cloudflare D1 Time Travel and SQL exports. The governed workflow checked Time Travel and recorded that a restore point exists before a change. It did not store the bookmark in the repository.
- Restore drill (old D1): the governed workflow proved recovery on a separate temporary D1 database and deleted it after verification. Refer to `docs/PHASE1_PHASE2_COMPLETION_2026-12-30.md` for the recorded drill result.
- Live Turso restore: only the repository owner authorises a restore. Check the Turso dashboard for the current backup or point-in-time restore options before any live change that writes data. Take a verified backup before any rollback that writes data.
- Worker rollback: Cloudflare keeps Worker versions. Use the documented dry-run-first script and steps in [Operations runbook](OPERATIONS_RUNBOOK.md), or redeploy an earlier reviewed `main` commit through the governed workflow.
- Topic release undo: withdraw the topic in the admin panel or with the safe script in [Operations runbook](OPERATIONS_RUNBOOK.md). Withdrawal keeps learner evidence (`attempts` and `progress`) and writes a `release_audit` row.
- Rollback decision: if smoke tests fail or errors rise, stop release work. The owner decides whether to roll back the Worker, restore the database, or both.

Never restore over the live database without a verified backup and owner approval.

## 10. Review and release a topic

Only real reviewer accounts create sign-offs. Only real administrator accounts release or withdraw topics. Never write sign-offs or releases in seeds, scripts, migrations, tests that touch live data, or docs.

Reviewer steps:

1. Sign in to https://adaptive-p6-pilot.gksomani.workers.dev with an enabled `reviewer` or `admin` account.
2. Select a topic.
3. Open **Content sign-off and release**.
4. Review each question: text, answer, topic, review dimensions, content pass, content hash and checks.
5. Enter a short comment and choose **Sign off question** or **Reject question**.
6. Use **Previous** and **Next** to move through the queue.

Release gate checks (`GET /api/release-gate/:topicId`, function `evaluateTopicReleaseGate` in `cloudflare/reviewRelease.ts`):

- The topic exists and has at least one question.
- Every question matches the current topic content digest.
- Every question is valid and passes the content checks.
- Every question has a valid answer that passes the evaluator self-check.
- Every question has a current `approved` sign-off for its current review pass and content hash.

If any check fails, the gate returns the exact reason.

Administrator steps:

- **Release this topic** releases one topic after the gate passes.
- **Release selected topics** releases a batch in one transaction. If any topic fails, the whole batch is refused.
- **Withdraw this topic** clears the release and asks for a reason.

Any question content edit or sign-off change starts a new review pass or withdraws the released topic. Every release and withdrawal writes a `release_audit` row.

Runbook: `docs/CONTENT_REVIEW_AND_RELEASE.md`.

## 11. What is finished

- Safe deploy path: manual approval-gated workflow, build label from the checked-out commit, CI check on the exact commit, Worker version recording and read-only smoke tests.
- Old D1 maintenance: restore drill, ordered migration workflow, checksums and aggregate verification evidence. The live database is now Turso (section 15).
- Guardian and consent layer: guardian role, child profiles, consent records, withdrawal, scoped JSON export and deletion with content-free audit (`docs/GUARDIAN_CONSENT_EXPORT_DELETION.md`).
- Content review and release tooling: per-question sign-offs, release gate, batch release/withdraw and audit (`docs/CONTENT_REVIEW_AND_RELEASE.md`).
- Branch protection and the required `CI gate` check on `main`.
- Guardian, consent, review and release automated tests with synthetic data.

## 12. What is still open

- Content release: all 23 topics are still at 0 released. Human review and release are needed.
- Adaptive question selection: the P6 pilot now uses recent scored responses within the same pedagogical purpose to move the next internal difficulty by one level only after at least three scored attempts (at least 80% correct moves up; at most 40% correct moves down). Skips are excluded and internal difficulty is not shown to students. This is a first calibration slice, not the full SLP-driven objective, prerequisite, purpose, transfer or retention recommendation loop.
- Learning profile and parent summary.
- Monitoring and alerting: the cheap health endpoint and counters are described in [Operations runbook](OPERATIONS_RUNBOOK.md). Alert thresholds and an external alert receiver still need an owner decision.
- Accessibility: automated checks cover the main learner screens in the risky browser test tier. Manual assistive-technology review is still needed.
- Full end-to-end tests: one synthetic signed-in learner browser test covers the main path. Broader journeys are still open.
- Rate-limit namespace ID uniqueness across the Cloudflare account: confirm `9026123001`, `9026123002` and `9026123003` are unique.
- Owner decision: how should existing student accounts be linked to a guardian?
- Real learner onboarding stays blocked until the open items and remaining production gates are closed. Use synthetic data only.
- Data note: answer content and answer-side data sit in the public Git history of this repository. This blocks real learner data until that history is cleaned or the repository is made private.

## 13. Development process and checks

Cloud CI uses risk-based tiers: docs only, small code, normal code and risky. The tier is picked from the changed paths. Read [Development process and checks](DEVELOPMENT_PROCESS.md) for the tier rules, the risky path list, the local `bun run verify:fast` command and the measured run times.

The required status check on `main` is `CI gate`. It passes only when the required job for the selected tier passes. Typecheck and unit tests run for every code change. Risky changes, including migrations, sign-in and auth, deployment workflows, Worker API surface and dependencies, always run the full existing job with browser smoke tests.

## 14. Rules to keep

- Use synthetic data only. Never query or print learner rows in reports or logs.
- No fake reviewer sign-offs and no fake releases.
- Every change goes through a pull request.
- The required check `CI gate` must be green on the exact head commit before merge. Risky changes must still pass the full job.
- Never weaken a check in `scripts/` or remove a test to make CI faster.
- Do not touch the `Resume` repository.
- Do not commit secrets or secret values.
- Never re-apply an already applied migration. Never run migrations by hand.
- Never run `wrangler deploy` from a workspace. Use the governed deploy workflow.

## 15. Turso database

The live database moved from Cloudflare D1 to Turso. Turso is the system of record. The Cloudflare Worker still hosts the site and API. The Worker reads Turso through `cloudflare/database.ts` using `env.TURSO_DATABASE_URL` and `env.TURSO_AUTH_TOKEN`. There is no D1 binding in `wrangler.jsonc`.

Both apps share one Turso database, named `adaptive-p6-pilot`:

- P6 pilot Worker reads Turso through `cloudflare/database.ts`.
- Medhora Worker reads Turso through `medhora/worker/db.ts`, using `env.TURSO_DATABASE_URL` and `env.TURSO_AUTH_TOKEN`. The browser never connects to Turso directly.

- Turso URL: repo variable `TURSO_DATABASE_URL` (the `medhora-deploy.yml` workflow uses the `adaptive-p6-pilot` database URL).
- Auth token: repo secret `TURSO_AUTH_TOKEN`, also set as the Worker secret `TURSO_AUTH_TOKEN` during deploy.
- P6 schema and migrations: apply all files in `cloudflare/migrations` in order with `bunx tsx scripts/tursoMigrations.ts` (module `scripts/tursoMigrations.ts`). The runner tracks applied files in `schema_migrations` and is idempotent. Migration `0020_ops_monitoring.sql` is included.
- Medhora schema and migrations: apply all files in `medhora/migrations` in order with `cd medhora && node scripts/apply-migrations.mjs`. The runner tracks applied files in `_migrations` and is idempotent. The Medhora deploy workflow runs this step.

Data move: run `.github/workflows/cloudflare-turso-data-move.yml` manually with confirmation `MOVE_LIVE_DATA_TO_TURSO`. It reads D1 with SELECT only, creates the schema in Turso, copies every table in foreign-key-safe order, and verifies per-table row counts. It never deletes Turso rows without saying so loudly.

Rollback to the previous Worker version: use the safe rollback script in the operations runbook. A Worker rollback changes only code, not Turso data.

## 16. Medhora: run it and check it

Medhora is the product the team works on now. It lives in `medhora/`.

- Web app: React + TypeScript, built with Vite, in `medhora/src/`.
- Worker: Cloudflare Worker in `medhora/worker/` (`index.ts`, `db.ts`, `env.ts`). Deploy config is `medhora/wrangler.deploy.toml`. Local config is `medhora/wrangler.toml`.
- Curriculum data: the 288 Singapore MOE Primary Mathematics learning objectives in `medhora/data/` (P1 to P6, P5 and P6 Standard and Foundation).
- Question generator: `medhora/shared/questionGenerator.ts`, covered by `medhora/tests/generator.test.ts`.
- SQL migrations: `medhora/migrations/`, applied by `medhora/scripts/apply-migrations.mjs`. Curriculum import: `medhora/scripts/import-curriculum.mjs`.
- Tests: `medhora/tests/`, run with Vitest.

Run and check it:

```bash
cd medhora
npm install
npm run verify
```

`npm run verify` runs ESLint, TypeScript typecheck, the Vitest suite (including the 2,880-question curriculum coverage test) and the production build. Local run: `npm run dev` for the web app and `npm run worker:dev` for the Worker. Set `VITE_API_BASE_URL` in the ignored `medhora/.env` file (see `medhora/.env.example`).

What Medhora does now:

- Google sign-in through Firebase Authentication. The Worker checks the Firebase ID token on protected routes.
- First sign-in questions: the person picks role (student, parent or teacher), primary level (Primary 1 to 6), pathway (Standard or Foundation for Primary 5 and 6 only), full name and age. The answers are saved in the shared Turso database table `medhora_profiles` and can be edited later from the home page.
- Signed-in student home with a sidebar in the format of `docs/design/reference/medhora-student-app.md` (dark navy sidebar, top bar, home cards, levels and topics, practice, videos, chill corner, stories, pet shop, study circle). Real data comes from saved answers. Features without real data show an honest empty or coming soon state.
- Practice chosen by the saved level and pathway. The worker rejects a curriculum row outside the saved level and pathway.
- Three practice ways: Quick quiz, Word problems, and Step-by-step guided.
- Admin page at `/admin`, visible only to an enabled `admin` in the `users` table. It shows platform counts, a searchable student list, student detail, and one write action: change a student's level and pathway.
- Parent and teacher accounts see an honest coming soon page for now, unless they choose to practise as a student.

The public cover page (signed out, `/`) is documented in `docs/design/MEDHORA_LOOK.md` and `docs/design/reference/nova-study-cover.md`.

## 17. Medhora Worker API

Routes in `medhora/worker/index.ts`. All routes except `/api/health`, `/api/config` and `/api/subjects` need `Authorization: Bearer <Firebase ID token>`. A missing or bad token returns `401`. Admin routes also need an enabled `admin` role in the `users` table; other accounts get `403`.

| Method and path | What it does |
|---|---|
| `GET /api/health` | Health check. Returns `{ ok: true, service: 'medhora-worker' }`. |
| `GET /api/config` | Returns `configured: true` and the public Firebase web config fields (`apiKey`, `authDomain`, `projectId`, `appId`), or `configured: false`. |
| `GET /api/subjects` | Returns `{ subjects: [] }` for now. |
| `GET /api/practice/next?curriculumId=<id>` | Starts a practice question. Needs a saved profile and student practice. Rejects a curriculum row outside the saved level and pathway (`403`). Returns `attemptId`, `curriculumTitle`, `curriculumId` and `question`. |
| `POST /api/practice/answer` | Checks the answer for an attempt, saves the attempt in `practice_attempts`, and returns `outcome`, `correctAnswer`, `steps` and `duplicate`. A repeated `attemptId` returns the saved outcome. |
| `GET /api/me/profile` | Returns the signed-in user's `medhora_profiles` row, or `profile: null` when there is none. |
| `PUT /api/me/profile` | Saves or updates the signed-in user's profile after checking persona, name, age, level, pathway and student practice choice. |
| `GET /api/me/summary` | Returns the signed-in student's own saved data from Turso: attempts, correct and incorrect counts, topics practised, activity days in the last 7 days, recent attempts (up to 10), accuracy by topic and last active time. Needs student practice. |
| `GET /api/admin/summary` | Admin only. Platform counts: students, attempts, correct and incorrect, active days in the last 7 days, objectives practised and total curriculum objectives. |
| `GET /api/admin/students?search=<text>` | Admin only. Searchable list of student profiles with level, pathway, attempts and last active time (up to 200). |
| `GET /api/admin/students/<uid>` | Admin only. One student's profile plus their summary (recent attempts and topic accuracy). |
| `PATCH /api/admin/students/<uid>/profile` | Admin only. Changes a student's level and pathway. Validates level and pathway rules. |

Unknown routes return `404`. CORS preflight (`OPTIONS`) returns `204`.

## 18. Agent work loop: Gopal, gpt1 and Buffy

Read `docs/gpt1/PROTOCOL.md` for the full rules. In short:

- Gopal sends `go` to gpt1 to start the open task. gpt1 does the work on a new branch from `main`, opens a pull request, and replaces `docs/gpt1/REPORT.md` in that branch with the report for that task (including the PR number). gpt1 does not merge and does not write the next task.
- Gopal sends `gpt1` to Buffy when gpt1 is done. Buffy reads `docs/gpt1/REPORT.md` in the pull request, checks the work against the report and the checks, fixes small problems, merges if good, deploys when code changed, and sets the task to done on the board.
- Buffy then writes the next task on the board and tells Gopal the word to send to gpt1.

The task board is `docs/AGENT_TASKS.md` (only Buffy sets tasks). The report file is `docs/gpt1/REPORT.md`. The work log is `docs/WORK_LOG.md` (newest entry at the top).

A pull request with no task: Freebuff decides whether to adopt it as a task, ask for changes, or close it, and says why in a pull request comment.

Each agent opens pull requests and commits under one GitHub account, named in the task.

## Safety rules

- S11. Anyone Gopal or a collaborator names may merge, whether a person or an agent. The required `CI gate` check stays on. Nobody may switch it off or bypass it to merge.
- S12. Whoever merges notes in the pull request which instruction from Gopal they acted on.
- S13. Freebuff checks every merge it did not make.
- S14. Changes to the deploy workflows, migrations, sign-in and safety checks are risky changes. Freebuff merges those, unless Gopal says otherwise for that specific pull request.
- S15. Each agent opens pull requests and commits under one GitHub account, named in its task.

## 19. Medhora: what is done, what is next and known gaps

Done (from `docs/AGENT_TASKS.md`):

- TASK-002: geometry question templates. Added templates for the 33 uncovered shape and geometry curriculum rows. All 288 curriculum rows now generate a checked question.
- TASK-003: student sign-in for Medhora. Google sign-in through Firebase, and the Worker checks the Firebase ID token on both practice endpoints. Tests cover missing, bad and good tokens.
- TASK-004: Medhora cover and home look. Built the cover and signed-in home to match the design, with real identity and honest empty states.
- TASK-005: admin dashboard and real student data. Added `GET /api/me/summary`, connected the student home to real saved data, and built `/admin` with admin role checks, student search and detail, and the level and pathway update.
- TASK-006: cover page rebuild. Rebuilt the signed-out cover page to follow the NovaStudy reference with true Medhora facts only.
- TASK-007: sign-up questions and topic-accurate practice. Added the first sign-in profile form (migration `0005_medhora_profiles.sql`, `GET` and `PUT /api/me/profile`), the coming soon page for parents and teachers, practice filtered by saved level and pathway, and topic-fit fixes such as Primary 6 Algebra solve-for-x questions.
- TASK-008: student app shell and home. Rebuilt the signed-in app to follow `docs/design/reference/medhora-student-app.md`, including the sidebar, top bar and views, with real data or honest coming soon states and subject and practice way set by the saved level, pathway and topic.

Next and known gaps:

- TASK-009 is open: points and daily streak from real saved practice answers, plus one flaky decimal question test in `medhora/tests/generator.test.ts`.
- Parent and teacher dashboards are not built yet. Those accounts see an honest coming soon page for now.
- Some measurement, angle and fraction question templates are still broad within their topic and need content review and refinement.
- Pilot risks that still apply: answer content and answer-side data are in the public Git history of this repository, and no real learner data until that history is cleaned or the repository is made private. Use synthetic data only.
- Some shell features (points, streak, chill corner, stories, pet shop, study circle, AI tutor) show honest coming soon or empty states until their backend and saved data exist.

## 20. Accounts and secrets (names only)

Never write a secret value in a file, commit, chat or log.

- Firebase: Medhora uses the same Firebase project as the P6 pilot. Config names: `FIREBASE_PROJECT_ID` and `FIREBASE_WEB_CONFIG` (Worker secret and repo secret).
- Database: Turso database `adaptive-p6-pilot`. Names: `TURSO_DATABASE_URL` (repo variable, also a Worker secret) and `TURSO_AUTH_TOKEN` (repo secret and Worker secret).
- Cloudflare: `CLOUDFLARE_API_TOKEN` repo secret.
- Demo admin account for showing data: `somanipoojasg@gmail.com`. Signing in does not grant admin access; the account must have an enabled `admin` role in the `users` table.
- Do not put server secrets in `VITE_*` variables. The browser reads only the public Firebase fields from `GET /api/config`.
