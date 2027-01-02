# Execution plan: remaining tasks
Full roadmap coverage list (TASK-051 to TASK-121, all 74 roadmap items): docs/tasks/ROADMAP_TASKS.md

Branch: `agent/cursor/build-remaining`, cut from `main`. One commit per task, message `TASK-0NN: short title`. Push after each task. One draft pull request at the start, ready at the end. Never merge, never deploy, never run a migration.

Done on `main` (2027-01-02): TASK-001 to 018, 019, 020, 021, 022, 023, 025, 026, 027, 028, 029, 030, 031, 032, 033, 034, 035, 036, 037, 040, 041, 042, 044, 045, 049, 052, 054, 057, 058, 060, 067, 106, 115, 116, 117, 118. If `main` gains a module a task below would build (for example `api/admin/` from TASK-019), rebase, skip that task, and build later tasks on top of `main`.

Checks every task: `npx tsc --noEmit`, tests of modules touched, `bun run verify:fast` if root files change, `medhora/` build and tests for UI tasks. Before each push: `bun run lint`, `bun run test:unit`, `bun run test:modules`, `bun run build:worker`.

Every new `api/<name>/` folder has: `ports.ts`, `memory.ts`, small logic files, `tests/`, add-only unrun `migrations/0001_<name>.sql`, `README.md`, `REPORT.md`. No Firebase, Firestore, Gemini, network calls, or imports from `src/`, `server/`, `cloudflare/`, `medhora/`.

Wiring rule: in the first task that adds module tests, add `"test:modules": "bunx tsx --test api/*/tests/*.test.ts"` to `package.json` and run it once in the `validate` job of `.github/workflows/cloud-ci.yml`. After that, add no per-module scripts or CI lines.

## 1. TASK-019 - Admin module api/admin
- Needs: none (skip if `api/admin/` is on main).
- Build: `api/admin/` with `AdminStore`: releases, users, roles, dashboards, audit views; tests; migration; README; REPORT.
- Checks: admin tests pass; no Firestore or Gemini import in `api/admin/`.

## 2. TASK-041 - Backup before every migration and deploy guard
- Needs: none.
- Build: backup guard in `scripts/`; migration runner that refuses without a fresh Turso restore point and records it in `schema_migrations`; guard step in deploy workflows; tests.
- Checks: missing or failed backup stops the run; record written on success; dry run changes nothing.

## 3. TASK-042 - Flag rollout plan and kill switches
- Needs: TASK-015 (done).
- Build: flag for every new module, default off, admin-only on; per-objective and global generation kill switches; audit on flag read; `docs/FLAGS_AND_ROLLOUT.md` rollout order; tests.
- Checks: default off; admin-only on; kill switch stops serving at once; flag read audited.

## 4. TASK-020 - Tutor module api/tutor
- Needs: none.
- Build: fresh `api/tutor/` from its task block and `docs/ARCHITECTURE.md`; tutor behind an off flag; model access behind a port (no Gemini import); stripped context helper; tests; migration; README; REPORT. Ignore PR #234.
- Checks: tutor tests pass; no Gemini or Firebase import; flagged off by default.

## 5. TASK-022 - Turso adapters for content, guardian, admin and learning
- Needs: TASK-013, 014, 018, 021 (done) and TASK-019.
- Build: `api/adapters/turso/` adapters for `ContentStore`, `GuardianStore`, `AdminStore`, `AttemptsReader`, `MasteryStore`; reconcile the two `guardian_links` definitions to one table and note it in the report; fake SQL tests; extend `test:adapters`.
- Checks: pagination, release lookup, consent join, delete leaves one audit line with no child data, mastery written only through the engine store.

## 6. TASK-024 - Move MEDHORA read routes onto the new Worker
- Needs: TASK-023 (done).
- Build: read routes in `api/worker/` for curriculum, topics, questions, profile, admin counts; same keys, status codes and cache headers as `medhora/worker/index.ts`; one test per endpoint against a made-up sample.
- Checks: every read endpoint tested; worker build green; no write route moved; `medhora/` untouched.

## 7. TASK-040 - Rate limits and abuse controls on every public route
- Needs: TASK-023 (done).
- Build: `api/worker/` middleware and `api/shared/` wiring so every public route has a rate limit and safe error; tighter login and report limits; abuse event logged; limits table in the report.
- Checks: 429 with no details; per-user and per-IP keys; login and report tighter; event logged.

## 8. TASK-047 - Monitoring dashboards and alerts
- Needs: TASK-023 (done).
- Build: hooks in `api/worker/` and `api/shared/` for error rate, latency, failed sign-ins, blocked-by-consent; `docs/MONITORING.md` thresholds; tests.
- Checks: metric names fixed; alert fires at threshold; no personal data in labels; thresholds listed for approval.

## 9. TASK-030 - Connect the learning engine to practice and checks
- Needs: TASK-013, 014, 016, 027 (done).
- Build: `api/learning/service/` wiring using the ports of `api/learning/`, `api/practice/`, `api/content/`; script `test:learning-wire` in `package.json`; tests.
- Checks: attempt updates mastery once; generated answer never confirms mastery; released check answer confirms; revisit date set; duplicate attempt does not double count.

## 10. TASK-031 - Move MEDHORA write routes onto the new Worker
- Needs: TASK-024 (above).
- Build: write routes in `api/worker/` for practice answers, review decisions, consent actions, admin writes; parse, role guard, caller scope, module call, no-store JSON; audit through `api/shared/`; shape test per route.
- Checks: shapes match samples; missing token 401; wrong role 403; rate limit 429; audit once; guardian cannot write another child.

