# MEDHORA adaptive app (`app/`)

Handover notes for the standalone MEDHORA demo build that lives in this folder.

## What this is

- One Express server (`app/server/`) plus one React single-page app (`app/web/`), served together on one port.
- Four signed-in areas: **student** (adaptive maths practice), **guardian** (link a child, consent, export, delete), **reviewer** (sign off and release questions), **admin** (people, releases, switches, audit, monitoring).
- Maths practice for Singapore Primary 1 to 6. Practice questions are generated from approved templates and move a learner towards mastery; only a released bank question answered in a "check" session can confirm mastery (`app/server/learning.ts`, rules in `api/learning/`).
- Storage is SQLite through Node's built-in `node:sqlite` (`app/server/db/database.ts`). Add-only SQL migrations in `app/server/migrations/`.
- **Synthetic demo data only.** Every account, question and answer comes from `app/server/seed.ts`. Nothing here calls a live service.

## The wider app (added on top of the four areas)

- **Subjects.** Maths, English and Science (`app/server/engage.ts`, seeded in `app/server/seedFeatures.ts`). The subject tab strip sits under the header on every screen; the chosen subject is kept in `localStorage` and sent with each practice request (`?subject=`). Practice, video lessons and worked examples all follow it.
- **Practice methods.** `practise`, `check`, `flashcards`, `timed` (60-second sprint), `mixed` (any subject), `worked` (steps first) and `video` (lesson first). `session_type` still records only `practice`/`check`, so only a check can confirm mastery; the method is stored on the attempt in `attempts.method` (`app/server/practice.ts`).
- **Video lessons.** `lessons` table, one or two per subject and level, opened in a new tab. Links are the provider's own topic page (Khan Academy unit pages) or a YouTube search for the exact topic, so no link can rot into a wrong video. They are not hard-coded video ids.
- **Chill corner.** Three timed breaks; each completed break is logged in `calm_sessions` and earns a coin (`/api/calm`).
- **Stories.** One short story per subject and level with one question; a correct answer earns three coins (`/api/stories`).
- **Pet shop.** Coins come from correct answers (+2), calm breaks (+1) and story answers (+3), all in `coin_ledger`. Pets are bought from the catalogue in `pets` (`/api/pets`, `/api/pets/buy`).
- **Friends and the study circle.** A learner invites friends by their app name, up to **five** active friendships (`MAX_FRIENDS` in `app/server/social.ts`), accepts or declines, and studies in rooms. A room has a code, members and a short message board; only the owner's accepted friends may join with the code.
- **Teacher view.** Teacher capability lives on the account (`users.is_teacher`), not on the role, so one person can be both a parent and a teacher. A teacher adds a learner with the code from the learner's practice screen and sees practice activity only — never answers or hints (`/api/teacher/class`).
- **Updates.** `announcements` with an audience (`all`/`students`/`parents`/`teachers`) and a kind (`update`/`upcoming`). Everyone sees the notices for their group on the home screen and on `/updates`; teachers and admins can post. An "upcoming" notice is visible as soon as it is posted; its date is the date of the event.
- **Donations.** A demo ledger (`donations`), a public summary and a pledge form on `/donate`. **No card is charged and no money moves** — there is no payment provider in this build.
- **Profile and the role-lock rule** (`app/server/roles.ts`, `/api/me/*`):
  - A **student** stays a student: `/api/me/role` refuses with 403. Name, level, email and passcode can still be changed.
  - A **parent** and a **teacher** can switch between those two as often as they like, because many people are both.
  - An **admin** can view the app as any role, including student, and always switch back: admin accounts keep `chosen_role = 'admin'` while they are viewing as something else.
  - A **reviewer** keeps the reviewer role; an admin can change it.
- **Admin sign in.** `/api/auth/admin-sign-in` accepts only the two school addresses in `ADMIN_EMAILS` (`app/server/roles.ts`): `somanipoojasg@gmail.com` and `gksomani@gmail.com`. No other account can be promoted to admin — `/api/admin/users/:id/role` refuses when the target's email is not on that list. The seeded demo passcodes for those two accounts are `medhora-admin-1` and `medhora-admin-2`; change them on the **Me** screen after the first sign-in.

