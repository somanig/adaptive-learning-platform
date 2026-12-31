# MEDHORA

An adaptive learning platform designed to grow across subjects and school stages, from Primary through Secondary. The first available learning experience is Singapore Primary Mathematics practice.

**Medhora is completely free.** There are no subscriptions, paywalls, trials or paid tiers — for students, parents or teachers.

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


## Student learning summary and administrator workspace

The signed-in student home calls `GET /api/me/summary` with the Firebase ID token.
The Worker scopes every attempt query to the verified Firebase UID and returns saved
attempt totals, correct/incorrect counts, distinct curriculum objectives practised,
activity days and dates in the last seven days, up to ten recent attempts, topic
accuracy, and last activity. An account must be an enabled `student` in the shared
`users` table. An empty learner history returns zero counts and empty lists; the
browser never connects directly to Turso.

The administrator workspace is available at `/admin`. The Worker checks the
verified account against the shared `users` table and requires an enabled
`admin` role for every `/api/admin/*` route. It provides live aggregate counts,
a searchable list of enabled students, and a student detail view with saved
attempts, topic accuracy and last activity. The only write operation is
`PATCH /api/admin/students/:uid/profile`, which validates and updates a student's
Primary level and, for Primary 5–6, Standard or Foundation pathway. The dashboard
is read-only otherwise. All queries use the existing shared Turso database and
existing `practice_attempts`, `users`, `account_profiles`, `student_profiles`
and `curriculum` tables; no parallel database or migration is introduced.

Student and administrator APIs send `Authorization: Bearer <Firebase ID token>`.
For administrator access, an existing enabled admin account must already be
provisioned in the canonical `users` table. No role is granted by signing in.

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

The public MEDHORA cover uses a light, airy lavender-and-white visual style with responsive navigation, a subject overview, parent/guardian and educator pathways, the learning approach, adaptive-learning explanation, FAQ and clear sign-in entry point. It presents Primary and Secondary education and multiple subjects as the platform's wider direction without claiming that future learning areas are already available. Parent and educator workspaces are explicitly labelled as in development.

Mathematics practice is the first available learning experience. Science, English and Secondary pathways are described as planned expansion areas. The page does not use invented testimonials, ratings or learner statistics.

When an authenticated student opens the home page, it shows that student's signed-in identity and a responsive dashboard following the reference hierarchy: account header, level/subject entry points, four learning snapshot cards, next practice step, topic overview, recent activity, practice guidance, weekly activity, worked-example entry point, learning principle and free-learning statement. Snapshot, topic, activity and weekly sections clearly say when personal data is not connected; no learner name, score, streak, percentage, completed day or activity is fabricated. Level selection and Mathematics practice continue through the existing practice route.

Important data limitation: the current Medhora Worker exposes authenticated practice question and answer endpoints, but no read endpoint for a student's saved attempts or learning summary. TASK-004 is front-end-only and explicitly prohibits Worker/API changes. Therefore the dashboard cannot yet populate real progress for any signed-in student. The UI keeps those sections honest until a separately assigned backend task provides a user-scoped summary endpoint. It does not query Turso from the browser or introduce another database.

The public cover includes parent/guardian and educator pathways, both clearly labelled as in development. The cover and home are implemented in `src/pages/LandingPage.tsx`, with responsive styles in `src/styles/global.css`.
