# Agent task board

This file is the one place where tasks for other agents are set. Freebuff owns it and is the only writer of task instructions.

## How it works

- Freebuff writes the tasks, checks finished work against them, fixes or merges it, and then writes the next task.
- Other agents (ChatGPT, Claude, Gemini and others later) take their next task from here. They do not create, change, reprioritise or reopen tasks, and they do not propose what should be done next.
- Workers now: gpt1 (ChatGPT), CL1 (Claude), GEM1 (Gemini) and gpt6 (ChatGPT). A task whose Agent line names `chatgpt` is for gpt1 and follows `docs/gpt1/PROTOCOL.md`. One that names `claude` is for CL1 and follows `docs/cl1/PROTOCOL.md`. One that names `gemini` is for GEM1 and follows `docs/gem1/PROTOCOL.md`. Each writes its report in its own folder: `docs/gpt1/REPORT.md`, `docs/cl1/REPORT.md` or `docs/gem1/REPORT.md`. A task whose Agent line says `freebuff` is done by Freebuff directly. A task whose Agent line says `to be named by Gopal` is for whoever Gopal gives it to.
- Other agents only edit the task assigned to them: the Status line and the Agent report section inside that task block. Nothing else in this file.
- Freebuff never opens two tasks that change the same file at the same time. Agents may work on several tasks in parallel, each on its own branch `agent/<name>/task-NNN`.
- Every task names the section of `docs/ARCHITECTURE.md` it carries out.
- Every task follows `docs/CODING_RULES.md`: one job per file, aim for 500 lines or fewer per file with 1200 as the limit, real tests, no padding.
- When an agent finishes, it sets Status to review, fills in the Agent report, and stops. It waits for Freebuff.
- If an agent cannot finish, it sets Status to blocked, says why in the report, and stops.
- Safe merges: anyone Gopal or a collaborator names may merge. The `CI gate` check stays on and is never bypassed. Freebuff checks every merge it did not make.

## Task block format

```
### TASK-000 - short title
- Agent: chatgpt | claude | gemini | freebuff | to be named by Gopal
- Lane: lane number and name
- Branch: branch the agent must work on
- Status: open | in progress | review | done | blocked | queued
- Objective: what must be true when done, in one or two sentences
- Scope: what to change, and what to leave alone
- Done when: clear checks and outcomes
- Checks: commands or checks that must pass

#### Agent report
What the agent did, files changed, check results, anything still open.
```

## Active tasks

### TASK-047 - Monitoring dashboards and alerts
- Agent: freebuff
- Lane: 38, Monitoring
- Branch: `agent/freebuff/task-047-monitoring-alerts` from newest main
- Status: review
- Needs first: TASK-023 on main.
- Objective: error rate, latency, failed sign-ins and blocked-by-consent counts are visible and alert past set thresholds. Carries out Phase 8.
- Scope: monitoring hooks, alert rules and a short doc. No child data in metrics labels.
- Tests: metric names fixed; alert fires at threshold; no personal data in labels.
- Done when: thresholds and alert targets are written down for Gopal to approve.

#### Agent report
Done on branch `agent/freebuff/task-047-monitoring-alerts` from newest main (`ecb9520`, includes TASK-040). Added `api/shared/metrics.ts` with six fixed metric names (`http.requests`, `http.errors`, `http.latency`, `auth.failed_sign_in`, `consent.blocked`, `rate_limit.blocked`), label allowlists, a label cleaner that drops unknown keys and unsafe text, `recordMetric` and `summariseMetrics`. Added `api/shared/alerts.ts` with five fixed alert rules and thresholds, `evaluateAlerts` and `raiseAlerts` (writes `alert.raised` events with rule facts only). Wired `api/worker/app.ts` hooks for every request, 5xx errors, latency, 401 failed sign-ins, guardian `consent_required` refusals and 429 rate-limit blocks; reused the merged TASK-040 `rate_limit.blocked` event and rate-limit key handling. Added tests in `api/shared/tests/metrics.test.ts`, `api/shared/tests/alerts.test.ts` and `api/worker/tests/monitoringHooks.test.ts`, plus one sample event file per metric under `api/shared/tests/samples/` (made-up values only) checked against event shapes. Added one-page contract `docs/MONITORING.md` listing each metric name, meaning, alert rule, threshold and target (`ops-log`, the monitor event stream) for Gopal to approve; no external paging receiver is wired. Only `api/shared/`, `api/worker/` hooks, tests and docs changed; no new package, migration, merge or deploy. Local checks pass: shared 49/49, worker 131/131, `npx tsc --noEmit` 0, `bun run build:worker` dry run 0, `test:unit` 0, repo safety pass.

