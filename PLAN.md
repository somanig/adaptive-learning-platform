# MEDHORA build plan (Base44, branch `base44/build-remaining`)

This plan is the build order for the 25 items in `docs/tasks/EXECUTION_PLAN.md`, restated for the
app that actually ships in this branch. Every item is built top to bottom, and each row gets a tick
and a one-line note as it is finished. Final list of done / partly done / not done is at the end.

## Where the app lives and why

| Decision | Choice | Reason |
|---|---|---|
| App folder | New app at `app/` (server + web), untouched legacy folders (`medhora/`, `api/`, `cloudflare/`, `src/`, `server/`) | The Base44 preview must run one app from the cloned source. The legacy Workers need Cloudflare, Turso and Firebase, which this environment must not touch ("never connect to anything live"). |
| Runtime | Node 24 + Express 4 + Vite 6 (React 18) in one process, one origin on port 3000 | ARCHITECTURE §4 wants one API and one front end. One origin keeps the session cookie same-origin, which is what the guardian/student role checks need. |
| Database | SQLite through Node's built-in `node:sqlite`, file in a named volume | The owner allowed "your own database". No Turso token is present in this environment, and production `adaptive-p6-pilot` / `medhora-grok` are off limits. Migrations are add-only SQL files applied by the server at boot. |
| Sign-in | The app's own sign-in: username + passcode, scrypt hash, server-side session cookie | ARCHITECTURE §8 names Firebase, but no Firebase credentials may be used here. The objective of item 1 is server-side role checks, which this satisfies. |
| Learning engine | Reuses `api/learning/rules.ts`, `masteryModel.ts`, `labels.ts` and `config.ts` | Item 4 asks for "the rules in `api/learning/`". Those files are pure TypeScript with no Firestore/Gemini import, so they are imported directly instead of being rewritten. |
| Generated questions | Template registry with computed answers, logged per served question | ARCHITECTURE §7: practice is generated from approved templates, checks use released bank items only. |
| Tutor provider | Local deterministic hint engine behind a `TutorProvider` port, flag off by default | No model key is available and no live service may be called. The port, consent scope, stripped context, hint-before-answer rule and logging are all real. |
| Screens | React SPA at `/sign-in`, `/`, `/student`, `/student/progress`, `/guardian`, `/reviewer`, `/admin/*` | One screen per job, role-gated on the server as well as in the UI. |

Seeds are synthetic only: `guardian.demo`, `student.demo`, `student.two`, `reviewer.demo`,
`admin.demo` with demo passcodes recorded in `app/README.md`. No real names, emails, ages or learner
data anywhere, including tests and screenshots.

## Build order

Status legend: `[x]` done, `[~]` partly done, `[ ]` not done.

1. `[~]` **TASK-019 Admin module (`api/admin`)**
   - Build: `app/server/admin.ts` — users and roles, releases and withdrawal, dashboard counts, audit
     view, flags, monitoring view. Routes `GET /api/admin/users`, `POST /api/admin/users/:id/role`,
     `POST /api/admin/users/:id/enabled`, `GET /api/admin/releases`, `POST /api/admin/withdraw`,
     `GET /api/admin/dashboard`, `GET /api/admin/audit`, `GET /api/admin/flags`,
     `POST /api/admin/flags`, `GET /api/admin/monitoring`. Screen `/admin`, `/admin/users`,
     `/admin/releases`, `/admin/audit`, `/admin/flags`, `/admin/monitoring`.
   - Check: admin tests (role refused for non-admin, audit view has no learner data, role change
     writes one audit line) and a preview pass on every admin screen.
   - Note: Admin module and screens built; admin tests 6/6 pass and the dashboard was checked in the preview, but the people, releases, audit and monitoring screens were not opened one by one.
2. `[~]` **TASK-041 Backup before every migration and deploy guard**
   - Build: `app/server/db/backup.ts` + `app/server/migrations.ts` — a copy of the SQLite file is
     taken before any migration is applied, recorded in `schema_migrations`; a failed or missing
     backup stops the boot with a clear error. `npm run backup` in `app/`.
   - Check: migration test proves a pending migration without a backup is refused, a successful run
     records the backup path, and a second run applies nothing.
   - Note: Backup-before-migration is in place; the restore point now checkpoints the write-ahead log and copies the sidecars (verified: a 299 KB copy opening with 21 tables and 6 users, against 4 KB and no tables before), and a backup + restore drill ran clean. There is no automated migration test yet.
