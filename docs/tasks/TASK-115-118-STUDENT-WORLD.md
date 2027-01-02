# TASK-115 to 118 and the student world (Chill corner, Stories, Pet shop, Study circle)

Status: merged 2 January 2027 via PR #362 (squash 81f392f2). The branch `agent/openhands/task-115-118-student-world` is merged; no PR is open for it now.

Last updated: 2 January 2027.

## Tasks covered

- TASK-115 points wallet (roadmap 69).
- TASK-116 games centre (roadmap 70) - Chill corner.
- TASK-117 story unlocks (roadmap 71) - Stories.
- TASK-118 virtual pets and rewards shop (roadmap 72) - Pet shop.
- Study circle - a new student area with no roadmap number. Proposed as TASK-121 and left for the
  owner to accept or renumber. It was requested by the owner on 2 January 2027.

TASK-119 (streak leaderboard) and TASK-120 (monthly gift) are not part of this work. TASK-092
(student friends) is not part of this work either; see "Blocked and deferred" below.

## What was broken

Before this branch, the four areas were a single placeholder card in
`medhora/src/components/StudentAppShell.tsx` that said "not connected yet". There was no route, no
table, no wallet and no ledger. Points existed only as a derived number
(`10 x correct + 4 x incorrect`) recalculated from `practice_attempts` on every summary request, so
nothing could be spent, and the points popover only linked back to Practice.

## What this branch adds

### Data (one database, Turso)

`medhora/migrations/0018_points_and_student_world.sql` is add-only and creates:

- `points_wallet` (one row per learner: balance, lifetime earned, lifetime spent).
- `points_ledger` (append-only, unique `(uid, source, source_ref)`).
- `chill_sessions`, `chill_completions`.
- `story_progress`.
- `pet_ownership`, `pet_inventory`, `pet_care_log`.
- `study_circles`, `study_circle_members`, `study_sessions`, `study_circle_cheers`.

The migration has not been run against the live database. No live write, no rules deploy and no
hosting deploy was performed.

### One wallet, one ledger

`medhora/worker/points.ts`:

- `ensureWallet` creates the wallet and rebuilds a missing balance from saved practice answers, so
  the wallet is the single source of truth and no separate practice total is kept.
- `awardPoints` writes the ledger row only when `(uid, source, source_ref)` is new, so a refresh, a
  double tap or a replay cannot pay twice.
- `spendPoints` re-checks the balance inside the same batch as the deduction, so the balance can
  never go negative and two requests cannot both spend the last points.

`medhora/worker/world.ts` is the only entry point for `/api/world/*`. It resolves the signed-in
account, requires a student profile, requires an active guardian consent for anything that earns or
spends, and then dispatches to `chill.ts`, `stories.ts`, `pets.ts` and `studyCircle.ts`. The wallet
read is allowed without consent so a learner can always see their balance.

### Rules

| Area | Earns | Spends | Daily guard |
| --- | --- | --- | --- |
| Practice | 10 correct, 4 saved attempt | - | none |
| Chill corner | 5 per calm activity, 10 per finished game | 30 to open a game | 3 game rewards |
| Stories | 15 per chapter, 25 story keeper bonus | 25 per later chapter | once per chapter |
| Pet shop | 5 for the first care action of a day | 20 snack, 60 comfort, 80 wearable, 0 to 250 pet | 8 care actions |
| Study circle | 10 for the first finished focus block of a day | - | 6 blocks |

Server-side checks, not client checks: a chill game pays only when the server sees the moves it
expects, a story pays only after the last part was saved, a pet care action needs an owned pet (and
a snack for feeding), and a study block pays only after the real elapsed time reaches the goal.

### Screens

- `src/components/ChillCorner.tsx` - two calm activities, a memory tile game and a star catcher.
- `src/components/StoryLibrary.tsx` - chapter list, unlock, reader with saved position, finish.
- `src/components/PetShop.tsx` - adoption, care, snack and cosmetic purchases, equip.
- `src/components/StudyCircle.tsx` - focus blocks, weekly totals, class circle join, preset cheers.
- `src/components/WorldWalletPanel.tsx` - balance and the last six ledger entries in the points
  popover of the student shell.
- `src/components/TeacherStudyCircles.tsx` - a teacher creates a class circle and reads its join
  code on `/teacher`.