### TASK-040 - Rate limits and abuse controls on every public route
- Agent: freebuff
- Lane: 31, Limits
- Branch: `agent/freebuff/task-040-rate-limits` from main
- Status: review
- Needs first: TASK-023 on main.
- Objective: every public route in the new Worker has a rate limit and a safe error, and abuse spikes raise a monitoring event. Carries out section 4.1 shared.
- Scope: `api/worker/` middleware and `api/shared/` wiring only. Do not change limits in the old Worker.
- Tests: limit hit returns 429 with no details; per-user and per-IP keys; login and report routes get their own tighter limit; event logged.
- Done when: tests pass and every route has a listed limit in the report.


#### Agent report
Done on branch `agent/freebuff/task-040-rate-limits`, rebased onto newest main (includes the TASK-024 read routes). Added required `rateLimit` buckets to every route in the new Worker, with per-user keys for signed-in callers and per-IP keys for public callers, safe 429 replies with no details, and a `rate_limit.blocked` monitoring event through `api/shared/monitoring.ts`. Login (`POST /api/auth/login`, 10/min) and report (`POST /api/report`, 5/min) are pending routes with tighter buckets than the general write bucket (30/min). Added tests for 429 safety, user and IP keys, tighter login and report limits and the logged event, one sample reply file per route under `api/worker/tests/samples/` (23 routes), and a one-page contract in `docs/RATE_LIMITS_PUBLIC_ROUTES.md`. The report lists the limit per route. Local checks pass: worker 80/80, shared 33/33, `tsc --noEmit` 0, `build:worker` dry run 0, `test:unit` 0, repo safety pass. Only `api/worker/`, `api/shared/`, tests and docs changed; the old Worker, `medhora/`, `cloudflare/`, `src/`, `server/` and deploy workflows are untouched. No merge, no deploy.

### TASK-024 - Move MEDHORA read routes onto the new Worker
- Agent: freebuff
- Lane: 16, Routes
- Branch: `agent/freebuff/task-024-medhora-read-routes` from main
- Status: review
- Needs first: TASK-023 on main.
- Objective: MEDHORA's read endpoints (curriculum, topics, questions, profile, admin counts) are served by the new Worker with the same JSON shape as today. Carries out Phase 2.
- Scope: edit only `api/worker/` routes and adapters for these reads. Do not change `medhora/` code, browser code or any write route. Keep the old Worker untouched as the fallback.
- What to port: read the matching handlers in `medhora/worker/index.ts`. Keep response keys, status codes and cache headers the same. Add one test per endpoint comparing JSON shape against a recorded sample with made-up data.
- Done when: every listed read endpoint has a test, the build is green, and no write route moved yet. Do not deploy.

#### Agent report
Done on branch `agent/freebuff/task-024-medhora-read-routes` from latest main. Moved every GET read handler that `medhora/worker/index.ts` serves today onto the new Worker with the same path, status code, JSON keys and `no-store` cache header: `GET /api/config`, `GET /api/subjects`, `GET /api/me/profile`, `GET /api/me/summary`, `GET /api/admin/summary`, `GET /api/admin/students` and `GET /api/admin/students/:uid`. Read adapters live in `api/worker/reads/`; the profile maps the guardian learner profile, the summary and admin student detail come from the practice module summary with topic titles from the content module, and admin aggregates sit behind a read-only `AdminReads` port until the admin module lands. One shape test per endpoint compares the reply with a recorded MEDHORA sample using made-up data only. The MEDHORA Worker has no separate curriculum, topics or questions endpoint; those stay bundled data or the practice route, and no write route moved (admin write methods stay 501). 45 worker tests pass, `npx tsc --noEmit` and `bun run build:worker` pass, and the existing suites stay green. `medhora/`, `cloudflare/`, browser code and deploy workflows are untouched. No deploy, no merge. Details and open items: `api/worker/REPORT.md`.

### TASK-045 - Child-safety and privacy review before real children
- Agent: freebuff
- Lane: 36, Safety review
- Branch: `agent/freebuff/task-045-safety-review` from main
- Status: review
- Objective: a written checklist covers consent, export, delete, logs, prompts, audit lines and access roles, and sets the readiness gate to GO or NO-GO. Carries out Phase 8.
- Scope: docs and tests that prove each checklist item. Do not change consent rules.
- Rules: real names, emails, ages or child data never go in the repo. Attach no private files. Roles are named by title only.
- Done when: every item has evidence and open risks are listed for Gopal's decision.

#### Agent report
Done on branch `agent/freebuff/task-045-safety-review` from current `main`. Added `docs/CHILD_SAFETY_READINESS.md` with one checklist line per item, each naming the real file and the real test on `main`, plus the readiness gate and open risks for Gopal. Gate is **NO-GO**. `api/tutor/` is now on `main` behind its off flag, so tutor prompt privacy and logging have module proof; the gate stays NO-GO for the other open items. Added one small test, `tests/tutorPromptPrivacy.test.ts`, for the old prototype tutor pre-screen (synthetic email, ID and phone redaction, and distress stop); it runs under the existing root test glob. No consent rule and no production behaviour changed. No real names, emails, ages or child data added. No merge and no deploy.

