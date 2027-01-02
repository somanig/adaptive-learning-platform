# MEDHORA

An adaptive learning platform designed to grow across subjects and school stages, from Primary through Secondary. The first available learning experience is Singapore Primary Mathematics practice.

**The current MEDHORA Primary Mathematics pilot is free to use.** Broader subjects and school stages are not part of the available pilot. Parent and teacher screens cover the pilot workflows described below; assignments and class reports remain future work.

Tagline: *Every subject. Every learner. Every step forward.*

## Stack

- Web app: React + TypeScript + Vite
- Backend: Cloudflare Workers
- Database: Turso (libSQL), accessed only from server code
- Authentication: Firebase Authentication with Google sign-in; the Worker verifies Firebase ID tokens

## Project layout

```
.
├── src/                  # React web app
│   ├── components/       # Logo, Header, Footer
│   ├── pages/            # LandingPage
│   └── styles/           # global.css
├── worker/               # Cloudflare Worker entry
│   ├── index.ts          # fetch handler / router
│   ├── db.ts             # Turso helper (server-side only)
│   └── env.ts            # Env typing
├── migrations/           # Numbered SQL migrations for Turso
├── scripts/              # apply-migrations.mjs
├── tests/                # Vitest + Testing Library
├── .env.example
└── wrangler.toml
```

## Getting started

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy environment template:

   ```bash
   cp .env.example .env
   ```

   Set `VITE_API_BASE_URL` to the MEDHORA Worker URL. The browser loads the public Firebase web configuration from the Worker’s `/api/config` endpoint; do not put Firebase configuration or server secrets in source control.

3. Run the web app:

   ```bash
   npm run dev
   ```

4. Run the Worker locally:

   ```bash
   npm run worker:dev
   ```

   Set Worker secrets with `wrangler secret put TURSO_DATABASE_URL`,
   `wrangler secret put TURSO_AUTH_TOKEN`, `wrangler secret put FIREBASE_PROJECT_ID`
   and `wrangler secret put FIREBASE_WEB_CONFIG`. Use the existing pilot Firebase
   project. `FIREBASE_WEB_CONFIG` is its JSON web-app config; the Worker returns
   only the public client fields from `GET /api/config`.

## Database

Apply migrations to a Turso database:

```bash
TURSO_DATABASE_URL=libsql://... TURSO_AUTH_TOKEN=... npm run db:migrate
```

Migrations are numbered SQL files under `migrations/`. The runner tracks applied files
in a `_migrations` table and skips them on later runs.

Import the Singapore MOE Primary Mathematics syllabus into `curriculum`:

```bash
TURSO_DATABASE_URL=libsql://... TURSO_AUTH_TOKEN=... npm run import:curriculum
```

The importer reads `data/curriculum.json` and upserts rows by
(subject, level, pathway, objective_code). It is safe to run more than once.

## Scripts

- `npm run dev` — Vite dev server
- `npm run build` — typecheck + production build
- `npm run preview` — preview production build
- `npm run lint` — ESLint
- `npm run typecheck` — TypeScript
- `npm run test` — Vitest
- `npm run verify` — lint + typecheck + test + build
- `npm run worker:dev` — Wrangler dev
- `npm run worker:deploy` — Wrangler deploy
- `npm run db:migrate` — apply pending migrations

## Progress page and come-back prompts (TASK-037)

`/progress` shows the signed-in child their mastery per objective, how many
answers they have saved for it, and a "Come back to this" prompt when a review is
due. The student shell links to the page from its side navigation, and the home
screen card shows the first three objectives and one prompt with a link to the
page. A new student with no saved practice sees a short message and a link to
`/practice`.

The page reads `GET /api/me/progress` from the MEDHORA Worker in `medhora/worker`.

| Rule | How it is met |
|---|---|
| Signed out | 401 and the page asks the visitor to sign in |
| Not a student | 403 and the page says progress is not available for the account |
| Another learner | Ignored: the learner id comes only from the verified token, and any `learnerId` in the query string is dropped |
| Mastery label | `studentFacingStateLabel` from `api/learning/labels.ts`, so the screen never invents a level |
| Review prompt | `isRevisitDue` from `api/learning/masteryModel.ts`, using the saved `next_review_at` value |
| Wording | No score, rank or ability label, and no "weak" or "slow"; tests fail on those words |

