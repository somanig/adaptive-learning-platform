# MEDHORA

Free AI-assisted maths learning platform for Singapore Primary 1 to 6.

**Medhora is completely free.** There are no subscriptions, paywalls, trials or paid tiers — for students, parents or teachers.

Tagline: *Learn Smarter. Grow Further.*

## Stack

- Web app: React + TypeScript + Vite
- Backend: Cloudflare Workers
- Database: Turso (libSQL), accessed only from server code
- Authentication: Firebase Authentication (wired in a later phase)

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

   Set `VITE_API_BASE_URL` for the web app. Keep all secrets server-side.

3. Run the web app:

   ```bash
   npm run dev
   ```

4. Run the Worker locally:

   ```bash
   npm run worker:dev
   ```

   Set Worker secrets with `wrangler secret put TURSO_DATABASE_URL` and
   `wrangler secret put TURSO_AUTH_TOKEN`.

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

- Firebase Authentication sign-in and sign-up flows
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