### TASK-021 - Turso adapters for shared, identity and practice
- Agent: freebuff
- Lane: 14, Data adapters
- Branch: `agent/freebuff/task-021-turso-core-adapters` from main
- Status: review
- Needs first: TASK-015, TASK-016, TASK-017 on main.
- Objective: the store interfaces of `api/shared/`, `api/identity/` and `api/practice/` have real Turso adapters, tested against a fake SQL client. Carries out sections 5.3, 5.4 and 5.5.
- Scope: create `api/adapters/turso/` for these three modules only, plus `api/adapters/sqlClient.ts` (one small SQL interface), test wiring, README and REPORT.md. Do not change the ports unless a method is truly missing. Do not run migrations or touch live Turso.
- What to port: read `cloudflare/database.ts` and its query helpers. Implement `SharedStore`, `IdentityStore` and `PracticeStore` over the add-only migrations already in those modules. Every query uses parameters. Store reads stay scoped to the caller. No Firestore imports.
- Tests: a fake SQL client that records SQL and params; cover insert, read by id, scoped read, disabled profile, duplicate attempt once, and that no answer or learner text goes into audit lines.
- CI: add `test:adapters`, chain into `test:unit`. Report: source files read, file table with line counts, checks. Do not deploy.

#### Agent report
Implemented `api/adapters/sqlClient.ts` and `api/adapters/turso/` with `TursoSharedStore`, `TursoIdentityStore` and `TursoPracticeStore` over the existing add-only migrations. The ports did not change. Tests use a fake SQL client that records SQL and params and cover insert, read by id, scoped reads, disabled profile, duplicate attempt counted once, and audit lines with no answer or learner text. Added `test:adapters`, chained it into `test:unit`, added a CI step, plus README and REPORT. Schema gaps noted for later add-only migrations: `profiles` has no `enabled` column, `attempts` has no `outcome` column, and identity `guardian_links` has no `status` column. Migration not run, nothing deployed.

### TASK-023 - One API Worker with module routes and a router
- Agent: freebuff
- Lane: 15, API worker
- Branch: `agent/freebuff/task-023-api-worker-skeleton` from main
- Status: review
- Needs first: TASK-015 to TASK-019 on main.
- Objective: a new Worker entry at `api/worker/` mounts one route table per module, uses only module public functions, and answers `/api/health`. Carries out Phase 2.
- Scope: create `api/worker/` and one wrangler config for it, plus a CI build check. Do not edit `medhora/`, `cloudflare/` or existing deploy workflows. Do not switch anything live.
- What to build: read `medhora/worker/index.ts` and `cloudflare/worker.ts` for route shapes. Small files: router, error mapping, auth middleware over `api/identity/`, rate limit and audit through `api/shared/`. Routes are thin: parse, guard, call the module, return JSON with no-store. A module not wired yet returns 501.
- Tests: route tests with in-memory stores; missing token 401, wrong role 403, unknown route 404, health 200, module error maps to a safe reply.
- CI: `test:worker`, plus a build check for the new Worker. Do not deploy.

#### Agent report
Done on branch `agent/freebuff/task-023-api-worker-skeleton`. Added `api/worker/` with one entry (`index.ts`), one router, one route table per module, and `wrangler.jsonc`. The request pipeline runs auth through `api/identity`, rate limit and audit through `api/shared`, safe error mapping, and returns JSON with `no-store`. Health answers 200, unknown routes 404, wrong method 405, missing token 401, wrong role 403, rate limit 429, and module errors give a safe reply with no internals. Content, learning and admin tables return 501 until they are wired. 37 worker tests pass with in-memory stores, `bun run lint` passes, the worker strict typecheck passes, `bun run build:worker` (wrangler dry run) passes, and the existing module suites still pass. CI gained `test:worker` (chained into `test:unit`) and `build:worker` in the risky tier, and `classifyCiChange.mjs` sends `api/worker/` changes to the risky tier. `medhora/`, `cloudflare/` and deploy workflows are untouched. No deployment, no merge. Full file table and checks: `api/worker/REPORT.md`.

