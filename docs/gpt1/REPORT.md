# TASK
TASK-009 - Points and daily streak from real practice

# PR
#220 (https://github.com/somanig/adaptive-learning-platform/pull/220)

# BRANCH
`agent/gpt1/task-009-points-streak` (from `main`)

# STATUS
Implemented, verified locally (`npm run verify` passed: 11 test files, 66 tests; decimal test passed 20/20 runs), and PR #220 opened to `main`.

# What I did
- Added `medhora/worker/pointsStreak.ts` to compute points (10 per correct, 4 per wrong, deduplicated by attempt ID) and daily streak in Singapore time (`Asia/Singapore`, UTC+8) ending today or yesterday.
- Updated `getStudentSummary` in `medhora/worker/index.ts` and `StudentSummary` in `medhora/src/lib/api.ts` to return `points` and `streakDays` from `practice_attempts` (no migration needed).
- Updated `medhora/src/components/StudentAppShell.tsx` to display real points and daily streak, and `0 pts` / `0 days streak` with honest empty-state copy when there are no answers yet.
- Fixed `decimalsTimes10` in `medhora/shared/questionGenerator.ts` so it never generates a whole-number operand (e.g. `1 × 100`).
- Added unit tests in `medhora/tests/points-streak.test.ts` and UI tests in `medhora/tests/points-streak-ui.test.tsx`.
- Updated `medhora/tests/admin.test.ts` expected DB query count from 6 to 7 for the added `practice_attempts` query in `getStudentSummary`.

# Files changed (with line counts)
| File | Change | Purpose | Lines now | Tests covering it |
|---|---|---|---|---|
| `medhora/worker/pointsStreak.ts` | added | Points and Singapore-time streak calculation | 59 | `medhora/tests/points-streak.test.ts` |
| `medhora/worker/index.ts` | changed | Return `points` and `streakDays` in `getStudentSummary` | 551 | `medhora/tests/admin.test.ts` |
| `medhora/src/lib/api.ts` | changed | Add `points` and `streakDays` to `StudentSummary` | 48 | `medhora/tests/points-streak-ui.test.tsx` |
| `medhora/src/components/StudentAppShell.tsx` | changed | Display real points, streak, and empty state | 292 | `medhora/tests/points-streak-ui.test.tsx` |
| `medhora/shared/questionGenerator.ts` | changed | Ensure `decimalsTimes10` always uses a decimal | 790 | `medhora/tests/generator.test.ts` |
| `medhora/tests/points-streak.test.ts` | added | Unit tests for points and SGT streak | 76 | self |
| `medhora/tests/points-streak-ui.test.tsx` | added | UI tests for `StudentAppShell` points/streak | 81 | self |
| `medhora/tests/admin.test.ts` | changed | Update expected query count (6 -> 7) | 185 | self |

# Checks run
- `npm run verify` inside `medhora/`: **passed** (`eslint .`, `tsc -b --noEmit`, `vitest run` — 11 test files, 66 tests passed, `vite build` succeeded).
- Decimal generator test (`routes decimal multiplication and division objectives to decimal questions`): **passed 20/20 runs**.

# Pull request checks
- PR #220 opened to `main`; CI gate is running on GitHub Actions.

# Open questions and risks
- `medhora/worker/index.ts` (551 lines) and `medhora/shared/questionGenerator.ts` (790 lines) were already over 500 lines and grew by 9 and 2 lines respectively (Rule F4).

# Next step
Wait for the CI gate on PR #220 to turn green, then hand off to Buffy for review and merge.