The reply holds `objectives[]` (`objectiveId`, `code`, `title`, `topic`, `attempts`,
`correct`, `mastery`, `revisitDue`, `nextReviewAt`) and `revisitPrompts[]`
(`objectiveId`, `title`, `nextReviewAt`). Counts come from `practice_attempts`,
joined to `curriculum`; the label and the review date come from `mastery`.

`medhora/migrations/0011_mastery.sql` adds the add-only `mastery` table that the
learning engine writes. It has not been applied to any database yet. Until it is,
the read falls back to saved practice, so the page still shows objectives and
answer counts with no mastery label and no review prompt.

## Admin curriculum table plan

Curriculum content is imported and edited by admins through a future admin area.
This phase only defines the schema. The hierarchy lives in one table, `curriculum`:
each row is one learning objective and carries subject, level, pathway,
content strand, sub-strand, topic, objective code, objective text, notes and an
active flag. A row may point to another row through `prerequisite_id` when one
objective needs another first.

The plan:

- **Import**: Admins upload a structured file (CSV or JSON) of learning objectives.
  The importer validates rows and inserts them into `curriculum` (subject,
  level, pathway, content_strand, sub_strand, topic, objective_code,
  objective_text, notes, is_active). No objectives are shipped with the repo.
- **Edit**: An admin table view lists objectives by subject, level, pathway,
  strand and topic. Admins can edit any field and soft-delete via `is_active`.
  Changes are audited (audit table to be added in a later phase).
- **Versioning**: Each import run is recorded with a batch id and timestamp so
  imports can be reviewed or rolled back.
- **Access**: All curriculum writes go through Worker endpoints behind admin role
  checks. The frontend never writes to the database directly.
- **No invented content**: This repo ships no topics or learning objectives. Real
  Singapore curriculum content will be imported by admins.

## Curriculum coverage (Phase 2)

Source: Singapore MOE Primary Mathematics Syllabus, Primary One to Six,
implementation starting with the 2021 Primary One cohort, updated October 2025.
Imported into the `curriculum` table as 288 learning objectives:

- Primary 1: 32 (common)
- Primary 2: 30 (common)
- Primary 3: 34 (common)
- Primary 4: 42 (common)
- Primary 5 Standard: 37
- Primary 6 Standard: 27
- Primary 5 Foundation: 63
- Primary 6 Foundation: 23

Pathway differences follow the syllabus: P1 to P4 are common. P5 and P6 have
both standard and foundation rows where the syllabus separates them. Strands:
Number and Algebra, Measurement and Geometry, Statistics.

Notes on the import:
- Objective codes were assigned by Medhora (for example P3-NA-WHOLE-01). The
  syllabus lists objectives under sub-strands without individual codes, so each
  row's notes field records the original syllabus item number.
- Bullet sub-items under an objective were folded into that objective's text.
- The syllabus item reading "use of ,3" was interpreted as "use of cm3".
- `prerequisite_id` is left null; the syllabus does not list explicit
  prerequisites between objectives.
- P5 Standard has no Statistics rows because the syllabus provides none for that
  level and pathway.

## Open items (later phases)

- Parent sign-up (the guardian link, consent, export and delete screens are built)
- Admin authentication and role enforcement in the Worker
- Curriculum import and editing UI
- Student and parent dashboards
- Adaptive practice and progress tracking
- AI assistance features

## Question generator coverage checks

The deterministic question generator is tested against all 288 imported curriculum
rows. The generator coverage test creates ten questions for each row and checks
that every result has a supported format, a non-empty prompt, two to four worked
steps, a valid self-checking answer, and (for multiple-choice questions) a choice
list containing the correct answer.

Run the full Medhora checks from this directory:

```bash
npm install
npm run verify
```

`npm run verify` runs ESLint, TypeScript type-checking, the complete Vitest
suite (including the 2,880-question curriculum coverage test), and the
production build. The geometry templates use local arithmetic and fixed
mathematical rules; they do not call an AI service.

## Student Google sign-in

The practice page uses Firebase Authentication and Google sign-in. It does not
accept a typed development ID, a query-string UID or an `X-User-Id` header.

Configure the MEDHORA Worker with the same Firebase identity project used by the
P6 pilot:

- `FIREBASE_PROJECT_ID`: the Firebase project ID.
- `FIREBASE_WEB_CONFIG`: the Firebase web app configuration JSON. Keep it in
  Worker configuration, not in the repository. The Worker exposes only
  `apiKey`, `authDomain`, `projectId` and `appId` from this value at
  `GET /api/config`.

The Google provider and the MEDHORA host domain must already be enabled/authorised
in that Firebase project. This task does not change Firebase Console settings.
The browser signs in with Google, obtains a Firebase ID token and sends it as
`Authorization: Bearer <id-token>` to both practice endpoints. The Worker checks
the token signature, issuer, audience, expiry and verified-email claim before
using the Firebase UID for attempt records.

For local development, set `VITE_API_BASE_URL` to the Worker URL in the ignored
local `.env` file. For a local Worker, set the four Worker variables/secrets
listed above. Do not place private credentials in any `VITE_*` variable.


## Public cover and student home

The signed-out public cover follows the NovaStudy visual direction in
`docs/design/reference/nova-study-cover.md`, adapted to MEDHORA's real product:
porcelain and lavender aurora background, dot texture, sticky glass navigation,
centred gradient headline, an illustrative practice preview, bento feature cards,
three learning steps, factual curriculum numbers, a levels/pathways panel, FAQ,
closing pilot banner and multi-column footer. It is responsive down to 390px and
uses the existing React/CSS stack without a remote font dependency.

The cover describes only the available Singapore MOE Primary Mathematics pilot.
Its factual proof points are Primary 1 to 6, Standard and Foundation pathways for
Primary 5 and 6, 288 curriculum learning objectives, instant marking and
step-by-step answers. The algebra question in the dashboard preview is clearly
labelled as an example and not a learner record. There are no invented user
counts, testimonials, ratings, universities, app-store claims, newsletter forms,
or future-subject/workspace claims.

The primary **Create account / Sign in** actions link to the existing
`/practice` flow, which uses the existing Firebase Google sign-in. This cover
change does not alter authentication logic. The navigation, FAQ accordion,
all section links and account links are functional. The signed-in student home
and practice route are preserved.

The authenticated student home still shows its existing honest unavailable
states where no personal learning summary is connected. No learner progress is
fabricated. The cover preview is explicitly illustrative. The public cover and
student home live in `src/pages/LandingPage.tsx`; the responsive cover styles
are in `src/styles/global.css`.


## Saved learning summary and administrator workspace

The signed-in student home requests `GET /api/me/summary` through the MEDHORA Worker. The endpoint verifies the Firebase ID token and returns only the signed-in account's saved practice attempts: total attempts, correct and incorrect answers, distinct topics practised, activity dates and days in the last seven days, up to ten recent attempts, accuracy by topic, and last activity. Accounts must have a saved student profile or have explicitly opted into student practice. An account with no attempts receives zero counts and empty lists. The browser never connects directly to Turso.

The administrator workspace is available at `/admin`. Every `/api/admin/*` endpoint checks the signed-in UID against the existing `users` table and requires an enabled `admin` role. The workspace shows database-backed platform counts, a searchable list of student profiles, and a student detail view with recent attempts and topic accuracy. The only write action is changing a student's Primary level and, for Primary 5–6, Standard or Foundation pathway.

All learner queries use the existing shared Turso database and the existing `medhora_profiles`, `practice_attempts`, `curriculum` and `users` tables. The administrator workspace itself introduces no new table. Student summary queries are scoped to the verified Firebase UID. Administrator list and detail queries use saved MEDHORA student profiles; disabled platform accounts are excluded when a corresponding `users` row exists.

The administrator must already have an enabled `admin` role in the canonical `users` table. Signing in does not grant administrator access.

## Student world: points wallet, Chill corner, Stories, Pet shop and Study circle

The four student areas are real screens with saved data, not placeholders. They share one
points wallet and one ledger; no area keeps its own balance.

- `medhora/migrations/0018_points_and_student_world.sql` adds `points_wallet`, `points_ledger`,
  `chill_sessions`, `chill_completions`, `story_progress`, `pet_ownership`, `pet_inventory`,
  `pet_care_log`, `study_circles`, `study_circle_members`, `study_sessions` and
  `study_circle_cheers`. It is add-only and has not been run against the live database.
- `shared/world.ts` holds the catalogue (activities, chapters, pets, items, study topics,
  cheer messages) and the practice points rule.