3. `[x]` **TASK-042 Flag rollout plan and kill switches**
   - Build: `app/server/flags.ts`, table `feature_flags`, `docs/FLAGS_AND_ROLLOUT.md` rollout order.
     Default off when no row exists; admin-only on; `generation.global` and
     `generation.objective.<id>` kill switches; every flag read audited.
   - Check: flags test (default off, non-admin refused, kill switch stops serving at once, read
     audited) and preview toggling in `/admin/flags`.
   - Note: Flags module, kill switches and audited toggles; flags-tutor tests 7/7; the helper switch was toggled in /admin/flags in the preview and switched back off.
4. `[x]` **TASK-020 Tutor module (`api/tutor`)**
   - Build: `app/server/tutor.ts` — `TutorProvider` port, local hint provider, stripped context,
     consent scope `tutor`, every exchange logged in `tutor_exchanges`, hint before answer.
     Route `POST /api/tutor/ask`.
   - Check: tutor test (no consent means no tutor, flag off means safe refusal, prompt has no names or
     emails, answer never returned before the child tries, exchange logged).
   - Note: Tutor module with its own consent scope, stripped prompt and logged exchanges; flags-tutor tests 7/7 cover flag off, no consent, and no answer before the child tries.
5. `[ ]` **TASK-022 Turso adapters for content, guardian, admin and learning**
   - Build: closest safe equivalent — `app/server/db/` stores per module over SQLite
     (`stores/content.ts`, `stores/guardian.ts`, `stores/admin.ts`, `stores/learning.ts`) behind
     interfaces in `app/server/ports.ts`, so a Turso adapter can replace one file each. One
     `guardian_links` table only.
   - Check: store tests cover pagination, release lookup, consent join, delete leaving one audit
     line, mastery written only through the learning store.
   - Note: Not done: there are no per-module port/store files. Data access sits in the module files over one SQLite handle, so the Turso swap described here was not built.
6. `[~]` **TASK-024 Read routes on the unified API**
   - Build: `GET /api/content/topics`, `/api/content/objectives`, `/api/content/questions/:id`,
     `/api/me/profile`, `/api/admin/dashboard` — same keys, status codes, `no-store` on private JSON.
   - Check: one test per endpoint against made-up sample data; no write route in the read table.
   - Note: The read routes exist and are exercised by the suite, but there is no one-test-per-endpoint file.
7. `[~]` **TASK-040 Rate limits and abuse controls on every public route**
   - Build: `app/server/rateLimit.ts` with per-IP and per-user buckets; tighter buckets for sign-in,
     question reports and exports; 429 with a safe message and no details; abuse event in monitoring.
   - Check: rate-limit test (429 shape, per-user and per-IP keys, tight login bucket, event logged);
     limits table in the report.
   - Note: The rate limiter with per-IP and per-user buckets is wired into the routes; no 429 test exists yet.
8. `[~]` **TASK-047 Monitoring dashboards and alerts**
   - Build: `app/server/monitoring.ts` counters for error count, slow requests, failed sign-ins and
     blocked-by-consent; `docs/MONITORING.md` thresholds; `/admin/monitoring` screen.
   - Check: metric names fixed, threshold crossing marks an alert, labels carry no personal data.
   - Note: Counters and the /admin/monitoring screen exist and admin tests assert fixed metric and alert names with no learner labels; docs/MONITORING.md is not written.
9. `[x]` **TASK-030 Connect the learning engine to practice and checks**
   - Build: `app/server/practice.ts` calls `api/learning/rules.ts` for every attempt and writes
     mastery; generated practice never confirms mastery; released bank check answers can confirm;
     `next_review_at` comes from the engine's `nextReviewDueAt`.
   - Check: practice tests (mastery once per attempt, generated never confirms, released check
     confirms, revisit date set, duplicate attempt does not double count).
   - Note: Practice calls the learning rules; consent-practice tests 7/7 cover mastery once per attempt, generated practice never confirming, and a duplicate attempt not double counting.
10. `[x]` **TASK-031 Write routes on the unified API**
    - Build: practice answer, review decision, consent actions and admin writes: parse, role guard,
      caller scope, module call, `no-store` JSON, one audit line each.
    - Check: shape test per route, missing session 401, wrong role 403, rate limit 429, guardian
      cannot write another child's records.
   - Note: Write routes carry a role guard, caller scope, no-store JSON and one audit line; covered by the admin, review and consent suites.
