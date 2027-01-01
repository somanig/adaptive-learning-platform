# Canonical integration reconciliation

**Date:** 31 December 2026
**Main commit checked:** `e353d7c276b7ffa5d852632c8605176f572ffe14` ("Docs: full roadmap task list TASK-051 to TASK-121 (#266)")
**Main `CI gate`:** success (Cloud CI run 53039923663, job 164236987221)
**Scope:** documentation and verification only. No code, workflow, migration, deploy or merge. `docs/ARCHITECTURE.md` and the task board were not changed.

This record compares `docs/HANDOVER.md`, `README.md` and the task list with what is actually on `main` and in open pull requests.

## 1. Open pull requests at check time

All pull requests below are open to `main`. Each head commit has `CI gate` conclusion `success`.

| PR | Title / task | Head commit | Files changed | State |
|---|---|---|---|---|
| #234 | TASK-020 tutor module behind an off flag | `f9c5f0eadb622dcc61e1aa55cc8234450f8bc2d3` | 65 files: `api/tutor/` source, tests, README, report; `package.json`; `.github/workflows/cloud-ci.yml` (`test:tutor`) | Open; base branch snapshot `cfe4f99` (behind current `main`) |
| #238 | Docs refresh of `docs/MAIN_BRANCH_RECONCILIATION_2026-12-30.md` | `f069a976cd22c6216e4b8417e52b1772cd04e166` | 1 doc | Open; adds a dated addendum only |
| #264 | TASK-024 MEDHORA read routes on the API Worker | `89565db11cb1c185fa159c04f847765f083fa6cd` | 20 files: `api/worker/reads/`, route tables and tests, `api/worker/REPORT.md`, board docs | Open; not merged |
| #265 | Update `docs/tasks/ASSIGNMENTS.md` for TASK-024 | `2a9ecb479e2fd7f0fba8d0c500fbd480f8e7e8b2` | 1 doc | Open; board-related, not changed here |
| #267 | TASK-022 Turso adapters for content, guardian, admin and learning | `e2d363fe52307feca16aeef1720696feedadd4cc` | 14 files: `api/adapters/turso/` adapters, tests, README, report, board docs | Open; not merged |
| #268 | TASK-030 connect the learning engine to practice and checks | `2038a9e52b65e465a7e9a6318207563794933ab0` | 12 files: `api/learning/service/`, tests, README, report, `package.json`, board docs | Open; not merged |
| #269 | TASK-049 restore drill and rollback steps | `298d44939eaea96bad78efc9116d69c5bd4a05dc` | 5 files: `docs/BACKUP_AND_RESTORE.md`, `scripts/tests/restoreRollbackArgs.test.ts`, `package.json`, board docs | Open; not merged |

The previously active pull requests #234, #264, #267, #268 and #269 are all still open and were not merged.

## 2. Task status matrix

