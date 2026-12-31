# Developer handover

This guide helps the next developer start work on the Adaptive Learning Platform. Read it before you change code, data or workflows.

## 1. What the product is

The product is an adaptive learning platform for Singapore Primary Mathematics, Primary 1 to Primary 6 (P1 to P6).

Students practise mathematics questions at their own level. The system gives questions and feedback.

A topic is visible to students only after content review and release. A topic is released only when the release gate passes. No topic is released by the seed.

The live service today is the P6 pilot Worker. It is a small, governed release. Use synthetic data only. Do not onboard real children or enter real learner data until the open items in section 12 are closed.

## 2. Stack and folder layout

Stack:

- TypeScript for the server, Worker, scripts and tests.
- React and Vite for the browser app.
- Node.js and Express for the local development server.
- Cloudflare Workers for the live backend.
- Cloudflare D1 for the live database. D1 is the system of record.
- Firebase Authentication for sign-in only. Firebase is not the live application database.
- Bun 1.5.0 and Node.js 24 for local tools and CI.

Folders:

- `cloudflare/worker.ts` — the live Worker. It serves the API and checks sign-in tokens.
- `cloudflare/reviewRelease.ts` — the release gate and release/withdraw logic.
- `cloudflare/web/` — the Cloudflare pilot browser UI, including the reviewer and admin panel.
- `cloudflare/migrations/` — ordered D1 SQL migration files.
- `src/` — the main React front end.
- `server/` — the local Node API, routes, services and middleware.
- `content/` — draft question batches and reports.
- `scripts/` — build, validation, inspection, migration and deployment scripts.
- `tests/` — automated tests. Test data is synthetic only.
- `docs/` — runbooks, decisions, readiness records and this guide.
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
| `bun run cf:config` | Create the ignored `wrangler.local.jsonc` from environment values |
| `bun run cf:inspect` | Read-only live D1 and Worker inspection |
| `bun run cf:build` then `bunx wrangler deploy --dry-run --outdir .cloudflare/worker-build` | Check the Worker bundle without deploying |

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

Local Node development variables (in the ignored `.env`, names only):

- `FIREBASE_PROJECT_ID`, `FIREBASE_DATABASE_ID`, `FIREBASE_USE_ADC`, `BOOTSTRAP_ADMIN_EMAIL`, `GOOGLE_APPLICATION_CREDENTIALS`.

Front end build variables use the `VITE_` prefix. CI supplies public placeholder values for local builds. Do not put server secrets in `VITE_` variables.

## 5. Sign-in and authorisation

Firebase Authentication handles sign-in only. The browser gets a Firebase ID token. The Worker verifies that token on every protected request. The Worker then reads the user row from D1 and checks that the account is enabled and has the right role.

Roles in D1 `users` are `student`, `guardian`, `reviewer` and `admin`.

- The first administrator is claimed once from the private `bootstrap_admin` table. Never commit that email.
- Other verified users request access. An administrator approves or denies the request and picks a role.
- A disabled user row blocks access on the next request. This is the fast way to revoke access.
- Each guardian endpoint checks the guardian-child link in D1. A different family gets `404`.
- Reviewer and admin routes check the D1 role on the server. A reviewer cannot release or withdraw a topic.
- D1 is authoritative for roles, enrolment, content, review, release, attempts and progress.

## 6. Live environment facts

As checked on 30 December 2026:

- Worker name: `adaptive-p6-pilot`.
- Live URL: https://adaptive-p6-pilot.gksomani.workers.dev
- D1 database name: `adaptive-p6-pilot`.
- D1 database UUID: `461b53d6-5c16-416f-befe-2c415d845cf7`.
- D1 location: APAC.
- Topics: 23.
- Questions: 8,800.
- Released topics: 0 at the last documented inspection. Check the live state with the read-only inspection workflow before you rely on this number.
- Cloudflare plan: Workers Free. Confirm this in the dashboard before deploy.
- Time Travel backups are on. Retention is 7 days on Free and 30 days on Paid.

The tracked `wrangler.jsonc` keeps a placeholder database UUID. Workflows create the ignored `wrangler.local.jsonc` from the repository secrets and variables. Do not edit the placeholder to a live value.

## 7. Database changes

All schema changes go in `cloudflare/migrations/` as ordered, numbered SQL files. Never edit a migration that has already been applied live. Add a new migration file instead.

