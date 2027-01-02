# TASK-056 - Step feedback and one small hint

Status: implemented on branch `agent/openhands/task-056-step-feedback`, pull request open, not
merged, not deployed, migration not run. Needs Freebuff review and the owner's approval.

Last updated: 2 January 2027.

## What the task asked for

- A wrong answer shows which step went wrong and gives one small hint.
- The tutor module is wired behind its off flag.
- No full answer is shown before the student tries again.

## What was there before

- `medhora/worker/index.ts` `handleAnswer` recorded the answer in `practice_attempts` and returned
  `correctAnswer` and every worked step at once, whether the answer was right or wrong. A wrong
  answer gave the child the whole solution, and a repeat submit returned the same answer again.
- Nothing named the step that went wrong. `medhora/shared/questionGenerator.ts` already stores two
  to four worked steps per question, but no code read them for feedback.
- The tutor module (`api/tutor/`) was built and tested in TASK-020 but nothing in the student flow
  called it, and no flag existed for it.
- There was no record of the tries on one question, so a duplicate submit could not be told apart
  from a genuine second try.

## What this branch adds

### Step feedback (`medhora/shared/stepFeedback.ts`)

`readStepFeedback(question, input)` returns the step to look at, the step count, the step
instruction with its result removed, and one hint.

- The step is read from the numbers the stored steps state. When the child's answer equals an
  earlier step's result, the child stopped early and the next step is named.
- Otherwise the last working step that does not state the answer is named.
- A step whose text carries the answer value is never shown. The step number and the hint still
  reach the child.
- Hints come from the question's `misconceptionTag` when there is one, then from the operation in
  the step, then from a general prompt. A hint can also name the operation the child appears to
  have used ("It looks like you added the first two numbers"), but only when the answer matches one
  of the four operations on the question's own numbers.
- A choice question gets the hint only: its steps often state the answer.

### Tutor wiring behind its off flag (`medhora/worker/hintSource.ts`)

- `readTutorFlag(db)` reads `feature_flags` for `tutor.enabled`. A missing table, a missing row, a
  zero value or an admin-only scope all mean off, so the flag is off by default and fails closed.
- When the flag is on, the Worker calls `api/tutor` `askTutor` with the stored question, the
  step-feedback hint as the L1 ladder rung and an empty learner message. The tutor's own leak
  guard, output filter, safety screen and rate limit all run. A delivered hint is checked once more
  against the answer before it is used.
- Any error, a blocked or fallback reply, a leak, or a missing tutor table keeps the stored hint.
  The child always gets one small hint; the tutor only replaces it when it is safe.
- The hint limit is counted per hashed caller key (`tutor_hint_calls`), so no learner id, name or
  answer is stored for it.

### The answer route (`medhora/worker/practiceAnswer.ts`)

The practice answer handler moved out of `medhora/worker/index.ts` into its own file and now:

- Records the first answer in `practice_attempts` as before, so mastery, points and the session
  score still come from the first answer. A retry never changes them and never pays points again.
- On a wrong first answer: returns the step feedback and the hint, with `retry: true`, and does not
  return the answer or the worked steps.
- On the second try, or a correct first answer: returns the answer and the worked steps.
- Keeps each try in `practice_answer_tries` (`attempt_id`, `try_number`). The same answer sent
  twice is a duplicate: nothing new is recorded, no extra try is charged, and the answer stays
  hidden if it was hidden.
- Falls back to the old "show the answer at once" reply when the add-only tries table is not on the
  database, so a database that has not been migrated still works.
- Keeps every existing check: student persona, active guardian consent, the question must belong to
  the caller, and the answer key always comes from the stored question, never the browser.

### Student screens (`medhora/src/pages/PracticePage.tsx`)

- A wrong first answer shows "Not quite.", the step to look at, the step instruction and one hint,
  with a "Try again" button. The answer box reopens and the step and hint stay on screen. The next
  question does not load by itself while a retry is open.
- After the second try the answer and the worked steps show as before, the session score does not
  change, and the next question loads after the usual pause.
- The retry button label changes to "Check my second try" so the child knows it is the last try.

### Data (`medhora/migrations/0020_practice_step_feedback.sql`, add-only, not run)

- `practice_answer_tries` - one row per try on a practice question.
- `tutor_hint_calls` - hint calls per hashed caller key, for the daily limit.

Nothing is dropped or renamed.

## Checks

- `medhora`: `npm run lint` (0 errors), `npm run typecheck` (clean), `npm run test`
  (460 tests in 61 files pass), `npm run build` (passes).
- `api/tutor`: 31 tests pass with `tsx --test api/tutor/tests/*.test.ts`.
- New tests: `medhora/tests/step-feedback.test.ts` (9 tests, including a sweep over every generated
  question for the curriculum the generator covers), and
  `medhora/tests/practice-step-feedback-route.test.ts` (11 tests through the real Worker).
- Updated tests: `medhora/tests/practice.test.tsx` and `medhora/tests/auth.test.ts` now expect the
  answer to be withheld on the first wrong try and shown after the second.

## Two small strictness fixes outside medhora

`api/tutor/math.ts` and `api/tutor/numberExtraction.ts` gained a few explicit `?? ''` guards. They already compiled on their own, but not under the stricter `medhora` TypeScript program
that now imports the module. Behaviour is unchanged and the tutor tests still pass.

## What is not done, and what it needs

- The migration has not been run. It must be applied to Turso before the retry behaviour is live:
  without it the route keeps the older "show the answer at once" reply.
- No live tutor provider is configured and the flag stays off. Turning it on needs the tutor owner's
  decision and a provider adapter; the deterministic provider in `api/tutor` is what runs today.
  It also needs `api/tutor/migrations/0001_tutor.sql` applied to the same database, because the
  exchange log is what marks a hint as delivered. Without it the stored hint is used, which is the
  safe outcome but means the tutor adds nothing.
- Nothing was deployed. No production database, rules or hosting change was made.