## Requirements

- **Node 24** — the server imports `node:sqlite` (`DatabaseSync`) directly, and `app/package.json` pins `@types/node` to `^24`. (Commands below were also run on the Node 22.23.5 sandbox, where `node:sqlite` prints an `ExperimentalWarning`.)
- npm. The folder has **no lockfile** (`package-lock.json`, `yarn.lock`, `pnpm-lock.yaml` are all absent), so installs resolve fresh.

## Install

```bash
cd app
npm install --no-audit --no-fund --legacy-peer-deps
```

npm writes a `package-lock.json` unless you add `--no-package-lock`; this folder keeps no lockfile.

## Run

```bash
cd app
npm run dev        # tsx watch --clear-screen=false server/main.ts
```

- Listens on `0.0.0.0:3000` by default; open `http://localhost:3000`.
- `PORT` and `HOST` override the listen address (`app/server/main.ts`).
- In development `main.ts` starts Vite in middleware mode with HMR, so the browser gets the React app from the same port as `/api`.
- `npm start` runs the same server without watch (`tsx server/main.ts`).

### Production build path

```bash
cd app
npx vite build                     # writes app/dist (vite.config.ts: root web/, outDir ../dist)
NODE_ENV=production npx tsx server/main.ts
```

With `NODE_ENV=production` the server skips Vite and serves `app/dist` statically, with an SPA fallback to `dist/index.html` for any non-`/api` path (`app/server/main.ts`). Vite is a devDependency, so `dist/` must be built before running in production.

### First start

On start the server:

1. opens the SQLite file (creating `app/data/` and the file if missing),
2. applies pending migrations, taking a backup restore point first,
3. seeds the synthetic demo data when the `users` table is empty.

Expected console output on an empty database:

```
migrations applied: 0001_init, 0002_indexes (restore point <path>/medhora.db.backup-<timestamp>)
demo data seeded (synthetic only)
MEDHORA app listening on http://0.0.0.0:3000
```

`npm run seed` (`app/server/seedCli.ts`) does the migration + seed steps explicitly and prints what it did. Seeding is a no-op once any user exists.

## Demo accounts

All of them come from `app/server/seed.ts` (`USERS` / `DEMO_PASSCODES`) and `app/server/seedFeatures.ts`. Passcodes are scrypt-hashed at seed time.

| Username | Passcode | Role | Seeded state |
| --- | --- | --- | --- |
| `admin.demo` | `demo-admin-1` | admin | Admin (demo) |
| `somanipoojasg@gmail.com` | `medhora-admin-1` | admin | School admin address; signs in on the **Admin sign in** tab |
| `gksomani@gmail.com` | `medhora-admin-2` | admin | School admin address; signs in on the **Admin sign in** tab |
| `reviewer.demo` | `demo-reviewer-1` | reviewer | Reviewer (demo) |
| `guardian.demo` | `demo-guardian-1` | guardian | Guardian One (demo), no child linked yet |
| `guardian.two` | `demo-guardian-2` | guardian | Guardian Two (demo), linked to Learner Two with practice and tutor consent granted |
| `teacher.demo` | `demo-teacher-1` | guardian, `is_teacher = 1` | Teacher Demo (demo), Learner Two already in their class |
| `student.demo` | `demo-student-1` | student | Learner One (demo), P6, not linked; share code `FROG-2468` |
| `student.two` | `demo-student-2` | student | Learner Two (demo), P6, linked, friends with Learner One and in the seeded study room `STUDY-42` |

The sign-in screen (`app/web/src/pages/SignIn.tsx`) shows one-click buttons for `student.demo`, `student.two`, `guardian.demo`, `teacher.demo`, `reviewer.demo` and `admin.demo`; the two admin email accounts are not on that list and sign in through the **Admin sign in** tab.

Other seeded state worth knowing when demoing:

- Share codes: `FROG-2468` is active for Learner One, `OWL-1357` is already used for Learner Two (`link_codes`). A guardian links a child by typing the active code in the family area.
- Feature flags on: `student.practice`, `guardian.portal`, `reviewer.screens`, `admin.screens`, `generation.global`. `tutor.enabled` stays **off**, so the "Ask for a hint" card is hidden until an admin switches it on.
- Content: 3 topics, 4 objectives (`P6-FR-01` released, `P6-FR-02` draft, `P1-WN-01` and `P3-WN-01` approved), 8 bank questions (4 released, 4 draft), 3 approved templates (`add_unlike_fractions`, `add_within_20`, `times_table_6_to_9`).

## Pages

Routing is a small hand-written router (`app/web/src/router.tsx`); the page switch and nav are in `app/web/src/App.tsx`. Without a session every path shows the sign-in screen.

| Path | Page | Roles that see it in the nav |
| --- | --- | --- |
| `/` | Home (`Home.tsx`) | all signed-in |
| `/student` | Practise (`StudentPractice.tsx`) — practice/check session, report a question, optional hint card | student |
| `/student/progress` | My progress (`StudentProgress.tsx`) — mastery labels and "come back to this" | student |
| `/guardian` | Family area (`Guardian.tsx`) — link child, grant/withdraw practice and helper consent, download copy, delete account | guardian |
| `/reviewer` | Content review (`Reviewer.tsx`) — release, queue, sign-off, reported questions, generated samples | reviewer, admin |
| `/admin` | Admin dashboard (`AdminDashboard.tsx`) | admin |
| `/admin/users` | People and roles (`AdminUsers.tsx`) | admin |
| `/admin/releases` | Releases (`AdminReleases.tsx`) | admin |
| `/admin/flags` | Switches (`AdminFlags.tsx`) | admin |
| `/admin/audit` | Audit (`AdminAudit.tsx`) | admin |
| `/admin/monitoring` | Monitoring (`AdminMonitoring.tsx`) | admin |

The page components are rendered by path, so a page can still be reached directly by URL; the server-side role check on each API call is what actually enforces access (see `app/docs/SAFETY_REVIEW.md`).

## API surface

All routes are registered in `app/server/routes.ts`. Every route that touches learner or content data declares its allowed roles; `bucket` is the rate-limit bucket (see below) and `flag` is a feature-flag gate. Errors are always `{"error":{"code","message"}}` (`app/server/errors.ts`).