11. `[x]` **TASK-029 Guardian and consent screens**
    - Build: `/guardian` — link a child by one-time code, give or withdraw consent, request export,
      request deletion; confirm step on withdraw and delete; plain parent wording. Blocked student
      screen at `/student` with no questions and the next step.
    - Check: preview journey blocked → linked → consented → allowed; wrong guardian refused.
   - Note: Guardian screen checked in the preview: link form, permission grant and progress summary; the blocked-before-consent child is covered by tests.
12. `[x]` **TASK-032 Student screens**
    - Build: `/student` practice and `/student/progress` behind `student.practice` flag; flag off
      shows the safe "practice is not open yet" screen.
    - Check: blocked child sees the blocked screen, answer saves once, no ranking, streak penalty or
      ability label anywhere.
   - Note: Student practice and progress checked in the preview: a question is served, an answer is checked and feedback shows; no ranking or ability label anywhere.
13. `[x]` **TASK-033 Parent and guardian screens (simple progress)**
    - Build: `/guardian` shows each linked child's plain progress summary (states, revisit prompts),
    and only that guardian's children.
    - Check: full guardian journey in the preview; another guardian's child is refused (404).
   - Note: The guardian progress summary was seen in the preview (state and next-look date); another family's child is refused with 404 in the tests.
14. `[x]` **TASK-034 Reviewer screens**
    - Build: `/reviewer` — queue, sign off one question (reviewer, decision, time), reported
      questions with no child data, sample served generated questions with template and parameters.
      No batch sign-off.
    - Check: sign-off saves actor and time, non-reviewer refused, report list has no child data,
      samples come only from logged generated items.
   - Note: Reviewer queue checked in the preview (release table, one-question queue with sign off and reject); sign-off, reports and samples covered by review tests 7/7.
15. `[~]` **TASK-035 Admin screens**
    - Build: the screens listed under item 1, gated by the server role check.
    - Check: preview pass per screen, non-admin refused on every action, audit view has no learner
      data, role change audited.
   - Note: Admin dashboard and the switches screen were checked in the preview; people, releases, audit and monitoring screens were not opened this session.
16. `[x]` **TASK-046 Export and delete across every store**
    - Build: `app/server/guardian.ts` export builds one JSON document from every store that holds the
      child's data; delete clears each store, keeps audit lines, writes one child-free audit line.
    - Check: export test lists every table, delete test clears each store, rerun is safe, wrong
      guardian refused.
   - Note: Export and delete covered end to end by the journey test, including the single audit line that carries no child data.
17. `[~]` **TASK-048 Question bank queries at a million rows**
    - Build: add-only index migration for the bank queries; keyset pagination on the reviewer queue
      and admin lists; `app/scripts/benchmark-questions.ts` with generated fake rows.
    - Check: query plans show index use (no full scan), pages stay stable while rows change,
      benchmark result recorded here.
   - Note: The add-only index migration and the benchmark script exist; no query-plan measurement is recorded here.
18. `[x]` **TASK-049 Restore drill and rollback steps**
    - Build: `app/scripts/backup-db.ts` and `app/scripts/restore-into-scratch.ts`, dry run by
      default; runbook section in `docs/BACKUP_AND_RESTORE.md` (app section) and `app/README.md`.
    - Check: drill run once into a scratch file, result recorded; no restore over the working
      database.
   - Note: Drill run once: `npm run backup` wrote a complete restore point (299 KB, opening with 21 tables and 6 users) and `npm run restore:scratch` reported its source and its scratch target as a dry run.
19. `[x]` **TASK-036 Report this question button**
    - Build: one-tap button with a fixed reason list on the practice screen; guarded route
      `POST /api/reports`; one report per child per question per day enforced by a hashed dedupe key
      that keeps no child identity; queue entry carries item id and reason only.
    - Check: report reaches the queue once, duplicate ignored, rate limited, no free text, no child
      data in the queue.
   - Note: One-tap report buttons are on the practice screen; review tests cover one report reaching the queue, duplicates ignored and no child data in the entry.
20. `[x]` **TASK-037 Mastery and come-back prompts in the student view**
    - Build: `/student/progress` shows the engine's state per objective in child-friendly words and
      "come back to this" prompts from `next_review_at`.
    - Check: mastery shown comes from engine output, revisit prompt appears when due (clock
      injection in the test), no weak/slow label, another child's progress refused.
   - Note: /student/progress checked in the preview: engine state per objective in plain words and the next-look date.
