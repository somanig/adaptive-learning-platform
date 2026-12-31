# TASK
TASK-012 - Guardian link, consent, export and delete for MEDHORA, plus repo safety

# PR
Pending push — `git push -u origin agent/cl1/task-012-guardian-consent` returned HTTP 403 from GitHub; branch is ready locally for the user to push and open the PR to `main`.

# BRANCH
`agent/cl1/task-012-guardian-consent` (from `main`)

# STATUS
Implemented and verified locally (`npm run verify` in `medhora/` passed: 9 test files, 57 tests, lint, typecheck, and build). Ready for push and PR creation.

# What I did
- Added add-only migration `medhora/migrations/0006_guardian.sql` with `guardian_links`, `consents`, and `data_requests`.
- Added `medhora/worker/guardian.ts` with Firebase-authenticated routes for `/api/me/consent-status`, `/api/guardian/link`, `/api/guardian/children`, `/api/guardian/consent`, `/api/guardian/export`, and `/api/guardian/delete`.
- Updated `medhora/worker/index.ts` to route guardian endpoints and block unconsented `student` accounts from `/api/practice/next`.
- Added `medhora/src/lib/guardianApi.ts`, `medhora/src/components/GuardianDashboard.tsx`, and `medhora/src/components/StudentConsentGate.tsx`, and wired them into `medhora/src/pages/PracticePage.tsx`.
- Removed `public/assets/aistudio/*.pdf` from the current tree.
- Added `scripts/checkRepoSafety.mjs` and wired it into `.github/workflows/cloud-ci.yml`.
- Added `medhora/tests/guardian-worker.test.ts` and `medhora/tests/guardian-ui.test.tsx`.

# Files changed (with line counts)
| File | Change | Purpose | Lines now | Tests covering it |
|---|---|---|---|---|
| `medhora/migrations/0006_guardian.sql` | added | Guardian links, consents, data requests tables | 45 | `medhora/tests/guardian-worker.test.ts` |
| `medhora/worker/guardian.ts` | added | Guardian & consent worker routes | 275 | `medhora/tests/guardian-worker.test.ts` |
| `medhora/worker/index.ts` | changed | Route guardian endpoints & gate practice | 542 | `medhora/tests/guardian-worker.test.ts`, `medhora/tests/auth.test.ts` |
| `medhora/src/lib/guardianApi.ts` | added | Typed guardian API client | 66 | `medhora/tests/guardian-ui.test.tsx` |
| `medhora/src/components/GuardianDashboard.tsx` | added | Parent/guardian UI (link, consent, export, delete) | 189 | `medhora/tests/guardian-ui.test.tsx` |
| `medhora/src/components/StudentConsentGate.tsx` | added | Blocked student screen with link code | 34 | `medhora/tests/guardian-ui.test.tsx` |
| `medhora/src/pages/PracticePage.tsx` | changed | Wire GuardianDashboard & StudentConsentGate | 712 | `medhora/tests/practice.test.tsx` |
| `medhora/tests/guardian-worker.test.ts` | added | Worker integration tests | 212 | self |
| `medhora/tests/guardian-ui.test.tsx` | added | Guardian & gate UI tests | 127 | self |
| `medhora/tests/auth.test.ts` | changed | Mock `hasActiveConsent` for isolated auth unit tests | 163 | self |
| `public/assets/aistudio/*.pdf` | deleted | Remove 12 specification PDFs from current tree | 0 | `scripts/checkRepoSafety.mjs` |
| `scripts/checkRepoSafety.mjs` | added | Block `.pdf`, `.env`, and secret patterns | 70 | `node scripts/checkRepoSafety.mjs` |
| `.github/workflows/cloud-ci.yml` | changed | Run `checkRepoSafety.mjs` in CI | 344 | GitHub Actions |

# Checks run
- `npm run verify` inside `medhora/`: **passed** (`eslint .`, `tsc -b --noEmit`, `vitest run` — 9 test files, 57 tests passed, `vite build` succeeded).
- `node scripts/checkRepoSafety.mjs`: **passed** (16 changed files scanned).

# Pull request checks
- Not run on GitHub yet because `git push` returned HTTP 403 (`Permission to somanig/adaptive-learning-platform.git denied to somanig`).

# Open questions and risks
- `medhora/worker/index.ts` (542 lines) and `medhora/src/pages/PracticePage.tsx` (712 lines) were already over 500 lines and grew slightly for route/component wiring (Rule F4).

# Next step
Push `agent/cl1/task-012-guardian-consent` to `origin` and open the pull request to `main` so the CI gate runs.