- `worker/points.ts` is the only writer of the wallet. `ensureWallet` rebuilds a missing balance
  from saved practice answers, `awardPoints` is idempotent per ledger key, and `spendPoints`
  checks the balance and writes the deduction in one batch.
- `worker/world.ts` is the single `/api/world/*` entry point. It checks the signed-in student
  persona, requires an active guardian consent for anything that earns or spends, and dispatches
  to `chill.ts`, `stories.ts`, `pets.ts` and `studyCircle.ts`.

Earning and spending rules:

| Area | Earns | Spends |
| --- | --- | --- |
| Practice | 10 points correct, 4 points for a saved attempt | - |
| Chill corner | 5 points per calm activity a day, 10 points per finished game | 30 points to open a game session |
| Stories | 15 points per chapter, 25 point story keeper bonus | 25 points to unlock later chapters |
| Pet shop | 5 points for the first care action of a day | snacks 20, comfort 60, wearables 80, pets 0 to 250 |
| Study circle | 10 points for the first finished focus block of a day | - |

Every award and spend is written to `points_ledger` with a unique `(uid, source, source_ref)` key,
so a refresh, a replay or a double tap cannot pay twice. `GET /api/world/wallet` returns the
balance plus the 25 most recent entries and feeds the points popover in the student shell.

Study circles are created by an approved teacher at `/teacher` (or an administrator) and joined
with a six-character code. Members only see totals: the circle's weekly minutes, its member count
and counts of ready-made cheers. There is no free-text chat, no friend list and no learner names.
Points lending and borrowing stays a separate feature (TASK-115 follow-on) and is not implemented
inside the circle.

## Teacher workspace

The teacher workspace is available at `/teacher`. It requires an enabled account with an active teacher approval. An administrator grants that approval from `/admin/accounts`, or by approving a pending enrollment request as `teacher`; the same account screen can revoke it. The workspace shows the approved teacher state, the teacher's classes and rosters, and the class study circles. Assignments, class reports and messages remain future work.

A teacher creates a class and shares its six-character join code. A learner joins from `My class` in the student shell. The roster shows the learner's display name, primary level and join date only; answers, scores, age and contact details are never included. A learner can leave a class, and the teacher can no longer see that learner on the roster.

The canonical `users.role` check predates the teacher role, so teacher approval is stored in the add-only `teacher_accounts` table (`medhora/migrations/0017_teacher_accounts.sql`). Classes and memberships are stored in the add-only `classes` and `class_members` tables (`medhora/migrations/0019_classes.sql`). The Worker resolves the effective role as `teacher` when an enabled account has an active grant, while an `admin` role still takes precedence. `GET /api/me` returns that effective role. Signing in does not grant teacher access.

| Call | What it does |
|---|---|
| `GET /api/classes/owned` | Teacher/admin only. Returns the caller's open classes with join codes and member counts. |
| `POST /api/classes` | Teacher/admin only. Creates a class from `{ name }` and returns its join code. |
| `GET /api/classes/:id/roster` | Teacher/admin only. Returns the caller's class roster with display name, primary level and join date. Another teacher's class answers 404. |
| `GET /api/classes/mine` | Student only. Returns the classes the signed-in learner has joined. |
| `POST /api/classes/join` | Student only. Joins a class with `{ code }`; a repeat join is idempotent. |
| `POST /api/classes/leave` | Student only. Leaves one class with `{ classId }`. |

## Reviewer workspace

The reviewer workspace at `/reviewer` requires an enabled `reviewer` or `admin`
role. Reviewers can see the topic queue, sign off one question at a time with a
comment, inspect the reported generated questions, and sample generated questions
that were actually served. Sign-off records the reviewer UID, decision, comment
and time. Batch sign-off remains an existing tool and is not added by this task.

| Call | What it does |
|---|---|
| `GET /api/review-reports?limit=20` | Returns `{ reports }` for generated items marked for review. It shows the item id, objective id, template id and version, and parameters only. |
| `GET /api/review-samples?limit=10` | Returns `{ samples }` for generated items with a served count above zero, so only served questions are sampled. |

Both calls are reviewer/admin only: a signed-out caller gets 401, another role
gets 403, and a limit outside 1–50 gets 400. The list never joins a learner id,
child name, account or answer. The add-only migration
`medhora/migrations/0016_generated_items.sql` provides the shared
`generated_items` log; it adds no child data and changes no existing table.