Public (no session, no roles):

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/health` | `{"ok":true,"app":"medhora"}` |
| POST | `/api/auth/sign-in` | body `{username, passcode}`; per-IP limit; sets the `medhora_session` cookie |
| POST | `/api/auth/sign-out` | deletes the session row, clears the cookie |
| GET | `/api/auth/me` | `{user}` or `{user:null}` |

Signed in (any role), bucket `read`:

| Method | Path | Roles |
| --- | --- | --- |
| GET | `/api/me/profile` | student, guardian, reviewer, admin |
| GET | `/api/content/topics` | student, guardian, reviewer, admin |
| GET | `/api/content/objectives?level=P1..P6` | student, guardian, reviewer, admin |
| GET | `/api/content/questions/:id` | reviewer, admin |

Student:

| Method | Path | Bucket | Notes |
| --- | --- | --- | --- |
| GET | `/api/student/status` | – | gate result, share code when unlinked, consent summary, practice/tutor flags |
| POST | `/api/student/link-code` | `write` | returns the student's active share code |
| GET | `/api/practice/next?session=practice\|check` | `answer` | generated practice item, or least-attempted released bank item for a check |
| POST | `/api/practice/answer` | `answer` | body `{attemptId, questionId, answer, sessionType, hintsUsed}`; idempotent per `attemptId` |
| GET | `/api/progress` | `read` | mastery items plus `comeBackTo` |
| GET | `/api/reports/reasons` | `read` | the six fixed report reasons |
| POST | `/api/reports` | `report` | body `{questionId, reason}`; no free text |
| POST | `/api/tutor/ask` | `tutor` | body `{questionId, message}`; needs the `tutor.enabled` flag and tutor consent |

Guardian (all require role `guardian` and the `guardian.portal` flag):

| Method | Path | Bucket | Notes |
| --- | --- | --- | --- |
| GET | `/api/guardian/children` | `read` | linked children with consent, share code, progress |
| POST | `/api/guardian/link` | `write` | body `{code}` |
| POST | `/api/guardian/consent` | `write` | body `{studentId, scope: practice\|tutor\|all, action: grant\|withdraw}` |
| POST | `/api/guardian/export` | `export` | body `{studentId}`; JSON copy of that child's records |
| POST | `/api/guardian/delete` | `write` | body `{studentId, confirm:true}` |

Reviewer and admin (role `reviewer` or `admin`, flag `reviewer.screens`):

| Method | Path | Bucket | Notes |
| --- | --- | --- | --- |
| GET | `/api/review/queue?limit&cursor` | `read` | draft/in-review bank questions, keyset paged |
| GET | `/api/review/objectives` | `read` | per-objective sign-off counts |
| POST | `/api/review/decision` | `write` | body `{questionId, decision: approved\|rejected, note?}`; one sign-off per question |
| GET | `/api/review/reports?limit` | `read` | reported questions (question + reason only) |
| GET | `/api/review/samples?limit` | `read` | logged generated questions with template and parameters |
| POST | `/api/review/release` | `write` | body `{objectiveId}`; refuses until every bank question has one sign-off and none is rejected |

Admin (role `admin`; these routes check the role only — the `admin.screens` flag exists but no admin route reads it):

| Method | Path | Bucket | Notes |
| --- | --- | --- | --- |
| GET | `/api/admin/users?limit&cursor` | `read` | keyset paged |
| POST | `/api/admin/users/:id/role` | `write` | body `{role}`; refuses to demote the last admin |
| POST | `/api/admin/users/:id/enabled` | `write` | body `{enabled}`; refuses to disable the last admin |
| GET | `/api/admin/dashboard` | `read` | counts plus monitoring snapshot |
| GET | `/api/admin/releases?limit` | `read` | release/withdraw history |
| POST | `/api/admin/withdraw` | `write` | body `{objectiveId}` |
| GET | `/api/admin/audit?limit` | `read` | action, actor user id, target id or `ref-…` hash, time |
| GET | `/api/admin/flags` | `read` | switches, known names, objectives; writes a `flags.read` audit line |
| POST | `/api/admin/flags` | `write` | body `{name, enabled, scopeType: global\|objective, scopeId?}` |
| GET | `/api/admin/monitoring` | `read` | metrics and alert states |

Anything else under `/api` returns `404 not_found`.

## Configuration

### Environment variables

The server and scripts read exactly these (`grep process.env app/server app/scripts`). There is no `.env` loader and no `dotenv` dependency: set them in the shell or in the process manager.

| Variable | Read in | Default | Effect |
| --- | --- | --- | --- |
| `MEDHORA_DB_PATH` | `server/main.ts`, `server/seedCli.ts`, `scripts/backup-db.ts`, `scripts/restore-into-scratch.ts` | `<app>/data/medhora.db` | SQLite file the app opens, seeds and backs up |
| `NODE_ENV` | `server/main.ts` | unset | `production` serves `app/dist`; anything else runs Vite in middleware mode |
| `PORT` | `server/main.ts` | `3000` | HTTP listen port (`Number(...)`) |
| `HOST` | `server/main.ts` | `0.0.0.0` | HTTP bind address |
| `MEDHORA_SCRATCH_DB` | `scripts/restore-into-scratch.ts` | `<app>/data/scratch-restore.db` | target file for the restore drill; the script refuses to write over the working database |

### Feature flags (database, not environment)

Flags live in the `feature_flags` table and default to **off** when there is no row (`app/server/flags.ts`, `isFlagOn`). Only an admin can switch one on; each change writes an audit line.

| Flag | Used by |
| --- | --- |
| `student.practice` | `evaluatePracticeGate` — practice is blocked with reason `flag_off` when off |
| `guardian.portal` | all five `/api/guardian/*` routes |
| `reviewer.screens` | all six `/api/review/*` routes |
| `admin.screens` | seeded on, but no route consults it |
| `tutor.enabled` | `askTutor` — returns `403 flag_off` when off |
| `generation.global` | `generationAllowed` — global kill switch for template generation |
| `generation.objective.<objectiveId>` | per-objective generation override; missing row means allowed when the global flag is on |

### Tutor settings (code, not environment)

`app/server/tutor.ts`: needs the `tutor.enabled` flag **and** tutor consent; hint level is derived from how many attempts the student already has on that question (`0 → 1 → 2`, where level 2 includes the answer); the message is passed through `stripPersonalData` before it is stored; replies are fixed local hint text. There is no external model or network call.

### Rate limits (code, not environment)

`app/server/rateLimit.ts` (`LIMITS`) with an in-process sliding window. A bucket that is not listed is refused. Routes pass one key per request — `user:<id>` when signed in, otherwise `ip:<address>`; sign-in additionally checks the `signIn` bucket per address. `app.set('trust proxy', true)` is on, so `req.ip` follows `X-Forwarded-For`.

| Bucket | Limit | Window |
| --- | --- | --- |
| `signIn` | 6 | 60 s |
| `report` | 5 | 60 s |
| `export` | 3 | 1 h |
| `answer` | 60 | 60 s |
| `tutor` | 20 | 60 s |
| `write` | 60 | 60 s |
| `read` | 300 | 60 s |

Over the limit returns `429 rate_limited` and increments the `rateLimited` monitoring counter.

### Session settings (code)

`app/server/auth.ts`: cookie `medhora_session`, `HttpOnly`, `SameSite=Lax`, `Path=/`, 8-hour `maxAge`; `sessions` stores only `sha256(token)` with an 8-hour expiry. The cookie is not marked `Secure`.

## Data

- **File**: `app/data/medhora.db` by default (`MEDHORA_DB_PATH` to move it). Opened with `PRAGMA journal_mode = WAL`, `foreign_keys = ON`, `busy_timeout = 5000` (`app/server/db/database.ts`). Tests default to `:memory:`; the journey test uses a temporary file.
- **Migrations**: `app/server/migrations/*.sql`, applied in filename order, recorded in `schema_migrations` (`app/server/db/migrations.ts`). Add-only: new changes ship as new files.
- **Backup before migrations**: `applyMigrations` calls the backup function first and refuses to migrate if the copy cannot be made. `app/server/db/backup.ts` (`backupDatabaseFile`) copies the file to `<db>.backup-<timestamp>` (colons and dots replaced by dashes) and throws on a missing or empty copy. `app/server/main.ts` prints the restore point path when migrations were applied.
- **Backup and the write-ahead log**: `backupDatabaseFile` checkpoints the log into the main file before copying, then copies any remaining `-wal`/`-shm` sidecars next to the copy, and `restore:scratch --apply` copies the sidecars too. Verified with the server running: the copy was 299 KB and opened with 21 tables and 6 users, where a main-file-only copy was 4 KB and opened with no tables. A checkpoint held busy by another writer is covered by the sidecar copy.
- **Backup script**: `npm run backup` (`app/scripts/backup-db.ts`) copies the database next to itself and prints only the path and byte count.
- **Restore drill**: `npm run restore:scratch` (`app/scripts/restore-into-scratch.ts`) finds the newest `<db>.backup-*`, prints the source and target, and is a **dry run** unless you pass `--apply` (`npm run restore:scratch -- --apply`). It exits non-zero if the target equals the working database.
- **Benchmark**: `npm run benchmark:questions` (`app/scripts/benchmark-questions.ts`) builds a throwaway database in the OS temp directory, inserts generated rows (`npm run benchmark:questions -- --rows=1000`; default 20000), times the review queue and prints the query plan, then deletes the directory.
- **Tables** (`0001_init.sql`): `users`, `sessions`, `students`, `link_codes`, `guardian_links`, `consents`, `topics`, `objectives`, `templates`, `questions`, `attempts`, `mastery`, `processed_attempts`, `review_decisions`, `releases`, `question_reports`, `audit_log`, `feature_flags`, `tutor_exchanges`, `data_requests`; `0002_indexes.sql` adds query indexes.
- **Do not commit the data folder.** `.gitignore` ignores `app/data/` plus `*.db`, `*.db-wal`, `*.db-shm` and `*.db.backup-*`, so the database, its sidecars and the restore points stay out of commits.

## Tests

Run from `app/`:

```bash
npx tsx --test server/tests/*.test.ts   # same as: npm test
npx tsc --noEmit                        # same as: npm run typecheck
```

At the time of writing the suite is seven files / 56 tests, all passing on Node 24:

| File | Top-level test | Covers |
| --- | --- | --- |
| `server/tests/auth.test.ts` | `sign-in and role checks happen on the server` | wrong passcode (401 plus the failed-sign-in counter), no session on a protected route, students/guardians/reviewers refused on the wrong areas, cookie `HttpOnly` + `SameSite=Lax` |
| `server/tests/consent-practice.test.ts` | `practice waits for guardian consent and then counts answers` | blocked child with share code, blocked until consent, practice + check after consent, replay not counted twice, another family's guardian refused, withdrawal blocks practice again |
| `server/tests/journey.test.ts` | `a family journey on a fresh temp database` | link → consent → practice/check → progress → export → delete → audit line, against a temporary database file |
| `server/tests/flags-tutor.test.ts` | `the tutor needs its flag, its own consent scope and strips names` | tutor off until the flag is on, tutor consent scope, prompt stripping and logging, hint progression, student-only access, generation kill switch |
| `server/tests/review.test.ts` | `the reviewer queue, sign-off and role boundaries` | queue paging, one sign-off per question, release refused without sign-off, generated samples, reports, role boundaries |
| `server/tests/admin.test.ts` | `admin routes are role-guarded and every change is audited` | admin role guard, dashboard/monitoring with no learner labels, alert thresholds, flag change audited once, user list without secrets, audited role change |
| `server/tests/features.test.ts` | `the wider app works end to end` | subjects and subject filtering, every practice method, coins and the pet shop, stories, the five-friend limit, room join refused to strangers, the role lock (student refused, parent↔teacher, admin→student→admin), admin sign-in restricted to the two addresses, update audiences, donations, the teacher class list, and the tutor's prompt stripping |

`app/server/tests/helpers.ts` is the harness: one migrated and seeded app and one real HTTP listener per test file (`startServer` / `startServerWith`), in memory by default and optionally on a temp file, plus `call`, `signIn`, the `DEMO` credential table and linking/consent helpers. No test touches the working database file.

The typecheck covers `server`, `web`, `scripts` and `vite.config.ts` (`app/tsconfig.json`).

## Handover notes

- **No secrets in the repo.** The passcodes in `app/server/seed.ts` are demo-only and hashed with scrypt when seeded. No API keys, tokens or certificates are stored in `app/`.
- **No `.env` files.** The only environment template in the repository is the root `.env.example`, which documents the existing production app's Firebase/Gemini settings; nothing in `app/` reads it.
- **Nothing connects to a live service.** `app/package.json` has no Firebase, Turso/libSQL, Cloudflare or model-SDK dependency, and `app/server` plus `app/scripts` make no outbound HTTP calls (only the tests fetch their own local listener). Storage is the local SQLite file.
- **Legacy folders are untouched.** `api/`, `server/`, `src/`, `medhora/` and `cloudflare/` belong to the existing production app. The commit that introduced `app/` (`c12ac01`) changes no file under `api/`; the learning-engine modules below are imported as they are.
- **Reused learning-engine files.** `app/server/learning.ts` imports pure modules from `api/learning/` and does not modify them: `config.ts` (`DEFAULT_ADAPTIVE_CONFIG`), `labels.ts` (`studentFacingStateLabel`), `masteryModel.ts` (`applyRevisitDecay`, `isRevisitDue`, `masteryStrength`), `progress.ts` (`createEmptyProgress`), `rules.ts` (`applyAttemptToProgress`, `canConfirmMastery`, `createMasteryRecord`) and the `ports.ts` type. The four named in `PLAN.md` as reused are `rules.ts`, `masteryModel.ts`, `labels.ts` and `config.ts`.
- **Synthetic only.** Seed display names, usernames, questions and answers are made up. There is no import path for real pupil data.
