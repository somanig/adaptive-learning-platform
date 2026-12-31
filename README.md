# Adaptive Learning Platform

**Turso is the system of record for the live platform and all forward production work.** The Worker verifies Firebase Authentication identity tokens; Turso is authoritative for application roles, enrolment, question content, review decisions, releases and learner progress. Firebase/Firestore is not a parallel production data store. Architecture: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

This repository contains an adaptive learning platform for Singapore Primary Mathematics, Primary 1 to Primary 6 (P1 to P6). Students practise maths questions at their own level. The system gives questions and feedback.

A topic is visible to students only after content review and release. A topic is released only when the release gate passes. No topic is released by the seed.

This repository has two live web apps:

- The old P6 pilot at https://adaptive-p6-pilot.gksomani.workers.dev (Worker `adaptive-p6-pilot`). It is a small, governed release.
- Medhora at https://medhora.gksomani.workers.dev (Worker `medhora`). Medhora is the product the team works on now.

Use synthetic data only. Do not onboard real children or enter real learner data until the open items in section 12 of `docs/HANDOVER.md` are closed.

## Stack

- TypeScript for the server, Worker, scripts and tests.
- React and Vite for the browser app.
- Node.js and Express for the local development server.
- Cloudflare Workers for the live backend.
- Turso (libSQL) for the live database. Turso is the system of record.
- Firebase Authentication for sign-in only. Firebase is not the live application database.
- Bun 1.5.0 and Node.js 24 for local tools and CI.

## Folders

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
- `medhora/` — the Medhora app, the product the team works on now. It has a React app built with Vite, a Cloudflare Worker in `medhora/worker/`, curriculum data in `medhora/data/`, SQL migrations in `medhora/migrations/`, scripts in `medhora/scripts/`, tests in `medhora/tests/`, and the question generator in `medhora/shared/questionGenerator.ts`. See section 16 of `docs/HANDOVER.md`.
- `.github/workflows/` — CI, read-only inspection, controlled live maintenance and production deploy workflows.

## Run it locally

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

## Environment variables and repository secrets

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

## Sign-in and authorisation

Firebase Authentication handles sign-in only. The browser gets a Firebase ID token. The Worker verifies that token on every protected request. The Worker then reads the user row from Turso and checks that the account is enabled and has the right role.

Roles in the Turso `users` table are `student`, `guardian`, `reviewer` and `admin`. The Medhora onboarding profile adds a separate `medhora_profiles` table with persona `student`, `parent` or `teacher`.

- The first administrator is claimed once from the private `bootstrap_admin` table. Never commit that email.
- Other verified users request access. An administrator approves or denies the request and picks a role.
- A disabled user row blocks access on the next request.
- Each guardian endpoint checks the guardian-child link in Turso. A different family gets `404`.
- Reviewer and admin routes check the role in Turso on the server. A reviewer cannot release or withdraw a topic.
- Turso is authoritative for roles, enrolment, content, review, release, attempts and progress.

## Deployment

Production deploy is manual only. There is no push trigger.

1. Merge the pull request to `main` after `CI gate` passes on the exact head commit.
2. Wait for Cloud CI on the merged `main` commit to pass. Pushes to `main` always run the full checks.
3. Dispatch `.github/workflows/cloudflare-deploy.yml` on `main` with an `approval_reference` input. Example: `owner-approved-go-live-2026-12-30`.
4. The GitHub Environment `production` holds the run for owner approval. Only the repository owner can approve it.
5. After approval, the workflow checks that Cloud CI passed on the exact checked-out commit.
6. The workflow builds with `DEPLOYMENT_BUILD_ID` set to the checked-out commit SHA, deploys the Worker with tag `commit-<sha>`, records the Worker version, and uploads a deployment record artifact.
7. The smoke test runs read-only requests.

Do not run `wrangler deploy` from a workspace. Do not dispatch the workflow in a retry loop. Dispatch once and wait.

Medhora has its own deploy workflow: `.github/workflows/medhora-deploy.yml` (name `Medhora Production Deploy`). It applies Medhora migrations, imports curriculum data, builds the React app, sets Worker secrets and deploys Worker `medhora`.

## Checks

Cloud CI uses risk-based tiers: docs only, small code, normal code and risky. The tier is picked from the changed paths. Read [Development process and checks](docs/DEVELOPMENT_PROCESS.md) for the tier rules, the risky path list, the local `bun run verify:fast` command and the measured run times.

The required status check on `main` is `CI gate`. It passes only when the required job for the selected tier passes.

## More documentation

- `docs/HANDOVER.md` — full handover guide, including live environment facts, database, deploy, backup and restore, review and release, and the Medhora run and API reference.
- `docs/OPERATIONS_RUNBOOK.md` — day-to-day operations.
- `docs/BACKUP_AND_RESTORE.md` — backup and restore drill for the live database.
- `docs/DEVELOPMENT_PROCESS.md` — CI tiers and checks.
- `docs/CONTENT_REVIEW_AND_RELEASE.md` — content review and release.
- `docs/GUARDIAN_CONSENT_EXPORT_DELETION.md` — guardian, consent, export and deletion.
- `docs/PHASE1_PHASE2_COMPLETION_2026-12-30.md` — phase completion record.
- Legal and safeguarding: `docs/TERMS_OF_USE.md`, `docs/PRIVACY_NOTICE.md` and `docs/INCIDENT_AND_SAFEGUARDING_RUNBOOK.md`.
- Architecture: `docs/ARCHITECTURE.md`.