## 11. TASK-029 - Guardian and consent screens in MEDHORA
- Needs: TASK-023, TASK-024 (above).
- Build: `medhora/src/` screens for link by code, consent, export, delete; confirm step for withdraw and delete; blocked student screen with no questions; `medhora/worker/guardian.ts` only where a shape is missing.
- Checks: browser smoke for blocked and allowed; route tests for new shapes; medhora checks green.

## 12. TASK-032 - Student screens on the unified API
- Needs: TASK-031 (above).
- Build: home, practise, check and progress in `medhora/src/` read and write through the new Worker behind a flag; flag off keeps today's screens working.
- Checks: smoke with flag on and flag off; blocked child sees blocked screen; practice answer saves once; no ranking, streak penalty or ability label.

## 13. TASK-033 - Parent and guardian screens
- Needs: TASK-029 (above).
- Build: parent area in `medhora/src/` for link by code, consent, export, delete and simple progress; confirm steps; link code shown once; plain wording.
- Checks: full parent journey in browser smoke; wrong guardian refused; export shows only that child.

## 14. TASK-034 - Reviewer screens in MEDHORA
- Needs: TASK-027 (done), TASK-031 (above).
- Build: reviewer area in `medhora/src/`: queue, sign off one question, reported questions, sample served generated questions; calls content module routes; no release logic change; no batch sign-off here.
- Checks: sign-off saves reviewer, decision and time; non-reviewer refused; report list has no child data; samples only from logged generated items.

## 15. TASK-035 - Admin screens in MEDHORA
- Needs: TASK-019, TASK-031 (above).
- Build: admin area in `medhora/src/`: users, roles, releases, dashboard counts, audit views; no new powers.
- Checks: smoke per screen; non-admin refused on every action; audit view returns no names, emails, ages, answers or learner data; role change audited.

## 16. TASK-046 - Export and delete across all Turso stores
- Needs: TASK-022 (above).
- Build: `api/guardian/` export and delete across every store plus adapter wiring; delete never removes audit lines; runbook line on how to check a request finished.
- Checks: export covers all stored tables; delete clears each store; rerun is safe; wrong guardian refused.

## 17. TASK-048 - Question bank queries at a million rows
- Needs: TASK-021 (done), TASK-022 (above).
- Build: add-only index migration; query review of content queries; benchmark script with generated fake rows; plans and timings in the report.
- Checks: no full table scan in query plans; pages stable while rows change; benchmark result recorded.

## 18. TASK-049 - Restore drill and rollback steps
- Needs: TASK-041 (above).
- Build: backup script and restore-into-scratch script; short runbook (extend `docs/BACKUP_AND_RESTORE.md`); dry run test.
- Checks: dry run only; runbook matches scripts; no restore on live Turso.

## 19. TASK-036 - Report this question button
- Needs: TASK-028 (done), TASK-032 (above).
- Build: one-tap button in the student UI; one guarded route in `api/worker/`; queue entry through `api/generator/` or `api/content/` store.
- Checks: report reaches queue once; duplicate ignored; rate limited; fixed reason list, no child free text; queue entry has no child data.

## 20. TASK-037 - Mastery and come-back prompts in the student view
- Needs: TASK-030 (above), TASK-032 (above).
- Build: progress screen shows mastery per objective and "come back to this" prompts from `next_review_at`; mastery only from the learning engine.
- Checks: mastery from engine output; revisit prompt on the right day; no weak or slow labels; another child's progress refused.

## 21. TASK-050 - Tutor consent and flag wiring in the app
- Needs: TASK-020 (above), TASK-033 (above), TASK-018 (done).
- Build: tutor entry in `medhora/src/`, one flag, own consent scope check, call to `api/tutor/`, every exchange logged; flag off by default; hints before answers.
- Checks: no consent means no tutor; flag off gives safe refusal; prompts carry no names or emails; every call logged.

## 22. TASK-038 - Accessibility pass on student and parent screens
- Needs: TASK-032, TASK-033 (above).
- Build: markup and style fixes only in `medhora/src/` for keyboard use, contrast, labels and screen readers; record tool and result in the report.
- Checks: keyboard path for practice answer, consent and link; contrast report; heading order check; known gaps written down.

## 23. TASK-039 - End-to-end tests in CI for the full family journey
- Needs: TASK-032, TASK-033 (above).
- Build: one test folder and one CI job; journey: sign up, link, consent, practice, check, export, delete; blocked child before consent; learners marked `is_test`.
- Checks: job runs on every pull request; fails stop the pull request; no live learner data.

## 24. TASK-045 - Child-safety and privacy review before real children
- Needs: none (do near the end so the facts are known).
- Build: checklist doc covering consent, export, delete, logs, prompts, audit lines, access roles; evidence per item; tests proving the checked items; readiness gate GO or NO-GO; open risks for the owner.
- Checks: every item has evidence; roles named by title only; no private files; no real names or child data.

## 25. TASK-043 - Retire the pilot Worker and prototype folders (LAST)
- Needs: TASK-032, TASK-034, TASK-035 (above).
- Build: note the archive tag for the prototype, then remove `cloudflare/`, `src/`, `server/` and their old workflows; fix every import, script, test, doc link and CI step that pointed at them; keep `medhora/` and `api/`.
- Checks: full test suite and CI gate green with the folders gone; no live route points at a removed file.

## Final summary (fill in as tasks finish)

| Task | Commit | Done or blocked | Notes |
|---|---|---|---|