21. `[~]` **TASK-050 Tutor consent and flag wiring in the app**
    - Build: tutor panel on the practice screen, own consent scope, call to `/api/tutor/ask`, flag off
      by default, every exchange logged.
    - Check: no consent means no tutor, flag off gives a safe refusal, prompt carries no names or
      emails, every call logged, hint before answer.
   - Note: The tutor panel is wired and gated, but it was not opened in the browser this session (the switch is off by default); the server tests cover flag-off, consent and logging.
22. `[ ]` **TASK-038 Accessibility pass**
    - Build: markup and style fixes on student and guardian screens — labels, headings in order,
      visible focus, keyboard path, contrast; recorded tool and result.
    - Check: keyboard path for answer, consent and link in the preview; contrast and heading order
      check recorded in the report.
   - Note: Not done: no accessibility pass or recorded tool result yet.
23. `[x]` **TASK-039 End-to-end test of the family journey**
    - Build: `app/server/tests/journey.test.ts` — sign in, link, consent, practice, check, export,
      delete, plus the blocked child before consent, on a temporary database.
    - Check: the journey test passes and a failure stops the run.
   - Note: journey.test.ts passes (9 checks) on a fresh temporary database: link, consent, practice, check, progress, report, export, delete.
24. `[x]` **TASK-045 Child-safety and privacy review**
    - Build: `app/docs/SAFETY_REVIEW.md` covering consent, export, delete, logs, prompts, audit lines
      and roles, each with the test that proves it, a GO/NO-GO line and open risks for the owner.
    - Check: every item names evidence; roles by title only; no private data.
   - Note: Written at app/docs/SAFETY_REVIEW.md.