### TASK-020 - Port the AI tutor behind an off flag into api/tutor
- Agent: chatgpt
- Lane: 13, Tutor
- Branch: merged via PR #361 (squash f240b154) from `agent/openhands/task-020-tutor`
- Status: done (merged 2 January 2027)
- Objective: the tutor logic lives in `api/tutor/` with one provider interface, guardrails and logging, and `tutor.enabled` stays off by default. Carries out `docs/ARCHITECTURE.md` section 4.1 (the tutor row) and section 9.
- Scope: create `api/tutor/` only, plus test wiring in root `package.json` and CI. Do not touch other `api/` folders, `medhora/`, `src/`, `server/`, `cloudflare/` or existing tests.
- What to port: read `src/lib/aiTutor.ts` and the tests under `tests/` that cover it. Copy the real logic as small files: one `ask(context)` entry, hints before answers, no personal data in prompts, output filtering, rate limits through a small interface, and one log line per exchange with no child data. Define `TutorProvider` and `TutorStore` in `api/tutor/ports.ts` with in-memory versions for tests. Read the flag through an injected `FlagReader`, default off. When the flag is off, every call returns a safe refusal. No Gemini, Firebase, database or network calls in `api/tutor/`. Do not write a slim new version from memory.
- Tests: port the existing tutor tests and add tests for the new interfaces. Cover: flag off refuses; personal data is stripped; answer leak is blocked; every call is logged once; missing provider is refused. All must pass.
- CI: add `test:tutor` in root `package.json` and chain it into `test:unit`. If `package.json` conflicts, rebase on main and keep all scripts.
- README: add `api/tutor/README.md` that says what the module owns, the `TutorProvider`, `TutorStore` and `FlagReader` interfaces, the off-by-default rule, and how to run its tests.
- Size: about 2000 to 3000 lines of code, tests and docs across many small files. Rules: `docs/CODING_RULES.md`, one job per file, 500 aim, 1200 limit, tests in their own files today, no padding.
- Done when: `api/tutor/` holds the ported tutor logic behind the off flag, its tests pass locally and in CI, no Gemini or Firebase import remains, the README and a report table with line counts are there, and the CI gate is green on the pull request.
- Checks: the new tests pass locally and in CI, the existing checks still pass, and the CI gate is green. Do not deploy.

#### Agent report
(empty)

### TASK-019 - Port staff console logic into api/admin: releases, users, dashboards and audit views
- Agent: to be named by Gopal
- Lane: 12, Admin
- Branch: `agent/<name>/task-019-admin-module` from main
- Status: open
- Objective: staff console logic now lives in a new folder `api/admin/` as plain TypeScript with its tests passing. It covers release actions, user management, dashboards and audit log views, has one store interface, and has no Firestore or Gemini imports. Carries out `docs/ARCHITECTURE.md` section 4.1 (the admin row), section 5.5 and Phase 7.
- Scope: create the new folder `api/admin/` only, plus the smallest change to the root test command or CI workflow needed to run its tests. Start from main. Do not touch `medhora/`, `api/identity/`, `api/guardian/`, `api/learning/`, `api/content/`, `api/practice/`, `api/shared/`, `src/`, `server/`, `cloudflare/` or the existing tests.
- What to port: read the real staff and admin code in the repo: the admin routes in `medhora/worker/index.ts`, the admin screens and data calls in `medhora/src/`, the release and review queue code in `server/lib/questionBankRepository.ts` and the pilot console, the user and role management in `cloudflare/database.ts` and `cloudflare/worker.ts`, and the admin and release tests in `medhora/tests/` and `tests/`. Copy that logic into `api/admin/` as small files: list users and change an enabled flag or role, list the review queue and record a review decision, create and list releases, build the admin dashboard counts, and read the audit log. Use the other modules only through small interfaces so `api/admin/` does not import their tables directly. Copy the real tests that cover them. Do not write a slim new version from memory.
- Store interface: define `AdminStore` in `api/admin/ports.ts` with read and write methods for users, review decisions, releases and audit lines. Add an in-memory version in `api/admin/memory.ts` for tests. Keep audit reads behind a small interface.
- Roles and rules: every action requires the `admin` role. Only release actions and review decisions change content state. An unknown role or a student or guardian caller is refused. A release record names who released it and when. Audit views never show answers, names, emails, ages or learner data.
- Schema: add one add-only SQL file `api/admin/migrations/0001_admin.sql` only if a table this module owns is truly missing from sections 5.2 and 5.5. Do not duplicate tables owned by `api/content/`, `api/identity/` or `api/shared/`; note any overlap in the report. Do not run the migration anywhere.
- Privacy: never put real names, emails, ages or learner data in tests or in git. Use made-up sample ids only.
- Tests: port the existing admin and release tests and add tests for the new interfaces. Cover: an admin lists users and toggles one enabled flag; a non-admin is refused on every admin action; a review decision and a release are saved with actor and time; dashboard counts match the seeded rows; an audit view returns no learner data. All of them must pass.
- CI: make the new tests run in CI. Add a script `test:admin` in the root `package.json` and chain it into the existing unit test command that CI runs. You may edit the root `package.json` scripts and the CI workflow for this, and nothing else outside `api/admin/`. If `package.json` has a merge conflict, rebase on main and keep all new scripts.
- README: add `api/admin/README.md` that says what the module owns, the `AdminStore` interface, the admin-only rule, and how to run its tests.
- Size: this is a large task. Expect at least about 2000 lines of code, tests and docs across many small files, and aim to stay under 3000.
- Coding rules: follow `docs/CODING_RULES.md`. One job per file. Aim for 500 lines or fewer per file, 1200 is the limit. Keep tests in their own files today. Do not pad or repeat code to reach the size.
- Done when: `api/admin/` holds the ported staff console logic with the `AdminStore` interface, the ported tests pass in the CI run on the pull request, no Firestore or Gemini import remains in `api/admin/`, the README is there, the existing checks still pass, and the CI gate is green.
- Checks: the new tests pass locally and in CI, and the CI gate is green on the pull request. Do not deploy.

