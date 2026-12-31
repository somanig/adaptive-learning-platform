# Making Working Apps — Singapore Primary Mathematics Adaptive Learning Platform

A child-centred adaptive learning platform, initially focused on Singapore Primary Mathematics. The app includes Student, Parent/Guardian, Content Reviewer and Administrator workspace foundations. Learner progress is inferred from observed evidence; the product does not use student self-ratings or a global intelligence score.

**Version 0.1.0-alpha.1 is a public source-only technical preview, not a hosted product or production launch.** Use synthetic data only. Do not onboard children or enter real learner information until the production gates are closed.

**New developer? Start with the [developer handover guide](docs/HANDOVER.md).**

## Live platform architecture

**Turso is the system of record for the live platform and all forward production work.** The Worker verifies Firebase Authentication identity tokens; Turso is authoritative for application roles, enrolment, question content, review decisions, releases and learner progress. Firebase/Firestore is not a parallel production data store. Architecture: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

- Restricted P6 service: [adaptive-p6-pilot](https://adaptive-p6-pilot.gksomani.workers.dev)
- Architecture decision: [ADR 0002 — Cloudflare Workers / D1](docs/ADR-0002-cloudflare-workers-d1-canonical-live-backend.md)
- Deployment and review guide: [Cloudflare P6 pilot notes](docs/CLOUDFLARE_P6_PILOT.md)

The repository contains these Cloudflare workflows:

- [Configuration Validation](.github/workflows/cloudflare-config-validation.yml): manual, non-deploying check of repository configuration, Cloudflare build and Wrangler dry-run packaging. It does not deploy, migrate D1, seed records or change billing.
- [Live Read-only Inspection](.github/workflows/cloudflare-live-readonly-inspection.yml): runs on `main` changes to Worker code, D1 migrations, Wrangler config and related sources. It records the deployed Worker version, D1 identity, migration history, table inventory and aggregate topic counts only. It never reads learner rows.
- [Production Deploy](.github/workflows/cloudflare-deploy.yml): manual only, with the protected GitHub Environment `production`. It deploys the reviewed `main` commit with a `DEPLOYMENT_BUILD_ID`, records the Worker version for that commit and runs read-only synthetic smoke tests. No push trigger exists.

Branch protection, the `production` environment and required approval settings can only be set by the repository owner. Follow [GitHub branch protection and environment guide](docs/GITHUB_BRANCH_PROTECTION_GUIDE.md).

## Current P6 content scope

- P6 catalogue: 14 Standard + 9 Foundation microtopics.
- Last documented runtime coverage: 8/14 Standard and 0/9 Foundation; remaining coverage must be verified against current repository artifacts and live D1 before release.
- Earlier tracked corpus counts are historical repository snapshots, not current live D1 counts or evidence of approval.
- P5 authoring and expansion remain paused while P6 is prioritised.
- Generated or draft questions are not approved content. Release requires the current digest and genuine independent reviewer decisions.

## Development

Prerequisites: **Bun 1.5.0** and Node.js 24. The current `bun.lock` uses the newer lockfile format; older Bun versions (for example 1.3.x) fail with `Unknown lockfile version` on `bun install --frozen-lockfile`. Check your version with `bun --version`. If needed, install Bun 1.5.0 into your home folder:

```bash
curl -fsSL https://bun.com/install | BUN_INSTALL="$HOME/.bun" bash -s "bun-v1.5.0"
"$HOME/.bun/bin/bun" --version
```

Then install and run:

```bash
bun install --frozen-lockfile
bun run dev
```

Local Cloudflare inspection needs the ignored `wrangler.local.jsonc` plus Cloudflare and Firebase values in your environment (see [Cloudflare P6 pilot notes](docs/CLOUDFLARE_P6_PILOT.md)). Do not commit them.

| Command | Purpose |
|---|---|
| `bun run dev` | Start the Node development server |
| `bun run build` | Build browser assets and Node server |
| `bun run start` | Run the built server |
| `bun run lint` | TypeScript typecheck |
| `bun run verify:fast` | Fast local check: lint, typecheck and unit tests (see [Development process and checks](docs/DEVELOPMENT_PROCESS.md)) |
| `bun run test` | Application verification suite |
| `bun run question-bank:validate-drafts` | Validate P5/P6-scope draft files |
| `bun run question-bank:validate-all-drafts` | Strict all-scope validation |
| `bun run question-bank:generate-p6` | Regenerate P6 runtime bank |

## Question-bank security and review

- Student delivery uses a server-filtered public projection and fail-closed eligibility.
- Answer evaluation is authoritative and server-side; student responses must not receive canonical answers, accepted equivalents, evaluator specifications or reviewer-only material.
- Public source repository contents are inspectable. Do not rely on source secrecy for high-stakes assessment.
- Internal difficulty remains server-side; student-facing labels are Basic, Medium and Expert.
- Every current question requires independent review in curriculum alignment, mathematical correctness and hint safety by two distinct reviewers in each area before topic release.
- Account approval is distinct from question-content approval. No batch action may manufacture reviewer decisions.
- See [Question Bank Runtime Layout](docs/QUESTION_BANK_RUNTIME_LAYOUT.md) and [P6 collaborative review](docs/P6_COLLABORATIVE_REVIEW.md).

## Production and child-safety status

**NO-GO for real learner data and unrestricted onboarding.** PR #105 adds safe configuration validation and its exact-head Cloud CI passed, but neither result proves that the manual configuration workflow has run, that the live D1 migration is applied, or that a Worker deployment is current.

Remaining release gates include:
1. Verify the live Worker revision, D1 binding, migration history and current topic-release state.
2. Back up D1 and verify recovery before applying migration 0003; then verify schema and review-row preservation.
3. Deploy the reviewed Worker revision and complete synthetic end-to-end smoke tests.
4. Complete P6 Standard and Foundation content, human review and topic release.
5. Verify guardian-child linkage, consent, role boundaries, cross-account isolation, privacy, retention and deletion.
6. Complete rate limiting, monitoring/alerts, backup/restore, rollback, accessibility and incident response.
7. Complete a controlled synthetic release/withdrawal proof before any real learner onboarding.

See [P6 Production Readiness Execution](docs/P6_PRODUCTION_READINESS_EXECUTION.md), [P6 production checkpoint](docs/P6_PRODUCTION_READINESS_CHECKPOINT_2026-12-30.md), [Production Release Runbook](docs/PRODUCTION_RELEASE_READINESS_2026-12-29.md) and [Alpha Release Acceptance](docs/RELEASE_0.1.0-alpha.1.md).

## Content and endorsement

Question content is original platform content unless explicitly attributed otherwise. It is not represented as MOE-authored, MOE-approved or MOE-endorsed. Verify syllabus mapping and content quality before educational use.

## Licence

No licence is included in this alpha. Public visibility on GitHub does not by itself grant permission to reuse, modify or redistribute the code or content.
