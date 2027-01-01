# TASK
TASK-020 - Port the AI tutor behind an off flag into api/tutor

# PR
#234 (https://github.com/somanig/adaptive-learning-platform/pull/234)

# BRANCH
`agent/gpt1/task-020-tutor-module` (originally created from `main`; branch now needs rebase against current `main` before merge)

# STATUS
Implementation is present in PR #234. The final reported head commit is `f9c5f0eadb622dcc61e1aa55cc8234450f8bc2d3`. Cloud CI for that head passed, including the CI gate and the full verification/browser-smoke/production-build job. This branch is substantially behind current `main` (157 commits at the latest comparison) and has not been rebased; do not merge until rebased and CI is rerun.

# What I did
- Ported the existing tutor behavior into `api/tutor/` as small TypeScript modules, retaining the provider boundary, mock provider, progressive L0–L4 fallback hints, pre-screening, privacy filtering, output bounds, answer-leak checks, rate limiting, provenance and exchange logging.
- Added `TutorProvider`, `TutorStore` and `FlagReader` interfaces, with in-memory test implementations.
- Kept `tutor.enabled` off by default. Missing, false or unreadable flags and missing providers fail closed; the module does not call Gemini, Firebase, a database or the network.
- Added dedicated tutor tests for flag handling, privacy, answer leakage, provider behavior, logging, hints and the module interfaces.
- Added `test:tutor` to the root package scripts, chained it into `test:unit`, and added the tutor test step to Cloud CI.
- Added `api/tutor/README.md` and `api/tutor/REPORT.md`.

# Files changed (grouped counts)
| Area | Files | Reported lines | Purpose |
|---|---:|---:|---|
| `api/tutor/` source modules | 23 | Included in 2,522 | Tutor logic, ports, provider contract, privacy/safety guards, logging and rate limiting |
| `api/tutor/tests/` | 38 | Included in 2,522 | Unit and regression coverage for tutor behavior and guardrails |
| `api/tutor/README.md` and `REPORT.md` | 2 | Included in 2,522 | Module usage and implementation report |
| Root integration | 2 | Not included in tutor-folder total | `package.json` test wiring and `.github/workflows/cloud-ci.yml` |
| **Tutor folder total** | **63** | **2,522** | As reported in the PR description; not independently recounted in this report |

# Checks run
- Final-head Cloud CI run [53005909307](https://github.com/somanig/adaptive-learning-platform/actions/runs/53005909307): **passed**.
- `Medhora checks`: passed (lint, typecheck, Medhora tests and build).
- `Classify change tier`: passed, including repository safety check.
- `Typecheck, verification, browser smoke tests and production build`: passed. This included application verification, production build, TypeScript node:test suites, identity tests, tutor tests, Cloudflare Worker validation, desktop/mobile Playwright smoke tests and Firestore rules emulator tests.
- `CI gate`: passed.
- Reported test totals from the PR verification summary: tutor 366 passed; existing TypeScript tests 154 passed; identity tests 82 passed; Firestore rules emulator tests 11 passed.
- Local `npm install`, `npx tsc --noEmit` and `npm run test:tutor` were not run in the original execution environment because it had no working checkout and could not resolve `github.com`; CI performed the corresponding checks.

# Open questions and risks
- The PR branch is 157 commits behind current `main` and diverged from it. Rebase/resolve conflicts before merge, preserving current scripts and CI configuration.
- After rebase, rerun the full CI suite and verify the tutor tests remain in `test:unit` and Cloud CI.
- The tutor remains disabled by default. Do not enable it or deploy it as part of this task.
- No production deployment or live data access was performed.

# Next step
Hand off PR #234 to Freebuff for review only after the branch is rebased and the full CI gate is green. Do not merge or deploy from this task.