#### Agent report
(empty)

### TASK-018 - Port guardian links, consent, export and delete into api/guardian with a store interface
- Agent: freebuff
- Lane: 11, Guardian
- Branch: `agent/freebuff/task-018-guardian-module` from main
- Status: done
- Objective: parent-child links, consent records, data export and data deletion now live in a new folder `api/guardian/` as plain TypeScript with its tests passing. It has one store interface and no Firestore or Gemini imports. Carries out `docs/ARCHITECTURE.md` section 4.1 (the guardian row), section 5.3 and Phase 5.
- Scope: create the new folder `api/guardian/` only, plus the smallest change to the root test command or CI workflow needed to run its tests. Start from main. Do not touch `medhora/`, `api/identity/`, `api/learning/`, `api/content/`, `api/practice/`, `api/shared/`, `src/`, `server/`, `cloudflare/` or the existing tests.
- What to port: read the real guardian code added by TASK-012 and the pilot's guardian code: `medhora/worker/guardian.ts`, the guardian routes in `medhora/worker/index.ts`, the guardian tables in `medhora/migrations/0006_guardian.sql`, `cloudflare/database.ts` and `cloudflare/worker.ts` (guardian link, consent and deletion), and the guardian assertions in `medhora/tests/guardian-worker.test.ts`. Copy that logic into `api/guardian/` as small files: link a guardian to a child by a short code, list linked children, grant or withdraw consent for a scope, check whether consent is active, build the export for a child, and delete a child's records while keeping one audit line with no child data. Copy the real tests that cover them. Do not write a slim new version from memory.
- Store interface: define `GuardianStore` in `api/guardian/ports.ts` with read and write methods for guardian links, consents and data requests. Add an in-memory version in `api/guardian/memory.ts` for tests. Keep audit writes behind a small interface so the module does not import `api/shared/` directly.
- Roles and rules: a guardian reads and changes only children with an active link whose guardian id matches the caller. A student without a link and active consent is blocked from practice. Only the practice or all consent scope lets a child practise. Withdrawing consent blocks practice again. Deletion removes the child's profile, attempts and linked records and marks the request done. An unknown scope is refused.
- Schema: add one add-only SQL file `api/guardian/migrations/0001_guardian.sql` with the tables from section 5.3 that this module owns: `guardian_links`, `consents` and `data_requests`, using the names and columns listed there. Do not duplicate the `profiles` or `guardian_links` tables from `api/identity/`; note the overlap in the report. Do not run the migration anywhere.
- Privacy: consent withdrawal and deletion keep an audit line without child data. Never put real names, emails, ages or learner data in tests or in git. Use made-up sample ids only.
- Tests: port the existing guardian tests and add tests for the new interfaces. Cover: the full journey from link to consent to export to withdrawal to delete; a wrong guardian is refused; a child is blocked without active consent and allowed with it; an unknown scope is refused; export returns only the child's linked records; deletion removes them and leaves an audit line with no child data. All of them must pass.
- CI: make the new tests run in CI. Add a script `test:guardian` in the root `package.json` and chain it into the existing unit test command that CI runs. You may edit the root `package.json` scripts and the CI workflow for this, and nothing else outside `api/guardian/`. If `package.json` has a merge conflict, rebase on main and keep all new scripts.
- README: add `api/guardian/README.md` that says what the module owns, the `GuardianStore` interface, the consent and deletion rules, and how to run its tests.
- Size: this is a large task. Expect at least about 2000 lines of code, tests and docs across many small files, and aim to stay under 3000.
- Coding rules: follow `docs/CODING_RULES.md`. One job per file. Aim for 500 lines or fewer per file, 1200 is the limit. Keep tests in their own files today. Do not pad or repeat code to reach the size.
- Done when: `api/guardian/` holds the ported guardian logic with the `GuardianStore` interface, the ported tests pass in the CI run on the pull request, no Firestore or Gemini import remains in `api/guardian/`, the migration file and the README are there, the existing checks still pass, and the CI gate is green.
- Checks: the new tests pass locally and in CI, and the CI gate is green on the pull request. Do not deploy.

#### Agent report
Done on PR #231. Ported the guardian logic from `medhora/worker/guardian.ts`, the guardian routes in `medhora/worker/index.ts`, `medhora/migrations/0006_guardian.sql`, `cloudflare/worker.ts`, `cloudflare/database.ts` and `medhora/tests/guardian-worker.test.ts` into `api/guardian/` as small plain TypeScript files.

- `GuardianStore` in ports.ts, in-memory store and audit sink in memory.ts, and an `AuditSink` interface so the module does not import `api/shared/`.
- Add-only `api/guardian/migrations/0001_guardian.sql` with `guardian_links`, `consents` and `data_requests`. Not run anywhere.
- Overlap: `api/identity` also defines `guardian_links` for role checks. Merging both into one table needs a decision.
- Checks: 26 guardian tests pass, existing tests pass, CI gate green.
- Freebuff resolved a board conflict and added `api/guardian/REPORT.md`, then merged it as e7545bf.