| Task ID | Current status | Main branch evidence | PR number | Missing dependency | Next action |
|---|---|---|---|---|---|
| TASK-020 | In review (open PR) | `api/tutor/` is not on `main` | #234 | Merge decision; PR base is older than `main` | Owner reviews and merges; then TASK-050 can proceed |
| TASK-022 | In review (open PR) | Only shared, identity and practice adapters are on `main` (`api/adapters/turso/`) | #267 | Merge decision; chosen `guardian_links` table needs owner sign-off | Owner confirms table choice and merges; then TASK-046 and TASK-048 unblock |
| TASK-024 | In review (open PR) | `api/worker/` on `main` has only the TASK-023 skeleton routes; no MEDHORA read routes | #264 | Merge of #264 | Merge; then TASK-031 and TASK-029 can proceed |
| TASK-030 | In review (open PR) | `api/learning/service/` is not on `main` | #268 | Merge of #268 | Merge; then TASK-037 unblocks |
| TASK-031 | Open, not started | `api/worker/routes/` has no MEDHORA write routes; admin writes return 501 | None | TASK-024 on `main` | Start after #264 merges |
| TASK-040 | Open, not started | Only the general Worker rate limiter from TASK-023 is on `main`; no per-route limit table or abuse controls | None | TASK-023 (merged) | Ready to start |
| TASK-041 | Done, merged | `scripts/backupGuard.ts`, `scripts/migrationRunner.ts`, `api/backup/`; guard step in both deploy workflows | #260 (`69fa6c6`) | None | Closed; live drill evidence still owned by ops |
| TASK-042 | Done, merged | `api/shared/flags.ts`, `docs/FLAGS_AND_ROLLOUT.md`, tests | #262 (`93523d0`) | None | Closed; rollout order is for owner approval |
| TASK-046 | Open, not started | Export and delete exist only in the live MEDHORA Worker; `api/guardian` covers one store | None | TASK-022 on `main` | Start after #267 merges |
| TASK-047 | Open, not started | `api/shared/monitoring.ts` hook exists; no dashboards, alert rules or `docs/MONITORING.md` | None | TASK-023 (merged) | Ready to start |
| TASK-049 | In review (open PR) | Restore drill scripts exist on `main`; rollback runbook section and argument test are not on `main` | #269 | Merge of #269 | Merge; owner approves any live restore drill |

Other tasks on `main`: TASK-001 to TASK-018, TASK-019 (`eff9f50`), TASK-021 (`4b1bd9e`), TASK-023 (`f0769a0`), TASK-025 to TASK-028, TASK-044, TASK-045 are merged. TASK-013 (`1b11e1c`) is merged. TASK-043, TASK-048, TASK-050 and TASK-051+ are not started.

Note: some merged task blocks still appear in `docs/tasks/TASK-021-035.md` and `docs/tasks/TASK-036-050.md` (for example TASK-025 to TASK-028, TASK-041, TASK-042, TASK-044, TASK-045). The task board was not edited in this task.

## 3. Existing modules and production routes on `main`

Modules on `main`: `api/shared`, `api/practice`, `api/identity`, `api/guardian`, `api/content` (with review and release flow), `api/generator`, `api/curriculum`, `api/learning`, `api/admin`, `api/backup`, `api/worker` (skeleton), `api/adapters/turso` for shared, identity and practice only, and `api/migrations/merge`.

The live product is still the MEDHORA Worker (`medhora/worker/index.ts`, `medhora/worker/guardian.ts`) over Turso. The unified API Worker is not deployed: `createDepsFromEnv` returns `null`, so only `GET /api/health` answers 200 and other routes get a safe 503.

Live MEDHORA routes on `main`:

| Method and path | Guard | Store |
|---|---|---|
| `GET /api/health`, `GET /api/config`, `GET /api/subjects` | Public | Turso for health; config from env |
| `GET /api/practice/next` | Firebase ID token; profile and consent checks | Turso `medhora_profiles`, `guardian_links`, `consents`, `curriculum` |
| `POST /api/practice/answer` | Firebase ID token | Turso `practice_attempts` |
| `GET /api/me/profile`, `PUT /api/me/profile` | Firebase ID token | Turso `medhora_profiles` |
| `GET /api/me/summary` | Firebase ID token; student or opted-in practice profile | Turso `practice_attempts`, `curriculum` |
| `GET /api/admin/summary`, `GET /api/admin/students`, `GET /api/admin/students/:uid`, `PATCH /api/admin/students/:uid/profile` | Firebase ID token and enabled `admin` role | Turso `medhora_profiles`, `users`, `practice_attempts`, `curriculum` |
| `GET /api/me/consent-status` | Firebase ID token | Turso `guardian_links`, `consents` |
| `POST /api/guardian/link`, `GET /api/guardian/children`, `POST /api/guardian/consent`, `POST /api/guardian/export`, `POST /api/guardian/delete` | Firebase ID token and enabled `guardian` role; active link checked per child | Turso `guardian_links`, `consents`, `data_requests`, `medhora_profiles`, `practice_attempts`, `users` and linked tables |

