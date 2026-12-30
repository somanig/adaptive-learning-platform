# Development process and checks

This document explains how Cloud CI chooses checks for a pull request. The goal is simple: a small change finishes in minutes, and a risky change still gets every check.

## 1. Change tiers

Cloud CI has four tiers. The `Classify change tier` job reads the changed file paths and picks one tier for the pull request. The author does not pick a label.

| Tier | When it applies | Checks that run | Target time |
|---|---|---|---|
| Docs | Every changed file is Markdown (`*.md`, `*.mdx`) or a documentation image under `docs/`. | Relative Markdown link check on the changed files. No dependency install, no browser test, no production build. | Under 1 minute |
| Small | Up to 5 changed files, and no risky path matches. | `bun run verify:fast`: lint, TypeScript typecheck, application verification suite and unit tests. Bun dependencies are cached with a key from `bun.lock`. | Under 3 minutes |
| Normal | More than 5 changed files, and no risky path matches. | `bun run verify:fast`, production build, and the built-bundle security tests that need the build output. | About 3 to 5 minutes |
| Risky | Any risky path matches. This includes pushes to `main` and manual runs. | The full existing job: lockfile install, P6 artifact regeneration and check, typecheck, application verification, production build, all TypeScript test suites, Cloudflare build and Wrangler dry-run, browser smoke tests, Firestore rules emulator tests, draft audit and draft validation. | Full run time |

The path filters live in `scripts/classifyCiChange.mjs` instead of workflow `paths:` filters. This is on purpose: the required check must report a result on every pull request, including docs-only pull requests.

## 2. How a developer knows the tier

Check the files in your branch against these rules:

- **Docs:** only Markdown files or documentation images.
- **Small:** 5 or fewer changed files, and none of the risky paths below.
- **Normal:** more than 5 changed files, and none of the risky paths below.
- **Risky:** at least one changed file matches a risky path.

Risky paths include:

- `cloudflare/migrations/**` and any `*.sql` file;
- `cloudflare/**` (Worker API surface, Cloudflare bundle, review and release code);
- `tests/browser/**` (browser accessibility checks and signed-in end-to-end tests);
- sign-in, auth, session, token, identity, guardian and consent files, including `firebase*`, `firestore.rules` and auth middleware;
- `.github/workflows/**` and `.github/rulesets/**`;
- deployment or live-maintenance scripts, `wrangler*.json*`, and the CI helper scripts;
- dependencies and build configuration: `package.json`, `bun.lock`, `package-lock.json`, `bunfig.toml`, `tsconfig.json`, `vite.config.ts` and `playwright.config.mjs`.

If you are not sure, assume the change is risky. The classifier does not have a manual override. A risky path always runs the full job.

## 3. Run the fast check locally

Use Bun 1.5.0 and Node.js 24. Install dependencies once:

```bash
bun install --frozen-lockfile
```

Then run:

```bash
bun run verify:fast
```

Accessibility and signed-in browser end-to-end checks run in the risky tier with the existing Playwright smoke path. They do not run in the small or normal tiers, so those tiers stay fast.

`verify:fast` runs only these checks:

1. `bun run lint` (`tsc --noEmit`);
2. `bun run typecheck` (`tsc --noEmit`);
3. `bun run test:unit` — the application verification suite (`tests/runVerification.ts`) and all `tests/*.test.ts` files.

The small tier skips two tests that need the production build output: `3. built client bundle (dist/) ...` in `tests/phase21SecurityIsolation.test.ts` and `generated P6 question-bank records are absent from production browser assets` in `tests/p6ProductionReadiness.test.ts`. The normal and risky tiers run both test files after `bun run build`. So no test or coverage is removed from the full checks.

Before you push a risky change, also run the full local checks from `AGENTS.md`:

```bash
bun run lint
bun run test
bun run build
bunx tsx --test tests/*.test.ts
bun run question-bank:validate-drafts
```

## 4. Required check and branch protection

The required status check for `main` is **`CI gate`**.

`CI gate` is a small job that always reports on every pull request. It passes only when the job for the selected tier passes:

- Docs tier: `Docs checks` passed.
- Small tier: `Small change checks` passed (includes lint, typecheck and unit tests).
- Normal tier: `Normal change checks` passed (includes lint, typecheck, unit tests and production build).
- Risky tier: the existing full job `Typecheck, verification, browser smoke tests and production build` passed.