Full file table and checks: `api/guardian/REPORT.md`.

### TASK-017 - Port sign-in checks and roles into api/identity with a store interface
- Agent: chatgpt
- Lane: 10, Identity
- Branch: `agent/gpt6/task-017-identity-module` from main
- Status: done
- Objective: sign-in checks and the three roles (student, guardian, admin) now live in a new folder `api/identity/` as plain TypeScript with its tests passing. It has one store interface and no Firestore or Gemini imports. Carries out `docs/ARCHITECTURE.md` section 4.1 (the identity row), section 5.3 and Phase 2.
- Scope: create the new folder `api/identity/` only, plus the smallest change to the root test command or CI workflow needed to run its tests. Start from main. Do not touch `medhora/`, `api/learning/`, `api/content/`, `api/practice/`, `api/shared/`, `src/`, `server/`, `cloudflare/` or the existing tests.
- What to port: read the real sign-in and role checks in the repo: the session check in `medhora/worker/` and `cloudflare/`, the Firebase token check, the admin check in `medhora/worker/`, the guardian link check added by TASK-012, and the role checks in `server/`. Copy that logic into `api/identity/` as small files: profile lookup, role guard, session read, and a request guard that returns a safe error for a missing or wrong role. Copy the real tests that cover them. Do not write a slim new version from memory.
- Store interface: define `IdentityStore` in `api/identity/ports.ts` with read methods for a profile by id and a guardian link by child id. Add an in-memory version in `api/identity/memory.ts` for tests. Also define a small `TokenVerifier` interface so the module does not import Firebase directly. Do not copy or wrap `api/shared/`: use its error and check helpers only if they are already on main, and say so in the report.
- Roles: only `student`, `guardian` and `admin` exist. An unknown role is refused, never treated as admin. A child may not read another child's profile. A guardian may read only children linked to them. Admin is checked by role only.
- Schema: add one add-only SQL file `api/identity/migrations/0001_identity.sql` with a `profiles` table (id, role, created_at) and a `guardian_links` table (guardian_id, child_id, linked_at), matching the names in section 5.3 where they are listed. Do not store passwords. Do not run the migration anywhere.
- Privacy: never put real names, emails, ages or learner data in tests or in git. Use made-up sample ids only.
- Tests: port the existing tests and add tests for the new interfaces. Cover: an unknown or missing role is refused; a student cannot read another student's profile; a guardian reads only their linked children; an admin passes the role guard; a bad or expired token is refused; store reads are scoped to the caller. All of them must pass.
- CI: make the new tests run in CI. Add a script `test:identity` in the root `package.json` and chain it into the existing unit test command that CI runs. You may edit the root `package.json` scripts and the CI workflow for this, and nothing else outside `api/identity/`. If `package.json` has a merge conflict, rebase on main and keep all new scripts.
- README: add `api/identity/README.md` that says what the module owns, the `IdentityStore` and `TokenVerifier` interfaces, and how to run its tests.
- Size: this is a large task. Expect at least about 2000 lines of code, tests and docs across many small files, and aim to stay under 3000.
- Coding rules: follow `docs/CODING_RULES.md`. One job per file. Aim for 500 lines or fewer per file, 1200 is the limit. Keep tests in their own files today. Do not pad or repeat code to reach the size.
- Done when: `api/identity/` holds the ported sign-in and role logic with the `IdentityStore` interface, the ported tests pass in the CI run on the pull request, no Firestore or Gemini import remains in `api/identity/`, the migration file and the README are there, the existing checks still pass, and the CI gate is green.
- Checks: the new tests pass locally and in CI, and the CI gate is green on the pull request. Do not deploy.

#### Agent report
Done by gpt1 on PR #227, merged by Freebuff as e1bf4b56. 32 files, 82 identity tests pass, existing tests pass, CI gate green. Freebuff sent it back once for two failing request guard tests and a slim first version; the second push fixed the tests and ported the guardian and Firebase verification logic.

