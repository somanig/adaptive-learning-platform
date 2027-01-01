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

## Change history for administrators (TASK-081)

The administrator workspace has a "Who changed what" panel. It calls `GET /api/admin/audit` on the MEDHORA Worker, which the same enabled-`admin` check guards as the rest of `/api/admin/*`.

Each row shows the time, the adult who made the change, what changed and a reference to the changed object. The panel filters by kind and pages backwards with a `before` cursor, fifty rows at a time:

```
GET /api/admin/audit?kind=role&limit=50&before=2027-01-01T09:30:00.000Z
```

| Kind | Written when | Action codes | Reference |
|---|---|---|---|
| `role` | An admin approves or denies an enrollment request | `role.approved`, `role.denied` | The account whose role changed |
| `link` | A guardian links a child with a link code | `link.created` | The `guardian_links` row id |
| `release` | A reviewer or admin releases or withdraws a topic | `release.released`, `release.withdrawn` | The topic, shown by its objective |
| `report` | A reviewer report decision | `report.*` | The question |

`role` and `link` rows live in the `audit_trail` table added by `migrations/0014_audit_trail.sql`. The row is written in the same batch as the change it describes, so a change without its history line cannot happen. Release rows are read from the existing `release_audit` ledger through a union, so one history is shown without copying rows twice. `report` is in the kind list and the viewer already renders it; the reviewer report table is TASK-052 and is not on `main` yet, so no writer exists today.

### What a row never holds

A row keeps the acting adult's account id (and their saved name when there is one), a short action code, a reference to the changed object and a small details object. The guardian link row names the link, not the child. Details are cleaned before they are stored: only a fixed key list is kept, a text value holding an `@`, a run of six or more digits or anything that is not a short token is dropped, and a number is kept only when it is a small whole number. A reference that looks like an email address is refused with an error.

Earlier `link` rows written before this change do not exist, so the panel starts empty on the live database. Nothing is backfilled.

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