The `CI gate` job fails if the classifier fails or returns an unknown tier. A risky change cannot skip the full job. Pull requests to `main` still require the gate on the exact head commit. The `Protect main` ruleset still blocks force pushes and branch deletion.

The deploy workflow still checks that the full job passed on the exact `main` commit before it deploys. Pushes to `main` always use the risky tier, so the full job runs there too.

## 5. Measured wall clock times

The numbers below are real GitHub Actions wall clock times (UTC) from run metadata. "Before" is the old single heavy job. "After" is the new per-job times from pull request runs with the tiered workflow.

### Before

| Run | Job | Started | Completed | Wall clock |
|---|---|---|---|---|
| [Cloud CI #52724634047](https://github.com/somanig/adaptive-learning-platform/actions/runs/52724634047) | `Typecheck, verification, browser smoke tests and production build` (single job for every pull request) | 09:49:15Z | 09:54:07Z | **4 min 52 s** (292 s) |

The workflow run itself was 4 min 55 s (09:49:12Z to 09:54:07Z). That run was on `main` commit `5807ad3df27983c3b84194a5cfa06b5685d08db4` on 30 December 2026.

### After

All after runs are pull request runs on 30 December 2026 with the tiered workflow at `main` commit `6b8863c3958a0bf7306a958e718c72f84777ff46` (or its immediate parent on the feature branch).

| Tier | Run | Classify | Main tier job | `CI gate` | Whole run |
|---|---|---|---|---|---|
| Docs | [Cloud CI #52734042844](https://github.com/somanig/adaptive-learning-platform/actions/runs/52734042844) | 12 s (10:47:53Z to 10:48:05Z) | `Docs checks` 8 s (10:48:08Z to 10:48:16Z) | 3 s (10:48:19Z to 10:48:22Z) | **33 s** (10:47:49Z to 10:48:22Z) |
| Small | [Cloud CI #52734041758](https://github.com/somanig/adaptive-learning-platform/actions/runs/52734041758) | 11 s (10:47:52Z to 10:48:03Z) | `Small change checks` 44 s (10:48:06Z to 10:48:50Z) | 5 s (10:48:53Z to 10:48:58Z) | **1 min 10 s** (10:47:49Z to 10:48:59Z) |
| Normal | [Cloud CI #52734043763](https://github.com/somanig/adaptive-learning-platform/actions/runs/52734043763) | 18 s (10:47:54Z to 10:48:12Z) | `Normal change checks` 41 s (10:48:14Z to 10:48:55Z) | 3 s (10:48:58Z to 10:49:01Z) | **1 min 11 s** (10:47:50Z to 10:49:01Z) |
| Risky | [Cloud CI #52733090128](https://github.com/somanig/adaptive-learning-platform/actions/runs/52733090128) | 13 s (10:41:56Z to 10:42:09Z) | Full existing job 2 min 38 s (10:42:12Z to 10:44:50Z) | 3 s (10:44:53Z to 10:44:56Z) | **3 min 4 s** (10:41:52Z to 10:44:56Z) |

The docs, small and normal runs used temporary pull requests that were closed without merging. The full job steps for the risky tier are unchanged; that run was faster than the earlier baseline, which may be ordinary runner timing. The docs and small tiers met their targets: docs under 1 minute, small under 3 minutes.

## 6. Rules that keep the tiers safe

- Do not weaken, skip or delete an existing test to make the small tier faster. The full job keeps every check.
- Do not add a bypass that lets a risky change skip the full job.
- Changes to `.github/workflows/**`, `scripts/classifyCiChange.mjs` and branch protection settings are risky by design, so they run the full job.
- Use synthetic data only. Do not touch live data, deploy, or use Cloudflare credentials for normal development checks.
- Go through a pull request to `main`. Wait for `CI gate` to pass on the exact head commit before merge.

## 7. Auto-merge for docs and small changes

Docs and small tier pull requests use GitHub auto-merge with squash. GitHub merges the pull request as soon as `CI gate` passes on the head commit. No one has to watch the checks and click merge.

The full check still runs on `main` after the merge. Normal and risky changes are merged by a person after review. Auto-merge never skips a check; it only removes the wait between a green gate and the merge.