### TASK-016 - Port practice sessions and attempts into api/practice with a store interface
- Agent: chatgpt
- Lane: 9, Practice
- Branch: `agent/gpt6/task-016-practice-module` from main
- Status: done
- Objective: practice sessions and attempts now live in a new folder `api/practice/` as plain TypeScript with its tests passing. It has one store interface and no Firestore or Gemini imports. Carries out `docs/ARCHITECTURE.md` section 4.1 (the practice row), section 5.4 and Phase 3, step 2.
- Scope: create the new folder `api/practice/` only, plus the smallest change to the root test command or CI workflow needed to run its tests. Start from main. Do not touch `medhora/`, `api/learning/`, `api/practice/` (done), `api/shared/`, `src/`, `server/`, `cloudflare/` or the existing tests.
- What to port: read the practice scoring and attempt-recording code in the repo: `medhora/worker/index.ts` (the practice answer and next handlers), `medhora/shared/questionGenerator.ts` (answer checking only), `medhora/worker/pointsStreak.ts`, and the prototype's attempt and session code in `server/` and `cloudflare/` (for example `cloudflare/database.ts` and `cloudflare/worker.ts`). Port the real logic into `api/practice/` as small files: a session starter (kind `practice`, `check` or `diagnostic`), an attempt recorder, scoring (10 points for correct, 4 for wrong, each attempt once), and session summaries. Copy the real tests that cover them. Do not write a slim new version from memory.
- Store interface: define `PracticeStore` in `api/practice/ports.ts` with read and write methods for sessions and attempts. Add an in-memory version in `api/practice/memory.ts` for tests. Also define a small `AnswerChecker` interface so the module does not import a question generator directly.
- Schema: add one add-only SQL file `api/practice/migrations/0001_practice.sql` with the tables from section 5.4: `sessions`, `attempts` and `misconception_events`, with the columns listed there. Do not add a `mastery` table: mastery is written only by the learning engine. Do not run the migration anywhere.
- Privacy: an attempt holds the learner's own response and result. Never put names, emails, ages or any learner data in test files or in git.
- Tests: port the existing tests and add tests for the new interfaces. Cover: an attempt is saved once with its result and time; points count 10 for correct and 4 for wrong and never count the same attempt twice; a session has one kind and an end time; a store read returns only that learner's attempts. All of them must pass.
- CI: make the new tests run in CI. Add a script such as `test:practice` in the root `package.json` and chain it into the existing unit test command that CI runs. You may edit the root `package.json` scripts and the CI workflow for this, and nothing else outside `api/practice/`. If `package.json` has a merge conflict, rebase on main and keep all new scripts.
- README: add `api/practice/README.md` that says what the module owns, the `PracticeStore` and `AnswerChecker` interfaces, that mastery stays with the learning engine, and how to run its tests.
- Size: this is a large task. Expect at least about 2000 lines of code, tests and docs across many small files, and aim to stay under 3000.
- Coding rules: follow `docs/CODING_RULES.md`. One job per file. Aim for 500 lines or fewer per file, 1200 is the limit. Keep tests in their own files today. Do not pad or repeat code to reach the size.
- Done when: `api/practice/` holds the ported practice logic with the `PracticeStore` interface, the ported tests pass in the CI run on the pull request, no Firestore or Gemini import remains in `api/practice/`, the migration file and the README are there, the existing checks still pass, and the CI gate is green.
- Checks: the new tests pass locally and in CI, and the CI gate is green on the pull request. Do not deploy.

#### Agent report
Done by gpt1 on PR #225, merged by Freebuff as 132d472. 25 files, 73 tests pass, CI gate green.

### TASK-015 - Port shared platform services into api/shared: audit log, feature flags, limits and checks
- Agent: freebuff
- Lane: 8, Shared platform
- Branch: `agent/freebuff/task-015-shared-services` from main
- Status: done
- Objective: rate limiting, the audit log, feature flags, structured errors and input checks now live in `api/shared/` as plain TypeScript with its tests passing. The AI tutor flags are off by default. Carries out `docs/ARCHITECTURE.md` section 4.1 (the shared row), section 5.5, and Phase 1, and part of Phase 2.
- Scope: create `api/shared/` only, plus the smallest test wiring in the root `package.json` or CI workflow. Do not touch `medhora/`, `api/learning/`, `api/content/`, `api/practice/`, `src/`, `server/`, `cloudflare/` or the existing tests. Port the existing rate limit, audit log, flag, monitoring and input check code from `cloudflare/` and `server/` with its real tests. Add `SharedStore` in `api/shared/ports.ts` with an in-memory version, and one add-only `api/shared/migrations/0001_shared.sql` with the audit log and feature flag tables from section 5.5 (check the exact names there). Audit lines never hold answers, names, emails, ages or learner data. Add `test:shared` and chain it into the unit test command, plus `api/shared/README.md`. Size about 2000 to 3000 lines; rules 500 aim, 1200 limit. Do not deploy.

#### Agent report
Assigned to Freebuff on Gopal's instruction on 2026-12-31. Merged as 1ade1ce on 2026-12-31, PR #224. CI gate green, 24 tests pass.

