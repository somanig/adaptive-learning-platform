# Main branch reconciliation and pull readiness — 30 December 2026

**Repository:** `somanig/adaptive-learning-platform`  
**Canonical branch:** `main`  
**Main commit at audit:** `d09e123256c528e190f394c4f3f0d560761d0167` (PR #109 squash merge)  
**Purpose:** establish one reproducible source of truth for every development location and prevent code being stranded on old branches.

## Executive status

- PRs #103–#109 are merged into `main`; PR #109 was merged only after its exact-head Cloud CI passed.
- PR #109 merge commit: `d09e123256c528e190f394c4f3f0d560761d0167`.
- PR #109 exact-head Cloud CI: [run #52643923205 — success](https://github.com/somanig/adaptive-learning-platform/actions/runs/52643923205).
- The post-merge main Cloud CI [run #52644729609](https://github.com/somanig/adaptive-learning-platform/actions/runs/52644729609) was still running at the time of this audit. Core typecheck, app verification, build, TypeScript tests and Cloudflare Worker build had passed; desktop/mobile browser smoke tests and later validation stages were still running. Do not record this run as passed until its final conclusion is success.
- The automatic read-only live Cloudflare inspection [run #52644729721](https://github.com/somanig/adaptive-learning-platform/actions/runs/52644729721) completed successfully.
- One pull request remains open: [PR #92](https://github.com/somanig/adaptive-learning-platform/pull/92). It is not safe to merge unchanged because its generator/validator still uses 20 questions per purpose per level (800 per topic), conflicting with the product target of 10–20 questions per topic per level overall. It must be corrected, tested and merged before claiming all intended P6 generator code is on main.
- The repository has 48 non-main branches. Many are old, heavily diverged snapshots. A branch being ahead in Git commit-graph terms does not prove that its file changes are absent from main: several historical PRs were squash-merged, so ancestry differs. Do not merge old branches wholesale or force-push them over main. Review any genuinely unique implementation by file/content and port only the needed change through a fresh PR.

## Verified live Cloudflare facts (read-only)

Inspection was run against the configured account and D1 target from the GitHub Actions environment. It made no deployment, migration, seed, release or learner-row query.

- D1 database name: `adaptive-p6-pilot`.
- D1 UUID matched the configured repository variable: `461b53d6-5c16-416f-befe-2c415d845cf7`.
- Cloudflare reported 12 tables and a database size of 51,605,504 bytes. The database is not an empty newly-created database; treat its contents as existing data and protect them.
- The latest listed Worker deployment was deployment `a0819ca4-3e4c-45b4-9fdc-1479543c2975`, version `53785420-06a0-4485-abca-dd10bac8ff9c`, serving 100%, created 2026-12-29T15:46:49.989Z. The inspection did not establish that this version corresponds to the current main commit.
- Remote migration inspection reported `0003_independent_reviewers.sql` under “Migrations to be applied”. It is unapplied.
- Table-name-only inspection returned: `_cf_KV`, `account_profiles`, `attempts`, `bootstrap_admin`, `d1_migrations`, `enrollment_events`, `enrollment_requests`, `progress`, `questions`, `review_events`, `reviews`, `sqlite_sequence`, `topics`, `users`.
- No table rows or learner records were read by this workflow. No write was performed; D1 query metadata reported zero changed rows.
- **Stop condition:** do not apply migration 0003 or deploy Worker code that depends on it until a recoverable D1 backup has been taken and its restore/recovery path verified. Then inspect the migration against the live schema, apply in order, verify preservation, deploy and run synthetic smoke tests.

Evidence: [Cloudflare Live Read-only Inspection run #52644729721](https://github.com/somanig/adaptive-learning-platform/actions/runs/52644729721).

## Branch inventory

The following comparisons were made against `main` at the audit point. “Ahead/behind” are commit-graph counts only, not a verdict that code is missing or safe to merge.

| Branch | Ahead | Behind | Handling |
|---|---:|---:|---|
| `audit/question-corpus-reconciliation-tools` | 0 | 68 | Behind-only; no merge needed |
| `build/remove-question-generation-from-default-tasks` | 2 | 68 | Historical divergence; content review before porting |
| `chore/bootstrap-cloud-ci` | 1 | 634 | Historical divergence; content review before porting |
| `ci/full-draft-validation-and-server-smoke` | 30 | 66 | Historical CI branch; do not bulk merge |
| `ci/full-draft-validation-and-server-smoke-v2` | 43 | 67 | Historical CI branch; do not bulk merge |
| `ci/full-draft-validation-and-server-smoke-v3` | 12 | 66 | Historical CI branch; do not bulk merge |
| `ci/production-readiness-validation-refresh` | 13 | 66 | Historical CI branch; do not bulk merge |
| `docs/update-roadmap-after-slp-guardrails` | 2 | 615 | Historical docs branch; inspect only if needed |
| `feat/complete-adaptive-learning-cycle` | 6 | 620 | Historical feature branch; inspect only if needed |
| `feat/environment-isolated-firebase-config` | 9 | 605 | Historical architecture branch; reconcile with Cloudflare/D1 decision |
| `feat/feedback-build-identification` | 4 | 606 | Historical feature branch; inspect only if needed |
| `feat/private-beta-foundation-consolidated` | 15 | 607 | Historical private-beta snapshot; do not bulk merge |
| `feat/private-beta-foundation-final` | 11 | 605 | Historical private-beta snapshot; do not bulk merge |
| `feat/private-beta-foundation-final2` | 14 | 603 | Historical private-beta snapshot; do not bulk merge |
| `feat/private-beta-foundation-v2` | 19 | 606 | Historical private-beta snapshot; do not bulk merge |
| `feat/private-beta-product-foundation-final` | 20 | 601 | Historical private-beta snapshot; do not bulk merge |
| `feat/private-beta-product-foundation-final-v2` | 28 | 601 | Historical private-beta snapshot; do not bulk merge |
| `feat/private-beta-server-env-final` | 18 | 600 | Historical environment snapshot; do not bulk merge |
| `feat/private-beta-server-environment-hardening` | 32 | 603 | Historical environment snapshot; do not bulk merge |
| `feat/question-bank-purpose-coverage-clean` | 7 | 607 | Historical content branch; inspect before porting |
| `feat/question-bank-purpose-coverage-current` | 10 | 606 | Historical content branch; inspect before porting |
| `feat/question-bank-purpose-coverage-rebase` | 15 | 609 | Historical content branch; inspect before porting |
| `feat/question-bank-purpose-coverage-release` | 9 | 605 | Historical content branch; inspect before porting |
| `feat/question-bank-purpose-coverage-snapshot` | 11 | 610 | Historical content branch; inspect before porting |
| `feature/comprehensive-question-bank-coverage` | 49 | 641 | Large historical divergence; content review required |
| `feature/firestore-live-integration` | 0 | 635 | Behind-only; obsolete relative to canonical D1 architecture |
| `fix/cloud-ci-topic-key-validation` | 76 | 71 | High-priority historical divergence; inspect unique files before closing |
| `fix/diagnostic-evidence-purpose-separation` | 7 | 617 | Historical feature branch; inspect only if needed |
| `fix/fail-closed-question-publication-policy` | 8 | 611 | Historical safety branch; verify equivalent controls on main |
| `fix/fail-closed-question-quarantine-state` | 0 | 68 | Behind-only; no merge needed |
| `fix/firebase-google-signin-redirect` | 2 | 645 | Historical auth branch; inspect only if current auth defect recurs |
| `fix/firebase-redirect-error-feedback` | 1 | 644 | Historical auth branch; inspect only if current auth defect recurs |
| `fix/firestore-publication-quarantine-rules` | 13 | 609 | Historical Firestore branch; reconcile with D1 architecture |
| `fix/firestore-undefined-migration-values` | 3 | 634 | Historical Firestore branch; reconcile with D1 architecture |
| `fix/require-verified-auth-for-evaluation` | 7 | 70 | Historical auth branch; verify current equivalent tests |
| `fix/student-answer-evaluation-no-signin` | 4 | 646 | Historical auth branch; inspect only if current auth defect recurs |
| `fix/synthetic-cloud-learner-alias` | 11 | 609 | Historical synthetic-data branch; inspect only if current tests need it |
| `p6/question-bank-generator-all-topics` | 14 | 42 | Active PR #92; correct volume policy, rebase, test and merge |
| `phase-3a/question-blueprint` | 54 | 647 | Large historical divergence; review unique content only |
| `phase-5-reviewer-admin-workspace` | 9 | 642 | Historical workspace branch; verify current equivalent on main |
| `refactor/server-only-p6-question-bank` | 13 | 66 | Historical P6 refactor; review unique files before porting |
| `release/p6-production-readiness-20261229` | 1 | 49 | Historical release branch; compare docs and preserve newer main |
| `security/authenticate-question-evaluation` | 9 | 601 | Historical security branch; verify equivalent controls on main |
| `security/authenticated-answer-evaluation` | 8 | 600 | Historical security branch; verify equivalent controls on main |
| `stage-5-6-adaptive-delivery-admin` | 19 | 643 | Historical feature branch; inspect only if current feature missing |
| `test/admin-governance-guardrails-journey` | 1 | 612 | Historical test branch; verify equivalent coverage on main |
| `test/parent-learning-summary-journey` | 10 | 613 | Historical test branch; verify equivalent coverage on main |
| `test/question-publication-safety-contract` | 9 | 612 | Historical test branch; verify equivalent coverage on main |

## Outstanding reconciliation work

1. Finish exact-main Cloud CI run #52644729609 and record its final conclusion.
2. Reconcile PR #92's 10–20 questions per topic per level overall requirement. Do not merge the 800-per-topic generator policy unchanged.
3. Inspect the high-divergence branches that may contain unique content or controls (especially `fix/cloud-ci-topic-key-validation`, `phase-3a/question-blueprint`, `feature/comprehensive-question-bank-coverage`, and `refactor/server-only-p6-question-bank`). Compare file contents with main and port only demonstrably missing, still-valid work through focused PRs.
4. Verify current main contains the intended reviewer/admin, adaptive-delivery, authentication and question-publication safeguards. Old branches must not be merged wholesale, especially Firestore branches that conflict with the canonical D1 decision.
5. After all needed code is merged, close/archive obsolete branches only after confirming no unique unmerged work remains. Do not delete branches as part of this audit.
6. Keep the release gate closed until D1 backup/restore, migration, deployed Worker parity, content review/release, child-safety, privacy and operational evidence are complete.

## Pull the canonical main branch in another location

For an existing clone, run:

```bash
git switch main
git fetch origin
git pull --ff-only origin main
git rev-parse HEAD
```

The final command should report the latest main commit. For a new location:

```bash
git clone https://github.com/somanig/adaptive-learning-platform.git
cd adaptive-learning-platform
git switch main
git pull --ff-only origin main
```

Do not pull one of the old feature branches. Use `main` as the single shared baseline. Local uncommitted work in another location must be committed or safely backed up before switching branches.

## Release status

This audit establishes a verified main commit and a safe pull procedure; it does **not** claim every historical branch has been merged, nor that P6 is production-ready. The remaining active code PR and branch-content review are explicitly tracked above. Live D1 migration 0003 remains unapplied pending backup and recovery verification.