## 4. Canonical integration baseline (connected end to end today)

"Connected end to end" means the live browser calls the live MEDHORA Worker, which reads or writes Turso. The new `api/` modules are not in that path.

| Operation | Connected end to end today? | Path that exists | Gap |
|---|---|---|---|
| Authenticated student practice | Yes (live MEDHORA path) | `PracticePage` -> `GET /api/practice/next` -> MEDHORA Worker auth, profile, consent, curriculum lookup, question generator -> Turso | Uses old Worker and `medhora/shared/questionGenerator.ts`, not `api/practice` or `api/content` |
| Practice answer submission | Yes (live MEDHORA path) | `PracticePage` -> `POST /api/practice/answer` -> check answer, insert `practice_attempts` -> Turso | Browser sends the `question` object; Worker checks against that object. Handler does not re-check consent |
| Learning-engine updates | No | `api/learning` module only on `main`; wiring in PR #268 | Not wired to any live route; MEDHORA does not update mastery |
| Released-bank check sessions | No | `api/content` review and release module, `api/practice` session kinds in memory tests | No live check route or UI; content and learning routes on the new Worker return 501 |
| Guardian linking and consent | Yes (live MEDHORA path) | `GuardianDashboard` -> `/api/guardian/link`, `/children`, `/consent` -> `medhora/worker/guardian.ts` -> Turso | Uses old Worker direct SQL, not `api/guardian` module |
| Student access blocking | Yes for loading questions | `StudentConsentGate` via `GET /api/me/consent-status`; `GET /api/practice/next` returns 403 `CONSENT_REQUIRED` | `POST /api/practice/answer` has no consent check; a blocked student cannot load a question through the UI |
| Parent progress reads | No | Guardian dashboard lists linked children and consent only | No guardian progress route or screen |
| Reviewer decisions | No | `api/content` review queue and `api/admin` review decision module on `main` | No API route (content routes are 501) and no reviewer UI |
| Admin releases | No | `api/admin` release gate and `api/content` release flow on `main` | No API route and no release UI; MEDHORA admin page changes level and pathway only |
| Question reports | No | Generator has a report entry in `api/generator/service.ts`; TASK-036 not built | No student button, no Worker route, no queue screen |
| Export and deletion | Yes for current MEDHORA tables | Guardian dashboard -> `POST /api/guardian/export`, `POST /api/guardian/delete` -> `medhora/worker/guardian.ts` -> Turso; delete writes one `data_requests` line with null learner id | Not `api/guardian` module; delete does not cover tables owned by other new modules (TASK-046) |
| Audit and monitoring | No live app audit or alerting | New Worker pipeline writes `api.request` audit lines in memory tests; `api/shared/monitoring.ts` hook exists; `data_requests` row is the only delete audit line | New Worker is not deployed; no dashboards or alerts (TASK-047) |
| Rate limits | No | New Worker route buckets exist with in-memory tests | New Worker is not deployed; MEDHORA Worker has no rate limiter (TASK-040) |

## 5. Synthetic user journey trace

Journey traced on `main`: open app, sign in, complete a student profile, get blocked without consent, link as guardian, give consent, practise and submit answers, read progress, admin updates level, guardian exports and deletes. Data is synthetic; no live database was called.