### TASK-014 - Port the curriculum and question bank into api/content with a store interface
- Agent: freebuff
- Lane: 7, Content
- Branch: `agent/gpt6/task-014-content-module` from main
- Status: in progress
- Objective: the curriculum and question bank code lives in `api/content/` as plain TypeScript with its tests passing, one store interface, and no Firestore or Gemini imports. Carries out `docs/ARCHITECTURE.md` sections 5.2 and 7, and Phase 4, step 1.
- Scope: create `api/content/` only, plus test wiring in the root `package.json` or CI workflow. Do not touch `medhora/`, `api/learning/`, `api/shared/`, `api/practice/`, `src/`, `server/`, `cloudflare/` or the existing tests.
- What to port: `src/data/curriculum.ts`, `src/data/curriculumCatalog.ts`, `src/data/generatedP6Objectives.ts`, the question types in `src/types/questionBank.ts`, `src/lib/questionBankPolicy.ts`, `server/lib/questionBankStaticFallback.ts`, `server/lib/questionBankRepository.ts`, `server/lib/questionBankValidator.ts` (the functions the repository uses) and any non-UI module they need. Copy the real logic and the real tests.
- Store interface: `ContentStore` in `api/content/ports.ts` for items, reviews, releases and generated items, plus an in-memory version in `api/content/memory.ts`. Curriculum data stays as plain data files.
- Schema: one add-only `api/content/migrations/0001_content.sql` with `items`, `item_reviews`, `releases` and `generated_items` from section 5.2. No `item_keys` table: answers stay in the public files by Gopal's decision.
- Size about 2000 to 3000 lines. Rules: `docs/CODING_RULES.md`, 500 aim, 1200 limit. Do not deploy.

#### Agent report
gpt6 started this on PR #221 and stopped blocked: curriculum data, types, policy, store, migration and small tests are done. Missing: full static fallback, full question bank repository, validator functions and the original repository and fallback tests. Freebuff took the task back on 2026-12-31 and continues on the same branch and draft PR #221.

### TASK-013 - Port the adaptive learning engine into api/learning with its tests
- Agent: freebuff
- Lane: 7, Learning engine
- Branch: `agent/freebuff/task-013-learning-engine` from main
- Status: queued
- Objective: the prototype's adaptive learning engine now lives in `api/learning/` as plain TypeScript with its tests passing, free of Firestore and Gemini. Carries out `docs/ARCHITECTURE.md` section 6, steps 1 to 3, and the port part of Phase 6.
- Scope: create `api/learning/` only, plus test wiring. Replace database and AI access with `AttemptsReader` and `MasteryStore`, with in-memory versions for tests. Port the prototype tests into `api/learning/tests/`. Do not touch `medhora/`, `api/content/`, `api/shared/`, `api/practice/`, `cloudflare/`, `src/`, `server/` or the existing tests.

#### Agent report
gpt1 and GEM1 both tried and could not run tests in their sessions. Freebuff takes this task after TASK-014 ends.

## Done tasks

Each task was merged to main after Freebuff checked it against its scope. Full reports are in the git history.

- TASK-001 - Get PR #161 checks passing (chatgpt). Merged as 606b800.
- TASK-002 - Geometry question templates for the Medhora app (chatgpt).
- TASK-003 - Student sign-in for the Medhora app (chatgpt).
- TASK-004 - Medhora cover and home look (chatgpt).
- TASK-005 - Admin dashboard and real student data for Medhora (chatgpt).
- TASK-006 - Medhora cover page rebuild to match the NovaStudy reference (chatgpt).
- TASK-007 - Sign-up questions and topic-accurate practice for Medhora (chatgpt).
- TASK-008 - Student app shell and home in the owner's reference format (chatgpt). Merged as 10da4ca, deployed.
- TASK-009 - Points and daily streak from real practice, plus fix for the flaky decimal test. Merged as 1c087b0. Deployed with TASK-012 on 2026-12-31.
- TASK-010 - Trim PR #198 to three practice modes and complete its report (chatgpt). Merged as 2fadc68, deployed.
- TASK-011 - Merge rules and the architecture doc (freebuff). Merged as 40bfadb.
- TASK-012 - Guardian link, consent, export and delete for MEDHORA, plus PDF removal and repo safety CI check. Merged as 4961af4. Freebuff fixed one bug before merge: only the consent scope lets a child practise. Deployed on 2026-12-31.
- TASK-015 - Shared services into api/shared: audit log, feature flags all off by default, rate limiter, safe error replies, input checks, monitoring hook and the add-only migration (freebuff). Merged as 1ade1ce. Not yet deployed.
- TASK-016 - Practice sessions and attempts into api/practice with a store interface (chatgpt, gpt6). Merged as 132d472. Not yet deployed.
- TASK-017 - Sign-in checks and roles into api/identity with a store interface (chatgpt, gpt1). Merged as e1bf4b56. Not yet deployed.
- TASK-018 - Guardian links, consent and export and delete into api/guardian with a store interface (freebuff). Merged as e7545bf. Not yet deployed.

## Safety rules

- S11. Anyone Gopal or a collaborator names may merge, whether a person or an agent. The required `CI gate` check stays on and is never bypassed. Nobody may switch it off or bypass it to merge.
- S12. Whoever merges notes in the pull request which instruction from Gopal they acted on.
- S13. Freebuff checks every merge it did not make.
- S14. Changes to the deploy workflows, migrations, sign-in and safety checks are risky changes. Freebuff merges those, unless Gopal says otherwise for that specific pull request.
- S15. Each agent opens pull requests and commits under one GitHub account, named in its task.