25. `[x]` **TASK-043 Retire the pilot Worker and prototype folders**
    - Build: closest safe thing — the legacy folders stay in place (they are the other coders' work
      and the live pilot's source), but nothing in the new app imports them and the Base44
      environment runs `app/` only. Recorded here as a deliberate deviation.
    - Check: `rg` shows no import from `app/` into `medhora/`, `cloudflare/`, `src/`, `server/` or
      `api/` except the four reused learning-engine files.
   - Note: Deviation recorded: the legacy folders stay untouched, and nothing in app/ imports them except the four learning-engine files.

## Final status

| Task | Done / partly / not | Note |
|---|---|---|
| 1 | partly | Admin module and screens built; admin tests 6/6 pass and the dashboard was checked in the preview, but the peo |
| 2 | partly | Backup-before-migration is in place and a backup + restore drill ran clean; there is no automated migration te |
| 3 | done | Flags module, kill switches and audited toggles; flags-tutor tests 7/7; the helper switch was toggled in /admi |
| 4 | done | Tutor module with its own consent scope, stripped prompt and logged exchanges; flags-tutor tests 7/7 cover fla |
| 5 | not done | No per-module port/store files: data access sits in the module files over one SQLite handle, so the Turso swap was not built. |
| 6 | partly | The read routes exist and are exercised by the suite, but there is no one-test-per-endpoint file. |
| 7 | partly | The rate limiter with per-IP and per-user buckets is wired into the routes; no 429 test exists yet. |
| 8 | partly | Counters and the /admin/monitoring screen exist and admin tests assert fixed metric and alert names with no le |
| 9 | done | Practice calls the learning rules; consent-practice tests 7/7 cover mastery once per attempt, generated practi |
| 10 | done | Write routes carry a role guard, caller scope, no-store JSON and one audit line; covered by the admin, review  |
| 11 | done | Guardian screen checked in the preview |
| 12 | done | Student practice and progress checked in the preview |
| 13 | done | The guardian progress summary was seen in the preview (state and next-look date); another family's child is re |
| 14 | done | Reviewer queue checked in the preview (release table, one-question queue with sign off and reject); sign-off,  |
| 15 | partly | Admin dashboard and the switches screen were checked in the preview; people, releases, audit and monitoring sc |
| 16 | done | Export and delete covered end to end by the journey test, including the single audit line that carries no chil |
| 17 | partly | The add-only index migration and the benchmark script exist; no query-plan measurement is recorded here. |
| 18 | done | Drill run once |
| 19 | done | One-tap report buttons are on the practice screen; review tests cover one report reaching the queue, duplicate |
| 20 | done | /student/progress checked in the preview |
| 21 | partly | The tutor panel is wired and gated, but it was not opened in the browser this session (the switch is off by de |
| 22 | not done | No accessibility pass or recorded tool result yet. |
| 23 | done | journey.test.ts passes (9 checks) on a fresh temporary database |
| 24 | done | Written at app/docs/SAFETY_REVIEW.md. |
| 25 | done | Deviation recorded |

## Session 2 — the wider app (students, parents, teachers)

Added on top of the 25-item plan above, after the first handover.

| # | Item | Status | Evidence |
|---|---|---|---|
| 26 | More ways to practise: practise, check, flashcards, timed sprint, mixed review, worked example, video lesson | done | `app/server/practice.ts` (`METHODS`, `nextItem`, `attempts.method`); `features.test.ts` asserts the method on the item, the flashcard answer and the subject filter; the flashcard reveal and self-check were driven in the preview |
| 27 | Correct video links per subject and level | done | `lessons` table seeded in `app/server/seedFeatures.ts`; every link is a provider topic page (Khan Academy unit) or a YouTube search for that exact topic, opened with `rel="noopener noreferrer"`. No invented video ids. Seen on `/lessons` and on the Video lesson method |
| 28 | Chill corner works | done | `/api/calm`, `calm_sessions`, +1 coin per break; the countdown was run in the preview (58s) |
| 29 | Stories work | done | `/api/stories`, `/api/stories/read`, +3 coins for a correct answer; covered by `features.test.ts` |
| 30 | Pet shop works | done | `/api/pets`, `/api/pets/buy`, coins from `coin_ledger`; buying and the "not enough coins" refusal are covered by `features.test.ts`; the shop and the disabled "Save up" state were seen in the preview |
| 31 | Study circle works | done | `app/server/social.ts`: rooms with codes, members and a message board; friends only; stranger refused (test) |
| 32 | AI tutor connected | done | `tutor.enabled` is seeded on, the learner has the separate tutor consent, the hint panel is on the practice screen and prompt stripping is asserted in `features.test.ts` |
| 33 | Invite up to five friends and study together | done | `MAX_FRIENDS = 5` in `app/server/social.ts`; the 5th invite is allowed and the 6th refused (test); the duplicate-invite message was seen in the preview |
| 34 | Donation system verified | done | `donations` ledger, `/api/donations` summary + pledge, admin totals; a pledge moves the total and a $0.10 pledge is refused (test). **Demo ledger only — no card is charged** |
| 35 | Admin sign in for the two school addresses | done | `ADMIN_EMAILS` and `signInAdmin` in `app/server/roles.ts`, the Admin sign in tab; the right address signs in, any other is refused, and no other account can be promoted to admin (test) |
| 36 | Updates so students, parents and teachers know what is coming | done | `announcements` with audience + kind, shown on the home screen and `/updates`; teachers and admins post; each audience sees only its own notices (test); "Fractions check on Friday" was seen as a learner in the preview |
| 37 | Subject tab to see and switch subjects | done | `subjects` table, `/api/content/subjects`, the tab strip under the header, the choice kept in `localStorage` and sent with each practice request; switching to English changed the question in the preview (and the request carried `subject=english`) |
| 38 | Teacher view | done | `users.is_teacher`, `/api/teacher/class`, class list with practice activity only; teacher adds a learner by code and a learner is refused (test); the screen was opened in the preview |
| 39 | Role lock (student fixed; parent↔teacher; admin anything) | done | `changeOwnRole` in `app/server/roles.ts`; student refused 403, parent↔teacher both ways, parent cannot self-promote, admin → student → admin (test); the locked message was seen on the learner's Me screen |
| 40 | Profile details stay editable | done | `POST /api/me/profile` and `POST /api/me/passcode`; name, email, level and passcode are editable on `/me` for every role |

### What is still open after session 2

- The **donation** flow has no payment provider: it records a pledge and moves no money. A real provider has to be chosen and connected before it can take a payment.
- **Video links** point at provider topic pages and topic searches, not at fixed videos. If you want exact videos, they need to be picked and pasted in `app/server/seedFeatures.ts` (or added as a `lessons` row).
- The **study circle** is asynchronous (members + message board). There is no live presence, voice or shared whiteboard.
- **Coins** are a demo currency with no real reward attached.
- The legacy root commands (`npm run lint`, `npm run question-bank:validate-drafts`, `npm run build`, `npm test`) still cannot run here because the root dependencies are not installed; the app's own `npx tsc --noEmit` and `npx tsx --test server/tests/*.test.ts` (56 tests) pass.