Apply migrations only through the governed live workflow `.github/workflows/cloudflare-phase2-controlled-live.yml`. Do not run migrations by hand with `wrangler` from a laptop, scripts, seeds or ad-hoc SQL.

The workflow does these steps:

1. Checks the confirmation text exactly.
2. Captures a Time Travel restore point.
3. Runs a non-production restore drill. It creates a temporary drill database, imports a live export, compares every aggregate count, and deletes the drill database.
4. Checks the pending migration set. It stops if the set is not the expected set.
5. Records SHA-256 checksums of the pending migration files.
6. Applies the pending migrations once, in order, with Wrangler D1 migrations.
7. Verifies table names, triggers, schema columns, row counts and `d1_migrations` records.
8. Uploads aggregate evidence as a workflow artifact.

Never re-apply a migration already recorded in `d1_migrations` live, such as `0001_init.sql`, `0002_enrollment.sql`, `0003_independent_reviewers.sql`, `0003_admin_profile.sql`, `0004_guardian_children.sql`, `0005_guardian_consent.sql`, `0006_guardian_deletion.sql`, `0010_question_signoffs.sql` or `0011_release_audit.sql`.

Known reconciliation item: `0003_admin_profile.sql` is recorded in live `d1_migrations` but has no matching file in `cloudflare/migrations/`. Reconcile this before you squash or rebuild the migration history.

## 8. How to deploy

Production deploy is manual only. There is no push trigger.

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

Backup and restore use Cloudflare D1 Time Travel and SQL exports.

- Restore points: the governed workflow checks Time Travel and records that a restore point exists before any change. It does not store the bookmark in the repository.
- Restore drill: the governed workflow proves recovery on a separate temporary D1 database and deletes it after verification. Refer to `docs/PHASE1_PHASE2_COMPLETION_2026-12-30.md` for the recorded drill result.
- Production restore: only the repository owner authorises a restore. Use the Cloudflare dashboard or Wrangler Time Travel restore with a verified bookmark. Take a fresh restore point before any rollback that writes data.
- Worker rollback: Cloudflare keeps Worker versions. Use the documented dry-run-first script and steps in [Operations runbook](OPERATIONS_RUNBOOK.md), or redeploy an earlier reviewed `main` commit through the governed workflow.
- Topic release undo: withdraw the topic in the admin panel or with the safe script in [Operations runbook](OPERATIONS_RUNBOOK.md). Withdrawal keeps learner evidence (`attempts` and `progress`) and writes a `release_audit` row.
- Rollback decision: if smoke tests fail or errors rise, stop release work. The owner decides whether to roll back the Worker, restore D1, or both.
- RPO is bounded by the Time Travel retention window. The recorded drill took about 45 seconds for export, import, verification and cleanup.

Never restore over the live database without a verified restore point and owner approval.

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
- D1 maintenance: restore drill, ordered migration workflow, checksums and aggregate verification evidence.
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

The live database moved from Cloudflare D1 to Turso. The Cloudflare Worker still hosts the site and API. The Worker reads Turso through `cloudflare/database.ts` using `env.TURSO_DATABASE_URL` and `env.TURSO_AUTH_TOKEN`. There is no D1 binding in `wrangler.jsonc`.

- Turso URL: `libsql://adaptive-p6-pilot-gksomani.aws-ap-southeast-1.turso.io` (repo variable `TURSO_DATABASE_URL`).
- Auth token: repo secret `TURSO_AUTH_TOKEN`, also set as the Worker secret `TURSO_AUTH_TOKEN` during deploy.
- Schema and migrations: apply all files in `cloudflare/migrations` in order with `bunx tsx scripts/tursoMigrations.ts` (module `scripts/tursoMigrations.ts`). The runner tracks applied files in `schema_migrations` and is idempotent. Migration `0020_ops_monitoring.sql` is included.

Data move: run `.github/workflows/cloudflare-turso-data-move.yml` manually with confirmation `MOVE_LIVE_DATA_TO_TURSO`. It reads D1 with SELECT only, creates the schema in Turso, copies every table in foreign-key-safe order, and verifies per-table row counts. It never deletes Turso rows without saying so loudly.

Rollback to the previous Worker version: use the safe rollback script in the operations runbook. A Worker rollback changes only code, not Turso data.
