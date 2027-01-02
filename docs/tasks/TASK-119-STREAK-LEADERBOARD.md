# TASK-119 streak leaderboard, display names and parent opt-in

Status: open for review. Branch `agent/openhands/kan-30-task-119-streak-leaderboard`, one PR, no merge
by the agent.

Last updated: 2 January 2027.

## Task

Roadmap item 82 (TASK-119): a streak leaderboard for students. Needs TASK-060 (streaks, Singapore
time) and TASK-115 (points wallet, student world), both on `main`.

Rules that shaped the build, from the roadmap and the privacy review:

- Rank by the streak only. No points, accuracy, ability score or answer is ranked or published.
- Show a display name, never a full name, email or age.
- A child appears only when a parent has opted in, and a parent can take the child off again.
- The board is a student screen inside the existing student world, not a second app.

## What this branch adds

### Data (Turso, add-only)

`medhora/migrations/0024_streak_leaderboard.sql` adds one table, `leaderboard_opt_ins`: the learner,
the guardian who made the decision, the display name, and a `revoked_at` stamp. Nothing about a
streak is stored, because a streak is still read from `practice_attempts`. A revoked row is kept so
the decision is auditable; the board only reads rows where `revoked_at IS NULL`.

### Rules in one place

`medhora/shared/streakBoard.ts` holds the shared rules, so the Worker, the parent screen and the
student screen agree:

- `displayNameProblem()` allows 2-20 letters, spaces, dots, hyphens and apostrophes, and refuses
  anything with `@` or a run of 5+ digits, so an email or a phone number cannot become a board name.
- `rankCandidates()` ranks by days in a row only. Equal streaks share a rank and the next rank skips
  the places used (1, 2, 2, 4). A display name only decides reading order.
- `visibleBoard()` returns the top 20 plus the child's own row when it falls below them.

### Worker

- `GET /api/world/leaderboard` (student, read-only) returns the viewer's own streak, whether they are
  on the board, and the ranked rows. Consent is checked in the query as well as the opt-in, so
  withdrawing practice consent hides a child without touching the opt-in row.
- `POST /api/guardian/leaderboard` (guardian only, active link required) adds, renames or removes a
  child. Opting in needs an active practice consent, otherwise it answers `CONSENT_REQUIRED`.
- `GET /api/guardian/children` now returns `leaderboard: { optedIn, displayName }` per child.

A row on the wire is `{ rank, displayName, streakDays, isYou }`. The learner id, the full name, the
points balance and the answers stay on the server; a test asserts the payload contains neither.

### Screens

- `medhora/src/components/StreakBoard.tsx` is the new **Streaks** area in the student navigation. It
  shows the child's own streak, their rank, and the board as a table with rank, name and days.
- `GuardianDashboard` gains a "Streak board" panel per child: a display name field and buttons to
  show the child on the board, save a new name, or take them off. The panel states in plain words
  that the board never shows scores, marks, answers or contact details.

## Tests

- `medhora/tests/streak-board.test.ts` (20 cases): the naming rules, the ranking rules, the board
  query (opt-in, consent, revocation, privacy), and the parent route (link, persona, consent,
  validation, rename).
- `medhora/tests/streak-board-ui.test.tsx` (7 cases): the student screen and the parent panel,
  including the server's refusal of an email as a display name.
- `medhora/tests/student-world-ui.test.tsx`: the Streaks area is added to the automated
  accessibility scan.

## Not in this task

- TASK-120 (monthly gift) and TASK-092 (student friends) are untouched.
- No board for teachers or admins; TASK-120's admin view stays a separate job.
