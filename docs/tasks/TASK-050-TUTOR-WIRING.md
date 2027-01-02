# TASK-050 - Tutor consent and flag wiring in the app

Jira: KAN-45. Lane: OpenHands. Batch: six.

## What this task adds

The tutor module (`api/tutor`) and the small hint on a wrong answer (`TASK-056`) were
already on main. This task adds the child-facing entry and the two gates that keep it
off until an adult says otherwise:

1. a tutor route in the Worker, `GET /api/tutor/status` and `POST /api/tutor/ask`;
2. the tutor's own guardian consent scope, `tutor`, granted and withdrawn on the
   existing guardian consent route;
3. the app entry on the practice screen, shown only after a wrong first answer;
4. an add-only migration for the tutor's consent table and its exchange log.

The tutor flag `tutor.enabled` stays off. Nothing is written to a database until the
flag is on and a guardian has granted the tutor scope.

## The two gates

| Gate | Where it is read | When it is missing |
| --- | --- | --- |
| `tutor.enabled` in `feature_flags` | `readTutorFlag` in `medhora/worker/tutorWiring.ts` | The tutor is off. A call is answered with the fixed `REFUSAL_FLAG_OFF` text and the line is logged as `refused_flag_off`. |
| The `tutor` consent scope | `hasTutorConsent` in the same file | No tutor. The route answers 403 `TUTOR_CONSENT_REQUIRED` before the flag, the provider and the log are reached. |

A flag scoped to `admin` counts as off for a child. A missing `feature_flags` table,
a missing `tutor_consents` table or a failed query all mean off, never on.

The tutor scope is its own table, `tutor_consents`, because the `consents` table only
accepts `practice`, `analytics` and `all`. A guardian grants it with the existing
`POST /api/guardian/consent` call and `scope: "tutor"`. Withdrawing `all` also
withdraws the tutor scope, so a parent who stops everything is not left with hints
running. Granting `all` does not grant the tutor: the tutor always needs its own grant.

## What the browser sends

Only the attempt id the child is already holding, the intent, the hint level and the
optional free-text message. The question, its answer and the child's profile are read
in the Worker, so a browser cannot ask about a question that is not its own. A
question that belongs to another child answers 404.

## What the tutor sees

The prompt carries the question text, the L1 hint from the step feedback module and
the child's message. Before the prompt is built:

- the child's own name is replaced with `[name]`, in the question and in the message;
- the tutor module's own screen removes emails, phone numbers and NRIC/FIN;
- the canonical answer is never part of the prompt;
- a distress phrase stops the call before any provider is reached.

## What is logged

One line per call in `tutor_exchanges`: id, time, request id, intent, hint level,
status, provider id, model version and four flags. No learner id, name, email, age,
question, message or answer. The daily counter in `tutor_hint_calls` keeps a hashed
caller key, shared with the small hint, so the two paths cannot double the budget.

## Files

- `medhora/migrations/0021_tutor_wiring.sql` - add-only `tutor_consents` and `tutor_exchanges`.
- `medhora/worker/tutorWiring.ts` - flag, consent, store, limiter, deps, name redaction.
- `medhora/worker/tutorRoute.ts` - the two routes.
- `medhora/worker/index.ts` - route wiring, signed-in student only.
- `medhora/worker/guardian.ts` - the `tutor` scope branch on the consent route.
- `medhora/worker/hintSource.ts` - now shares the wiring module, same behaviour.
- `medhora/src/lib/tutorApi.ts`, `medhora/src/components/TutorHint.tsx`,
  `medhora/src/pages/PracticePage.tsx`, `medhora/src/styles/practice-options.css` - the app entry.
- `medhora/tests/tutor-route.test.ts`, `medhora/tests/tutor-hint.test.tsx` - the tests.

## Checks

`npm run lint`, `npm run question-bank:validate-drafts`, `npm run build`, `npm run test`,
`tests/*.test.ts`, `npm --prefix medhora run build`, `npm run test:e2e:medhora`.
