# MEDHORA

An adaptive learning platform designed to grow across subjects and school stages, from Primary through Secondary. The first available learning experience is Singapore Primary Mathematics practice.

**The current MEDHORA Primary Mathematics pilot is free to use.** Broader subjects, school stages and parent/teacher experiences are not part of the available pilot.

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

- Parent sign-up, guardian consent and parent/admin screens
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

All learner queries use the existing shared Turso database and the existing `medhora_profiles`, `practice_attempts`, `curriculum` and `users` tables. No new database or migration is introduced. Student summary queries are scoped to the verified Firebase UID. Administrator list and detail queries use saved MEDHORA student profiles; disabled platform accounts are excluded when a corresponding `users` row exists.

The administrator must already have an enabled `admin` role in the canonical `users` table. Signing in does not grant administrator access.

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

## Short animated tutorials

Every child has a **Videos** space with short animated tutorials, one for each
starting topic. The tutorials are drawn by the app itself in the browser, so no
video file, no poster image and no third-party player is stored in or loaded by
the repository. Nothing is fetched from outside, and the tutorials work offline.

| Piece | Where | What it does |
|---|---|---|
| Tutorial list | `medhora/src/lib/tutorials.ts` | One entry per topic: title, curriculum topic, level, pathway, one-sentence goal and four or five steps |
| Player | `medhora/src/components/TutorialPlayer.tsx` | Step picture, caption, play, pause, previous step, next step, progress bar and a full transcript |
| Library | `medhora/src/components/TutorialLibrary.tsx` | Level picker, one card per tutorial, the player opens inside the card |
| Styles | `medhora/src/styles/tutorials.css` | Stage, pictures, controls and the still mode for reduced motion |

| Rule | How it is met |
|---|---|
| Short | Each tutorial is three to eight steps, each step is at most twelve seconds, and no tutorial runs past a minute. A test holds these limits |
| Per topic | A tutorial names a real curriculum topic at its own level and pathway; a test checks each one against the curriculum data files, so a tutorial can never drift off the syllabus |
| Listed in the app | The **Videos** space in the student shell shows the library; the level picker follows the child's own level and pathway first |
| Nothing in the repo | The pictures are SVG drawn from the step data, so there is no MP4, no GIF and no poster file, and no `iframe` to an outside host |
| Plain words | Captions are full sentences without internal words: no objective codes, no mastery states, no difficulty bands, no ability labels. A test scans every caption and goal |
| Readable without sound | Every step has a caption shown on screen and a transcript under the player, and each picture carries a text alternative |
| Calm | The player starts paused, only moves when the child asks, respects `prefers-reduced-motion`, and keeps the controls as ordinary buttons for keyboard use |

Longer lesson videos from other teachers stay where they were: under each topic on
the Practice page, from the topic video catalogue. The library says so in one plain
sentence, so a child knows which videos are Medhora's own short animations and
which are lessons from another teacher.

Adding a tutorial is a data change: add one entry to `tutorials` with its topic,
level, pathway, goal and steps. No build step, upload or deployment is needed, and
the tests will run the new entry through the same rules.

## Backup and restore drill

The drill proves that a backup restores. It runs the backup guard from
`api/backup`, takes a backup, restores it into a fresh local copy, and compares
the table list, the row counts and the rows at each end of every table (spot
rows). It also proves the guard marker survived and that the drill refuses to
restore into the live database.

| File | What it does |
|---|---|
| `scripts/backup-guard-step.ts` | Runs the shared guard and records one restore point |
| `scripts/backup-database.mjs` | Dumps every table and signs the dump, with spot-row digests in the manifest |
| `scripts/restore-database.mjs` | Restores into a fresh copy and compares counts and spot rows |
| `scripts/backup-restore-drill.mjs` | Guard, backup, restore, compare, refuse the live target, clean up, write the report |
| `scripts/make-drill-fixture.mjs` | Builds a small synthetic database for a local drill |

Run a local drill on made-up rows only:

```bash
npm run drill:fixture -- --out /tmp/medhora-drill/source.db
TURSO_DATABASE_URL=file:/tmp/medhora-drill/source.db \
  npm run backup:drill -- --out /tmp/medhora-drill/work --report /tmp/medhora-drill/report.md
```

A remote database needs `--confirm-live-guard`, because the guard writes one
restore point row. The output never holds a row value, a token or a URL with a
secret. See [the drill report](../docs/BACKUP_RESTORE_DRILL.md).