- `src/styles/world.css` - one stylesheet for the four areas, responsive at 1023px, 720px and
  390px, and it respects `prefers-reduced-motion`.

The student shell now renders the four screens instead of the placeholder, adds Study circle as a
fourth home doorway, shows the wallet balance in the points pill, and refreshes that balance when a
practice answer earns points.

## Child safety

- No free-text chat anywhere. Cheers are a fixed list, one per learner per day, and the circle only
  reports counts.
- No learner names, answers or progress are shown to another learner.
- Guardian consent is required before any points are earned or spent, and is checked on the server.
- Entertainment activities never touch `practice_attempts`, mastery or any academic record, so a
  game cannot raise mastery.
- Stories are fictional and contain no question answers.

## Tests

- `medhora/tests/world-points.test.ts` - 24 tests against a real in-memory SQLite database built
  from the migration files: wallet rebuild, spend above balance, duplicate rewards, consent,
  persona, teacher-only routes, story unlock/read/finish, pet adoption/purchase/care, study join,
  focus block, daily caps, cheer limits. The last three cover the three-game daily reward cap,
  the story keeper bonus for finishing all five chapters (paid once, never on a replay) and the
  eight-care-actions-per-day pet limit.
- `medhora/tests/student-world-ui.test.tsx` - 9 tests that drive the real screens through the shell
  with a stateful fake server: balance display, calm reward, game charge and reward, unaffordable
  game, story unlock and finish, pet adopt/buy/care, focus block start, circle join, error state.
- `medhora/tests/teacher-study-circles.test.tsx` - 2 tests for the teacher circle panel.
- Updated `tests/auth.test.ts`, `tests/admin.test.ts`, `tests/admin-routes.test.ts`,
  `tests/practice.test.tsx` and `tests/points-streak-ui.test.tsx` for the new wallet and the real
  student areas.

Lint, `tsc -b`, `npm run build` and the whole Vitest suite pass on this branch.

## Browser coverage and the defects it found (2 January 2027)

`tests/medhora-e2e/world.spec.mjs` drives the four areas in a real browser against the
real Worker and a throwaway SQLite database, and `mobile.spec.mjs` checks the same four
screens at 390 px. Seven world tests plus one phone test, thirty in the suite.

Three defects surfaced that the unit tests had missed, all now fixed:

1. **A chapter nobody had opened claimed a saved position.** The card note was chosen by
   "unlocked" rather than "has a saved part", so every free chapter read
   "Saved at part 1 of 4" before it was ever opened. The note is now one function,
   `noteFor`, and only mentions a saved part when there is one.
2. **The reader kept offering "Finish chapter" after the chapter was finished.** The
   reader holds a snapshot of the chapter taken when it opened, and finishing did not
   update it, so the "A story treat is waiting in your pet bag" note was unreachable and
   the button invited a second press. The snapshot is now marked finished on success;
   the server already refused the second award, and the screen now matches it.
3. **A wearable could not be bought at all.** The shop drew a purchase button for snacks
   and comfort items but not for cosmetics, so the violet scarf showed "Wear it" only
   after you already owned it. Every priced item now offers its purchase button until it
   is owned.

The seed gained `e2e-quiet` (consented, empty wallet), `e2e-shopper` (120 points from
saved answers), one class circle with join code `E2E123`, and one focus block that
started twenty minutes ago so a five-minute block can be finished without the test
waiting five real minutes.

## Blocked and deferred

- Points lending and borrowing: not implemented. It stays a separate feature and needs its own
  permissions, limits, approval rules and safeguards before any code is written. Nothing in Study
  circle or Friends assumes it exists.
- TASK-092 approved friends: not on `main`, so Study circle uses class membership (a teacher's join
  code) only. No friend list, no friend-only circle and no direct learner-to-learner message.
- Parent view of points: TASK-033 owns the guardian screens and is in another room. The wallet
  endpoint is ready for that screen; this branch does not edit `GuardianDashboard.tsx`.
- The migration must be applied to Turso by whoever runs the release, with a backup first
  (TASK-041 guard). Until then the four areas return an error state rather than a fake success.

## Coordination

This work is merged (PR #362). The earlier open pull requests that also edited
`src/components/StudentAppShell.tsx` or `src/pages/PracticePage.tsx` (#313, #314, #328, #343, #345)
are closed as merged via PR #361, so no rebase is needed now.