## What to do next page

`/next-steps` tells the signed-in child what to do next in plain words: a topic to
have another go at, a topic to keep going with, or a topic not tried yet. Each step
is one sentence and one button, and the button opens `/practice?topic=<topic>` so
the child lands on that topic. The student shell links to the page from its side
navigation. A child with no released topics sees a short message and a link to
`/practice`.

The page reads `GET /api/me/next-steps` from the MEDHORA Worker in `medhora/worker`.

| Rule | How it is met |
|---|---|
| Signed out | 401 and the page asks the visitor to sign in |
| Not a student | 403 and the page says next steps are not available for the account |
| Another learner | Ignored: the learner id comes only from the verified token, and a `learnerId` in the query string never reaches SQL |
| Wording | One plain sentence per step: no objective codes, no mastery states, no internal words, and no weak, slow, behind or ranking words; tests fail on those words |
| Source of steps | Saved answers in `practice_attempts`, joined to the child's level and pathway topics in `curriculum` |
| Order | Weakest topic first, then a topic to keep going, then a topic never tried, at most three steps |

The reply holds `steps[]` with `kind` (`try-again`, `keep-going` or `new-topic`),
`topic`, `sentence`, `correct` and `total`. No new table or migration is needed.

## Pause and resume a lesson

A child can pause a practice lesson at any moment with **Pause lesson**, close the
tab, and come back later to the same task. The page reads the saved place when it
opens and shows a **Pick up where you left off** card with the topic, the question
number, whether hint steps are saved and the answer the child had typed. **Continue
lesson** opens that same task again, at the same hint step, with the draft in the
answer box. **Start something else** throws the place away.

The place is saved by the MEDHORA Worker in `medhora/worker/resume.ts`:

| Call | What it does |
|---|---|
| `GET /api/me/practice-resume` | Returns `{ place }`, with the topic title and the stored question, or `{ place: null }` |
| `PUT /api/me/practice-resume` | Saves `{ attemptId, method, questionNumber, guidedStep, answerDraft }` for the signed-in child |
| `DELETE /api/me/practice-resume` | Clears the place when the lesson finishes or the child starts something else |

| Rule | How it is met |
|---|---|
| Same task | The saved attempt id points at the server-stored question in `practice_questions`, so a resume shows exactly the question the child left, not a new one |
| Same hint place | `guidedStep` counts the hint steps the child had revealed; a resume shows those steps again and leaves the next one to reveal |
| Same answer draft | The typed answer is kept, up to 200 characters, and is trimmed before it is saved |
| Own work only | The learner id comes from the verified token, and a place is only accepted for an attempt that is open on that account, so another child's task id returns 404 |
| Closed tasks | A place whose task was answered or deleted is dropped on read, so the child is never offered a finished question |
| Fail closed | 503 without sign-in configuration, 401 without a token, 403 without a student profile or active guardian consent, 400 for an unusable place |
| No noise | The page saves at most one place every 700 ms while the child types, rather than one per keystroke |
| Honest fallback | If the place cannot be saved the page says so and the lesson carries on |

Saving needs the add-only migration `medhora/migrations/0015_practice_resume.sql`,
one row per child. Until it runs the lesson still works: the read returns no place
and the write reports `saved: false`, which the page turns into a plain note.

## Report a question (TASK-036)

Every served question shows **Report this question**. It opens a short panel with
five fixed reasons and no text box, so a child can only pick a reason. The page
posts `{ itemId, reason }` to `POST /api/report` and shows a thank-you note; a
second report for the same question on the same day shows "already reported".

| Rule | How it is met |
|---|---|
| One tap to start | The link sits under every served question and is always available |
| Fixed reasons | `src/lib/reportReasons.ts` holds the same five ids the API accepts |
| No free text | The panel has radio buttons only; the API rejects any other body field |
| No child data in the queue | The page sends the served attempt id as `itemId`; the API keys the report by a per-day hash and stores only item id, objective id, reason, status and time |
| Honest failure | A failed send keeps the panel open and shows a short message; the lesson carries on |
| No noise | One report per child per question per day; the API answers the repeat with `duplicate: true` |

The route lives in the unified API Worker (`api/worker/routes/report.ts`). The
MEDHORA Worker does not proxy it yet, so the button needs the API cutover
(`VITE_API_BASE_URL` pointing at the unified API) before it works in the live app.