| Screen | Data source | Read route | Write route | Permission guard | Database store | Dependent screens |
|---|---|---|---|---|---|---|
| Landing page (`LandingPage`, `/`) | Static page text; bundled curriculum counts; Firebase auth state | None | None | None | None | Sign-in links to `/practice` |
| Student home (`StudentHome` when signed in on `/`) | `StudentSummary` from API; bundled curriculum JSON | `GET /api/me/summary` | None | Firebase ID token; Worker requires student or opted-in profile | Turso `practice_attempts`, `curriculum` | Links to `/practice` |
| Practice sign-in card (`PracticePage`) | Firebase Auth | None | Firebase sign-in | None | Firebase Auth only | Profile form |
| Profile form (`PracticePage`) | Saved MEDHORA profile | `GET /api/me/profile` | `PUT /api/me/profile` | Firebase ID token | Turso `medhora_profiles` | Consent gate, practice, guardian dashboard, teacher view |
| Consent gate (`StudentConsentGate`) | Consent status and link code | `GET /api/me/consent-status` | None (refresh reads again) | Firebase ID token | Turso `guardian_links`, `consents` | Practice session |
| Guardian dashboard (`GuardianDashboard`, parent persona with practice off) | Linked children and consent; export payload | `GET /api/guardian/children` | `POST /api/guardian/link`, `POST /api/guardian/consent`, `POST /api/guardian/export`, `POST /api/guardian/delete` | Firebase ID token; enabled `guardian` role; active link per child | Turso `guardian_links`, `consents`, `data_requests`, `medhora_profiles`, `practice_attempts`, `users` | None |
| Practice session (`PracticePage`) | Bundled curriculum JSON for topic list; generated question | `GET /api/practice/next`, `GET /api/me/summary` | `POST /api/practice/answer` | Firebase ID token; profile and active consent on `next`; answer only checks token | Turso `curriculum`, `practice_attempts` | Session summary, student shell home |
| Student app shell (`StudentAppShell`) | Props from `PracticePage`; bundled curriculum JSON | Uses the summary already loaded by `PracticePage` | Profile edit returns to `PUT /api/me/profile` | Same as `PracticePage` | Same as `PracticePage` | Home, Levels & topics, Practice, Videos views |
| Admin page (`AdminPage`, `/admin`) | Dashboard counts, student list, student detail | `GET /api/admin/summary`, `GET /api/admin/students`, `GET /api/admin/students/:uid` | `PATCH /api/admin/students/:uid/profile` | Firebase ID token; enabled `admin` role on the Worker | Turso `medhora_profiles`, `users`, `practice_attempts`, `curriculum` | Student detail refresh after save |

### Buttons and controls that do not perform a real backend operation

| Screen | Control | Actual behaviour |
|---|---|---|
| Header / landing | Menu toggle, FAQ items, anchor links | Local UI state or in-page scroll |
| Student home | Notifications bell | Disabled; no feature |
| Student shell | Videos, video cards | Local modal with embedded YouTube playlist; external link only |
| Student home / shell | Open tutor, Send | Drawer shows "not connected"; input and button disabled; no route |
| Student shell | Chill corner, Stories, Pet shop, Study circle | Local "coming soon" view; no data collected |
| Student shell | Support Medhora | Local modal; donations disabled |
| Student shell | Points and streak pills, Updates, avatar menu | Local popovers using summary values; no write |
| Student shell | Level pills and Change on Levels & topics | Open profile edit; no write until profile is saved |
| Practice | Topic select, practice mode cards, Choose another option, Try again, Practise again | Local state only, or a read of `GET /api/practice/next` |
| Practice | Check consent status | Read only (`GET /api/me/consent-status`) |
| Teacher persona | Practise as a student | Local modal/profile edit only; "coming soon" text |
| Guardian | Delete data / Confirm delete | First click is local confirm state; second click calls `POST /api/guardian/delete` |
| Guardian | Export data | Real write; renders returned payload |
| Admin | Search box | Triggers the existing student list read; no separate write |
| Admin | Close student detail | Local state only |

## 6. Checks run for this docs refresh

- `node scripts/verifyDocsLinks.mjs --all-docs` — result recorded in the pull request.
- `node scripts/checkRepoSafety.mjs` — result recorded in the pull request.

No application code, migration, database, workflow or deployment was changed or run. No pull request was merged.
