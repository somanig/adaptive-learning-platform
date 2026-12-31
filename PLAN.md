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

1. `[ ]` **TASK-019 Admin module (`api/admin`)**
   - Build: `app/server/admin.ts` — users and roles, releases and withdrawal, dashboard counts, audit
     view, flags, monitoring view. Routes `GET /api/admin/users`, `POST /api/admin/users/:id/role`,
     `POST /api/admin/users/:id/enabled`, `GET /api/admin/releases`, `POST /api/admin/withdraw`,
     `GET /api/admin/dashboard`, `GET /api/admin/audit`, `GET /api/admin/flags`,
     `POST /api/admin/flags`, `GET /api/admin/monitoring`. Screen `/admin`, `/admin/users`,
     `/admin/releases`, `/admin/audit`, `/admin/flags`, `/admin/monitoring`.
   - Check: admin tests (role refused for non-admin, audit view has no learner data, role change
     writes one audit line) and a preview pass on every admin screen.
   - Note:
2. `[ ]` **TASK-041 Backup before every migration and deploy guard**
   - Build: `app/server/db/backup.ts` + `app/server/migrations.ts` — a copy of the SQLite file is
     taken before any migration is applied, recorded in `schema_migrations`; a failed or missing
     backup stops the boot with a clear error. `npm run backup` in `app/`.
   - Check: migration test proves a pending migration without a backup is refused, a successful run
     records the backup path, and a second run applies nothing.
   - Note:
3. `[ ]` **TASK-042 Flag rollout plan and kill switches**
   - Build: `app/server/flags.ts`, table `feature_flags`, `docs/FLAGS_AND_ROLLOUT.md` rollout order.
     Default off when no row exists; admin-only on; `generation.global` and
     `generation.objective.<id>` kill switches; every flag read audited.
   - Check: flags test (default off, non-admin refused, kill switch stops serving at once, read
     audited) and preview toggling in `/admin/flags`.
   - Note:
4. `[ ]` **TASK-020 Tutor module (`api/tutor`)**
   - Build: `app/server/tutor.ts` — `TutorProvider` port, local hint provider, stripped context,
     consent scope `tutor`, every exchange logged in `tutor_exchanges`, hint before answer.
     Route `POST /api/tutor/ask`.
   - Check: tutor test (no consent means no tutor, flag off means safe refusal, prompt has no names or
     emails, answer never returned before the child tries, exchange logged).
   - Note:
5. `[ ]` **TASK-022 Turso adapters for content, guardian, admin and learning**
   - Build: closest safe equivalent — `app/server/db/` stores per module over SQLite
     (`stores/content.ts`, `stores/guardian.ts`, `stores/admin.ts`, `stores/learning.ts`) behind
     interfaces in `app/server/ports.ts`, so a Turso adapter can replace one file each. One
     `guardian_links` table only.
   - Check: store tests cover pagination, release lookup, consent join, delete leaving one audit
     line, mastery written only through the learning store.
   - Note:
6. `[ ]` **TASK-024 Read routes on the unified API**
   - Build: `GET /api/content/topics`, `/api/content/objectives`, `/api/content/questions/:id`,
     `/api/me/profile`, `/api/admin/dashboard` — same keys, status codes, `no-store` on private JSON.
   - Check: one test per endpoint against made-up sample data; no write route in the read table.
   - Note:
7. `[ ]` **TASK-040 Rate limits and abuse controls on every public route**
   - Build: `app/server/rateLimit.ts` with per-IP and per-user buckets; tighter buckets for sign-in,
     question reports and exports; 429 with a safe message and no details; abuse event in monitoring.
   - Check: rate-limit test (429 shape, per-user and per-IP keys, tight login bucket, event logged);
     limits table in the report.
   - Note:
8. `[ ]` **TASK-047 Monitoring dashboards and alerts**
   - Build: `app/server/monitoring.ts` counters for error count, slow requests, failed sign-ins and
     blocked-by-consent; `docs/MONITORING.md` thresholds; `/admin/monitoring` screen.
   - Check: metric names fixed, threshold crossing marks an alert, labels carry no personal data.
   - Note:
9. `[ ]` **TASK-030 Connect the learning engine to practice and checks**
   - Build: `app/server/practice.ts` calls `api/learning/rules.ts` for every attempt and writes
     mastery; generated practice never confirms mastery; released bank check answers can confirm;
     `next_review_at` comes from the engine's `nextReviewDueAt`.
   - Check: practice tests (mastery once per attempt, generated never confirms, released check
     confirms, revisit date set, duplicate attempt does not double count).
   - Note:
10. `[ ]` **TASK-031 Write routes on the unified API**
    - Build: practice answer, review decision, consent actions and admin writes: parse, role guard,
      caller scope, module call, `no-store` JSON, one audit line each.
    - Check: shape test per route, missing session 401, wrong role 403, rate limit 429, guardian
      cannot write another child's records.
    - Note:
11. `[ ]` **TASK-029 Guardian and consent screens**
    - Build: `/guardian` — link a child by one-time code, give or withdraw consent, request export,
      request deletion; confirm step on withdraw and delete; plain parent wording. Blocked student
      screen at `/student` with no questions and the next step.
    - Check: preview journey blocked → linked → consented → allowed; wrong guardian refused.
    - Note:
12. `[ ]` **TASK-032 Student screens**
    - Build: `/student` practice and `/student/progress` behind `student.practice` flag; flag off
      shows the safe "practice is not open yet" screen.
    - Check: blocked child sees the blocked screen, answer saves once, no ranking, streak penalty or
      ability label anywhere.
    - Note:
13. `[ ]` **TASK-033 Parent and guardian screens (simple progress)**
    - Build: `/guardian` shows each linked child's plain progress summary (states, revisit prompts),
    and only that guardian's children.
    - Check: full guardian journey in the preview; another guardian's child is refused (404).
    - Note:
14. `[ ]` **TASK-034 Reviewer screens**
    - Build: `/reviewer` — queue, sign off one question (reviewer, decision, time), reported
      questions with no child data, sample served generated questions with template and parameters.
      No batch sign-off.
    - Check: sign-off saves actor and time, non-reviewer refused, report list has no child data,
      samples come only from logged generated items.
    - Note:
15. `[ ]` **TASK-035 Admin screens**
    - Build: the screens listed under item 1, gated by the server role check.
    - Check: preview pass per screen, non-admin refused on every action, audit view has no learner
      data, role change audited.
    - Note:
16. `[ ]` **TASK-046 Export and delete across every store**
    - Build: `app/server/guardian.ts` export builds one JSON document from every store that holds the
      child's data; delete clears each store, keeps audit lines, writes one child-free audit line.
    - Check: export test lists every table, delete test clears each store, rerun is safe, wrong
      guardian refused.
    - Note:
17. `[ ]` **TASK-048 Question bank queries at a million rows**
    - Build: add-only index migration for the bank queries; keyset pagination on the reviewer queue
      and admin lists; `app/scripts/benchmark-questions.ts` with generated fake rows.
    - Check: query plans show index use (no full scan), pages stay stable while rows change,
      benchmark result recorded here.
    - Note:
18. `[ ]` **TASK-049 Restore drill and rollback steps**
    - Build: `app/scripts/backup-db.ts` and `app/scripts/restore-into-scratch.ts`, dry run by
      default; runbook section in `docs/BACKUP_AND_RESTORE.md` (app section) and `app/README.md`.
    - Check: drill run once into a scratch file, result recorded; no restore over the working
      database.
    - Note:
19. `[ ]` **TASK-036 Report this question button**
    - Build: one-tap button with a fixed reason list on the practice screen; guarded route
      `POST /api/reports`; one report per child per question per day enforced by a hashed dedupe key
      that keeps no child identity; queue entry carries item id and reason only.
    - Check: report reaches the queue once, duplicate ignored, rate limited, no free text, no child
      data in the queue.
    - Note:
20. `[ ]` **TASK-037 Mastery and come-back prompts in the student view**
    - Build: `/student/progress` shows the engine's state per objective in child-friendly words and
      "come back to this" prompts from `next_review_at`.
    - Check: mastery shown comes from engine output, revisit prompt appears when due (clock
      injection in the test), no weak/slow label, another child's progress refused.
    - Note:
21. `[ ]` **TASK-050 Tutor consent and flag wiring in the app**
    - Build: tutor panel on the practice screen, own consent scope, call to `/api/tutor/ask`, flag off
      by default, every exchange logged.
    - Check: no consent means no tutor, flag off gives a safe refusal, prompt carries no names or
      emails, every call logged, hint before answer.
    - Note:
22. `[ ]` **TASK-038 Accessibility pass**
    - Build: markup and style fixes on student and guardian screens — labels, headings in order,
      visible focus, keyboard path, contrast; recorded tool and result.
    - Check: keyboard path for answer, consent and link in the preview; contrast and heading order
      check recorded in the report.
    - Note:
23. `[ ]` **TASK-039 End-to-end test of the family journey**
    - Build: `app/server/tests/journey.test.ts` — sign in, link, consent, practice, check, export,
      delete, plus the blocked child before consent, on a temporary database.
    - Check: the journey test passes and a failure stops the run.
    - Note:
24. `[ ]` **TASK-045 Child-safety and privacy review**
    - Build: `app/docs/SAFETY_REVIEW.md` covering consent, export, delete, logs, prompts, audit lines
      and roles, each with the test that proves it, a GO/NO-GO line and open risks for the owner.
    - Check: every item names evidence; roles by title only; no private data.
    - Note:
25. `[ ]` **TASK-043 Retire the pilot Worker and prototype folders**
    - Build: closest safe thing — the legacy folders stay in place (they are the other coders' work
      and the live pilot's source), but nothing in the new app imports them and the Base44
      environment runs `app/` only. Recorded here as a deliberate deviation.
    - Check: `rg` shows no import from `app/` into `medhora/`, `cloudflare/`, `src/`, `server/` or
      `api/` except the four reused learning-engine files.
    - Note:

## Final status

| Task | Done / partly / not | Note |
|---|---|---|
