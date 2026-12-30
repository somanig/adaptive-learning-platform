# Development setup

This guide helps a new developer install the tools and run the project on a laptop.

Read [Developer handover](HANDOVER.md) first. Also read [Development process and checks](DEVELOPMENT_PROCESS.md).

This guide does not cover live production steps. For deploy, migration, inspection and rollback steps, use the [Operations runbook](OPERATIONS_RUNBOOK.md) and [Developer handover](HANDOVER.md).

Use synthetic data only. Do not enter real learner data.

## 1. Install the tools

You need:

- **Bun 1.5.0**. Older Bun versions fail on the lockfile.
- **Node.js 24**.
- **Git**.

Check your versions:

```bash
bun --version
node --version
git --version
```

If you need Bun 1.5.0, install it into your home folder:

```bash
curl -fsSL https://bun.com/install | BUN_INSTALL="$HOME/.bun" bash -s "bun-v1.5.0"
"$HOME/.bun/bin/bun" --version
```

Then get the code and install the locked dependencies:

```bash
git clone https://github.com/somanig/adaptive-learning-platform.git
cd adaptive-learning-platform
bun install --frozen-lockfile
```

Do not work on `main`. Make a branch for each change:

```bash
git switch -c docs/my-change
```

Open a pull request to `main` when your change is ready. Wait for the `CI gate` check to pass before merge.

## 2. Run the app locally

The local development server is a Node.js and Express server. It serves the React front end from `src/`.

Start it with:

```bash
bun run dev
```

Open `http://localhost:3000`.

The local server needs some setup for sign-in:

1. Copy `.env.example` to `.env` in the repository root. `.env` is ignored by Git. Never commit it.
2. Turn on Google sign-in and add `localhost` to the authorised domains in the Firebase project. See [Firebase setup for local development](firebase-local-setup.md).
3. Give the server Firebase Admin access. The recommended way is Google Application Default Credentials. See [Firebase setup for local development](firebase-local-setup.md).

Then check `http://localhost:3000/api/health`. It should report that Firebase Admin is configured.

To run the built app, use:

```bash
bun run build
bun run start
```

`bun run build` builds the browser app into `dist/` and the Node server into `server.js`.

## 3. Run the fast checks

Run the fast local check before you push:

```bash
bun run verify:fast
```

It runs these steps:

1. `bun run lint`: TypeScript type check.
2. `bun run typecheck`: the same TypeScript type check.
3. `bun run test:unit`: the application verification suite and the unit test files.

Other useful checks:

| Command | Purpose |
|---|---|
| `bun run test` | Application verification suite only |
| `bun run build` | Build the browser app and Node server |
| `bunx tsx --test tests/*.test.ts` | Run all TypeScript test files |
| `bunx playwright test --config=playwright.config.mjs` | Run the browser smoke tests |
| `bun run question-bank:validate-drafts` | Validate P5 and P6 draft batches |

The browser tests need Chromium. Install it once with `bunx playwright install chromium`.

Before you push a risky change, run the full local checks in [Development process and checks](DEVELOPMENT_PROCESS.md):

```bash
bun run lint
bun run test
bun run build
bunx tsx --test tests/*.test.ts
bun run question-bank:validate-drafts
```

Cloud CI picks a check tier from the files you change. Docs changes run a link check. Code changes run type check and unit tests. Risky changes run the full job, including browser tests. The required check on `main` is `CI gate`. See [Development process and checks](DEVELOPMENT_PROCESS.md) for the tier rules.

## 4. Build the Cloudflare Worker

The live backend is a Cloudflare Worker. Its code is in `cloudflare/`. The Worker browser UI is in `cloudflare/web/`.

Build the Worker bundle with:

```bash
bun run cf:build
```

This builds the Worker UI into the ignored `cloudflare-dist/` folder.

Check the Worker bundle without deploying it:

```bash
bun run cf:build
bunx wrangler deploy --dry-run --outdir .cloudflare/worker-build
```

The tracked `wrangler.jsonc` uses a placeholder database ID. Keep it as a placeholder. Do not change it to a live value.

Do not run `wrangler deploy` from your laptop. Do not run live commands. Live deploy, migration, inspection and rollback steps are in the [Operations runbook](OPERATIONS_RUNBOOK.md) and [Developer handover](HANDOVER.md).

## 5. What each repository folder holds

| Folder or file | What it holds |
|---|---|
| `cloudflare/` | The Cloudflare Worker API, review and release logic, the Worker browser UI and the ordered D1 migrations. |
| `src/` | The main React front end. |
| `server/` | The local Node.js API, routes, services, middleware and server data. |
| `content/` | Draft question batches and reports. |
| `scripts/` | Build, validation, inspection, migration, repair and deployment scripts. |
| `tests/` | Automated tests, browser tests and the verification suite. Test data is synthetic only. |
| `docs/` | Guides, runbooks, decisions and readiness records. |
| `public/` | Static assets for the main front end. |
| `.github/workflows/` | CI and the governed Cloudflare workflows. |
| `package.json` | Scripts and dependency versions. |
| `bun.lock` | Locked dependency versions. |
| `server.ts` | Entry point for the local Node.js server. |
| `wrangler.jsonc` | Worker name, asset settings, D1 binding and rate limits, with a placeholder database ID. |
| `playwright.config.mjs` | Settings for the browser tests. |
| `.env.example` | Names of the local server settings. It has no secret values. |

## 6. Rules to keep

- Use synthetic data only.
- Do not commit secrets or secret values.
- Every change goes through a pull request.
- The `CI gate` check must pass on the exact head commit before merge.
- Do not weaken a check or remove a test to make CI faster.
- Do not run migrations or deploys by hand.

Read the full list in [Developer handover](HANDOVER.md), section 14.

## 7. Where to go next

- [Developer handover](HANDOVER.md): product, stack, environment variables, sign-in, deploy, database changes and open items.
- [Development process and checks](DEVELOPMENT_PROCESS.md): change tiers, CI rules and measured run times.
- [Operations runbook](OPERATIONS_RUNBOOK.md): health checks, rollback and topic withdrawal for the live pilot.
- [Firebase setup for local development](firebase-local-setup.md): local sign-in and Admin access.
- [Cloudflare P6 pilot notes](CLOUDFLARE_P6_PILOT.md): the live Workers and D1 setup.
- [Content review and release](CONTENT_REVIEW_AND_RELEASE.md): how a topic is reviewed and released.
- [Question bank runtime layout](QUESTION_BANK_RUNTIME_LAYOUT.md): how question data is stored.
- [Architecture decisions](ARCHITECTURE_DECISIONS.md): why the project is built this way.
