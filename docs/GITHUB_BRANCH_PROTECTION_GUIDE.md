# GitHub branch protection and production environment guide

This document lists the repository settings that only the repository owner can set.
A file in the repository cannot enforce them. The current state is **not verified**:
the rulesets API returned an empty list, and reading classic branch protection failed
with HTTP 403 for the connected integration. Do not treat `main` as protected until
the owner confirms these settings in the GitHub repository.

## 1. Ruleset for `main`

A reference ruleset is in [`.github/rulesets/main-branch-protection.json`](../.github/rulesets/main-branch-protection.json).
It sets these rules for `refs/heads/main`:

- require a pull request before merging, with one approval and conversation resolution;
- require the Cloud CI status check `Typecheck, verification, browser smoke tests and production build`, and require the branch to be up to date with `main`;
- block force-pushes (`non_fast_forward`);
- block branch deletion.

### Option A — GitHub settings UI

1. Open **Settings → Rules → Rulesets → New ruleset → Import a ruleset**.
2. Select `.github/rulesets/main-branch-protection.json`.
3. Set the enforcement status to **Active**, then create the ruleset.
4. Open a test pull request and confirm that a failing or missing Cloud CI check blocks merging.

If the repository does not show **Import a ruleset**, create the ruleset manually with
the same rules: **New branch ruleset**, target `main`, and add **Restrict deletions**,
**Block force pushes**, **Require a pull request before merging** (require approvals,
dismiss stale approvals, require conversation resolution) and **Require status checks
to pass** (add `Typecheck, verification, browser smoke tests and production build`
and set **Require branches to be up to date**).

### Option B — GitHub API

Use an authenticated administrator token. This changes repository settings.

```bash
gh api --method POST repos/somanig/adaptive-learning-platform/rulesets \
  --input .github/rulesets/main-branch-protection.json
```

## 2. Protected `production` GitHub Environment

The manual deploy workflow [`.github/workflows/cloudflare-deploy.yml`](../.github/workflows/cloudflare-deploy.yml)
uses the environment named `production`. The deploy job stays blocked until a
required reviewer approves it.

1. Open **Settings → Environments → New environment** and name it `production`.
2. Enable **Required reviewers** and add the repository owner (or the approval group).
3. Under **Deployment branches and tags**, select **Selected branches and tags** and add the rule `main` only.
4. Keep deployment secrets limited to this environment if they are rotated separately from repository secrets.

The workflow has only a `workflow_dispatch` trigger. It does not deploy on push.
It runs only from `main`, checks that Cloud CI passed on the exact commit, builds the
Worker with `DEPLOYMENT_BUILD_ID` set to the commit SHA, deploys with `--tag commit-<sha>`,
records the deployed Worker version in the run summary and artifact, and runs read-only
synthetic smoke tests against `/api/config`, `/api/me` and `/api/topics`.

## 3. Configuration already configured in the repository

The read-only inspection workflow uses these repository secrets and variables.
No secret value is stored in the repository; do not add one.

| Type | Name | Purpose |
|---|---|---|
| Secret | `CLOUDFLARE_API_TOKEN` | Cloudflare API access for D1 and Worker inspection/deploy |
| Secret | `FIREBASE_WEB_CONFIG` | Public Firebase web configuration JSON |
| Variable | `CF_ACCOUNT_ID` | Cloudflare account ID |
| Variable | `CF_D1_DATABASE_ID` | Live D1 database ID |
| Variable | `CF_FREE_PLAN_CONFIRMED` | Confirms the account remains on the Workers Free plan |
| Variable | `FIREBASE_PROJECT_ID` | Identity project ID |

The tracked `wrangler.jsonc` keeps the zero UUID placeholder. The workflows create the
ignored `wrangler.local.jsonc` from these values at run time.

## 4. Open owner checks

- Confirm the three rate-limit namespace IDs in `wrangler.jsonc` (`9026123001`,
  `9026123002`, `9026123003`) are unique across the whole Cloudflare account.
- Apply the ruleset and the `production` environment, then record the evidence in the
  production readiness master gate document.
- Do not approve a production deploy until a verified D1 restore point and a
  non-production restore drill are complete, and migration `0003_independent_reviewers.sql`
  is applied and verified.