## Privacy notice and terms of use

`/privacy` and `/terms` publish the two documents in `docs/PRIVACY_NOTICE.md` and
`docs/TERMS_OF_USE.md` inside the app, so a parent can read them without a GitHub
account. The wording lives in `docs/` and nowhere else: `scripts/generateLegalContent.mjs`
turns the markdown into `src/content/legal.generated.ts`, and `tests/legal-content.test.ts`
fails when the generated file and the documents disagree. Change the words in
`docs/`, then run `npm run legal:content`. `npm run legal:check` reports drift without
writing.

`LegalLinks` puts the two links on every screen where a person agrees to something:
the sign-in card, the parent dashboard (including the consent prompt), the consent
screen a child sees while waiting for a parent, the footer, and both documents
themselves. The pages are plain text with a back link, so they work signed out.
## Support Medhora (donations)

The **Support Medhora** button in the student shell (sidebar and account menu) opens an honest
modal that leads to `/donate`. Donations are voluntary, they are for grown-up accounts only, and
they never change a child's lessons, points or progress. The full model, the status table, the
privacy notes and the activation checklist live in `docs/DONATIONS.md`.

`/donate` reads `GET /api/donations/causes` and `GET /api/donations/me` through the MEDHORA Worker.
A guardian or parent chooses a funding purpose, chooses an amount, reviews the recipient, amount,
currency and payment status, then confirms or cancels. Confirming creates a record with a reference
such as `MDH-ABC123` in the `awaiting_transfer` state; the donor sends a PayNow transfer in their own
bank app and then says so. Only an administrator can mark a transfer received, from
`/admin/donations`. The donor's page and totals follow that record.

| Call | Who | What it does |
|---|---|---|
| `GET /api/donations/causes` | Any signed-in account | Active causes, whether payments are open, and whether this account may donate |
| `GET /api/donations/me` | Any signed-in account | This account's donations and totals; the PayNow details only for an adult while payments are open |
| `POST /api/donations` | Guardian, parent or admin | Creates one record from `{ causeId, amountCents, idempotencyKey }` |
| `POST /api/donations/:id/submitted` | The donor | Records that the transfer was sent, with an optional short bank reference |
| `POST /api/donations/:id/cancel` | The donor | Cancels a record that is still waiting for a transfer |
| `GET /api/admin/donations` | Administrator | Every record with totals, optionally filtered by status |
| `GET /api/admin/donations/:id` | Administrator | One record with its event history |
| `POST /api/admin/donations/:id/verify` | Administrator | Marks the transfer received |
| `POST /api/admin/donations/:id/reject` | Administrator | Marks it not matched; a note is required |
| `POST /api/admin/donations/:id/refund` | Administrator | Marks a received donation refunded |

| Rule | How it is met |
|---|---|
| Grown-ups only | The server refuses a student, teacher or reviewer account with 403 `ADULT_REQUIRED`, and a disabled account with 403 |
| Voluntary and pressure-free | A child sees the purposes with no amount and no button; there is no public total, leaderboard, badge or reminder |
| No card details | No field accepts a card, CVV or bank credential; the only payment route is a PayNow transfer the donor makes in their own bank app |
| Honest status | A donation is `verified` only after an administrator checks the transfer; the donor page says plainly that it is not paid yet |
| Atomic and idempotent | The record and its `created` event are written in one batch; a unique `(donor_uid, idempotency_key)` pair makes a retry return the first record; each status change is a guarded update plus its event |
| Private | Every donor query is scoped to the verified uid, so another donor's id returns 404; the administrator list shows a truncated uid, never a child's details |
| Fail closed | Payments are off unless `DONATIONS_LIVE=1` and `DONATION_PAYNOW_NUMBER` are configured; while off, `POST /api/donations` returns 409 `PAYMENTS_DISABLED` |

The tables come from the add-only migration `medhora/migrations/0019_donations.sql`
(`donation_causes`, `donations`, `donation_events`). It has not been run on Turso yet. Set the PayNow
destination as Worker secrets (`DONATION_PAYNOW_NUMBER`, `DONATION_PAYNOW_NAME`, `DONATIONS_LIVE`),
never in source. Do not switch payments on until the owner completes the approvals listed in
`docs/DONATIONS.md` section 9.
