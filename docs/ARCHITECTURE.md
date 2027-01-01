> Only Gopal may change this document.
# MEDHORA Architecture Design v1.1

**Repository:** `somanig/adaptive-learning-platform`
**Date:** 31 December 2026
**Owner:** Gopal Somani
**Status:** Decisions approved by the owner. v1.1 (31 Dec): the repo stays public, and anyone the owner names may merge. This document replaces the conflicting architecture notes in `README.md`, `docs/AGENT_STATE.md` and the handover docs.

---

## 1. Summary

MEDHORA becomes **one product** with student, parent, reviewer and admin areas. It is built from:

- **MEDHORA's front end**, which has the brand, the student experience and the P1–P6 curriculum
- **The original prototype's adaptive learning engine and tests**, moved into the new backend

Everything runs on **one modular Cloudflare Worker API**, using **Turso** for data and **Firebase Authentication** for sign-in. Today there are three separate codebases. They become one product, one API, one data model and one curriculum.

---

## 2. Decision record

| # | Decision | Choice | Matches recommendation? |
|---|---|---|---|
| 1 | How many apps | One product, MEDHORA, with student, parent, reviewer and admin areas | Yes |
| 2 | Product front end | MEDHORA front end | Yes |
| 3 | Learning scope | Maths P1–P6 now; data model ready for more subjects and levels | Yes |
| 4 | Backend shape | One modular Cloudflare Worker API (auth, content, practice, learning engine, guardian, admin) | Yes |
| 5 | Database | Stay on Turso | Alternative option (Postgres was recommended) |
| 6 | Sign-in | Keep Firebase Authentication | Yes |
| 7 | Environments and plan | Production only, stay on the Free plan | **No.** dev/staging/prod was recommended. See §11 |
| 8 | How students get questions | Generator live for practice; reviewed bank for checks |  |
| 9 | Master curriculum | MEDHORA's 288 objectives; pilot topics map onto them | Yes |
| 10 | Adaptive engine | Port the prototype engine (learner profile, states, diagnostic, misconceptions) | Yes |
| 11 | AI tutor | Provider-agnostic layer, switched on later behind a flag | Yes |
| 12 | Original prototype | Take its engine and tests, then archive | Yes |
| 13 | Pilot screens | Keep as staff console until moved into MEDHORA, then retire | Yes |
| 14 | Privacy | **Revised in v1.1:** the repo stays public; history is not cleaned for now, keep one rule: real names, emails, ages, answers and progress go to Turso only. Never into git, not even in test files or sample data. Sample data stays made up.add a small check on every pull request that blocks email addresses and student data files. keep database exports and backups on your machine or in database, never in the repo. | **No.** See §10 and §15 |
| 15 | AI agent workflow | Keep it, driven by one architecture document and one task list. **Revised in v1.1:** Freebuff merges by default; anyone the owner names may merge | Partly. See §14 |

---

## 3. Current state: what works and what doesn't

### 3.1 Original prototype (`src/` + `server/`): not live
- **Works:** the richest learning logic, including learner profile, learning states, diagnostic flow, misconception detection and tutor guardrails, with unit tests. It also has parent, reviewer and admin screens.
- **Doesn't work:** it runs on Express, Firestore and Gemini, an infrastructure that has been abandoned and isn't deployed.
- **Verdict:** move the engine and tests into the new backend, then archive the rest.

### 3.2 P6 Pilot (`cloudflare/`): live
- **Works:** reviewed question bank with release and sign-off, guardian consent, data export and deletion, rate limits, monitoring, backups and guarded deploys.
- **Doesn't work:** it only covers P6 and 23 topics, and no topics are released, so students see no content. Its adaptivity only steps difficulty up and down, and its UI is basic.
- **Verdict:** keep its safeguards and backend patterns. Keep its screens as a temporary staff console.

### 3.3 MEDHORA (`medhora/`): live
- **Works:** the brand and student UX, Google sign-in, onboarding, 288 P1–P6 objectives, practice filtered by level and topic, student stats and an admin summary.
- **Doesn't work:** generated questions skip review, and there is no guardian consent. Rate limits and monitoring are weaker than the pilot's. Deploys run migrations and curriculum imports on the shared live database without a restore point. Its roles (`parent`) and attempt table (`practice_attempts`) differ from the pilot's.
- **Verdict:** keep the front end and curriculum. Replace the content and deploy flows.

### 3.4 Shared foundations
- **Turso** (Singapore) works, but the two apps' schemas overlap without being unified.
- **Firebase Auth** works and is shared by both apps.
- **Cloudflare** works, but there is no non-production environment.
- **The public repo** exposes answer content and specification PDFs, which blocks any use with real children.
- **The docs conflict**: some say the data is in D1, others say Turso.

---

## 4. Target architecture

```
                         ┌──────────────────────────────────────────┐
                         │      MEDHORA web app (one front end)     │
                         │  Student │ Parent │ Reviewer │ Admin      │
                         │  (role-based areas, one design system)   │
                         └───────────────────┬──────────────────────┘
                                             │ HTTPS + Firebase ID token
                         ┌───────────────────▼──────────────────────┐
                         │   MEDHORA API — one Cloudflare Worker    │
                         │                                          │
                         │  auth        → token verify, roles       │
                         │  content     → curriculum, bank, review  │
                         │  practice    → sessions, attempts        │
                         │  learning    → engine (ported)           │
                         │  guardian    → consent, export, delete   │
                         │  admin       → release, users, reports   │
                         │  tutor       → AI layer (flag OFF)       │
                         │                                          │
                         │  shared: rate limit, audit log, flags,   │
                         │          error monitoring, validation    │
                         └───────┬───────────────────────┬──────────┘
                                 │                       │
                  ┌──────────────▼─────────┐   ┌─────────▼────────────┐
                  │ Turso (Singapore)      │   │ Private content store│
                  │ one unified schema     │   │ answers, worked      │
                  │ + restore point before │   │ solutions, item keys │
                  │   every migration      │   │ (not in Git)         │
                  └────────────────────────┘   └──────────────────────┘
                                 ▲
                         Firebase Authentication (Google sign-in)
```

### 4.1 Module responsibilities

| Module | Owns | Taken from |
|---|---|---|
| `auth` | Verifies Firebase tokens, resolves the user, enforces roles (`student`, `guardian`, `teacher`, `reviewer`, `admin`) | Both live apps |
| `content` | Curriculum (subjects → levels → strands → objectives), question bank, generator, review queue, release state | MEDHORA curriculum + pilot review/release |
| `practice` | Practice sessions, check sessions, attempts, scoring | MEDHORA practice flow |
| `learning` | Learner profile, mastery states, diagnostic, misconceptions, next-item selection, spaced revisit | Ported from the prototype |
| `guardian` | Parent–child links, consent records, data export, data deletion | Pilot |
| `admin` | Releases, user management, dashboards, audit views | MEDHORA admin + pilot console |
| `tutor` | Provider-agnostic AI interface, guardrails, logging; **off by default** | Prototype guardrails, rewritten |
| shared | Rate limiting, audit log, feature flags, structured errors, monitoring | Pilot |

Rule: each module exposes its own routes and data access. Modules call each other through internal functions, never by reading another module's tables directly.

---

## 5. Unified data model (Turso)

Built for more subjects and levels from day one: no table assumes "maths" or "P1–P6".

### 5.1 Curriculum
- `subjects` (id, code, name). Starts with `maths` only.
- `levels` (id, subject_id, code e.g. `P1`…`P6`, order)
- `strands` (id, subject_id, name)
- `objectives` (id, level_id, strand_id, code, title, syllabus_ref). **288 rows from MEDHORA. This is the master list.**
- `legacy_topic_map` (pilot_topic_id, objective_id). Maps the pilot's 23 P6 topics onto objectives.

### 5.2 Content
- `items` (id, objective_id, source `bank|generated`, difficulty, stem, format, status `draft|in_review|approved|released|retired`, version)
- `item_keys`: answers and worked solutions. **Held in the private store, referenced by item id. Never in the repo.**
- `item_reviews` (item_id, reviewer_id, decision, notes, at)
- `releases` (objective_id or item set, released_by, at)
- `generated_items` (id, objective_id, generator_version, seed/params, flagged, served_count). Logs every generated question so it can be audited and promoted to review.

### 5.3 People and consent
- `users` (id, firebase_uid, role, display_name, created_at). One table, one set of role names. **`parent` becomes `guardian`.**
- `learners` (id, user_id, level_id, onboarding fields)
- `guardian_links` (guardian_user_id, learner_id, status)
- `consents` (learner_id, guardian_user_id, scope, version, granted_at, withdrawn_at)
- `data_requests` (type `export|delete`, requested_by, status, completed_at)

### 5.4 Learning activity
- `sessions` (id, learner_id, kind `practice|check|diagnostic`, objective_id, started_at, ended_at)
- `attempts` (id, session_id, learner_id, item_id or generated_item_id, response, correct, time_ms, hints_used, misconception_code, at). **Replaces both `attempts` and `practice_attempts`.**
- `mastery` (learner_id, objective_id, state, evidence_count, last_seen, next_review_at). Written only by the learning engine.
- `misconception_events` (learner_id, objective_id, code, attempt_id)

### 5.5 Platform
- `audit_log` (actor, action, target, at)
- `feature_flags` (key, enabled, scope)
- `schema_migrations` (version, applied_at, restore_point_ref)

---

## 6. Learning engine (port from prototype)

1. Copy the engine modules and their tests out of `src/`/`server/` into `api/learning/`.
2. Remove the Firestore and Gemini dependencies and replace them with module interfaces (`AttemptsReader`, `MasteryStore`).
3. Get the prototype's existing tests passing **before** changing any behaviour.
4. Connect the engine to `practice`: each attempt goes to the engine, which updates `mastery` and returns the next item or action.
5. Mastery rules:
   - Generated practice can move a learner **towards** mastery, but cannot mark mastery as confirmed.
   - Only **reviewed-bank check sessions** can confirm mastery (see §7).
6. Spaced revisit: `next_review_at` drives "come back to this" prompts. No streak penalties, rankings or ability labels, as the Master Specification requires.

---

## 7. Content: generator for practice, reviewed bank for checks

This is what you chose. It is faster than reviewed-only, but it exposes children to questions nobody has checked. These controls are therefore **required, not optional**:

| Control | What it means |
|---|---|
| Generator templates are reviewed | A reviewer approves each generator template per objective before it can go live. Questions are generated from approved templates, not open-ended prompts. |
| Answers are computed, not guessed | Each template computes its own answer. No question goes out without a verified answer. |
| Automated checks on every question | Range and sanity checks, reading-level and banned-word filters, and a duplicate check, run before a question is served. |
| Every served question is logged | Stored in `generated_items` with its parameters, so any reported question can be traced and its template switched off. |
| "Report this question" button | In the student UI. Reports go to the reviewer queue. |
| Kill switch | A feature flag per objective and a global one to turn generation off instantly. |
| Mastery confirmed by the bank only | Checks use only `released` bank items, so generated questions never decide what a child is shown to have mastered. |
| Sampling review | Reviewers regularly sample served generated questions per objective. Templates with errors are retired. |

**The pilot's 8,800 questions:** map them to objectives through `legacy_topic_map`, run them through the review queue, and release them as the check bank for P6 first.

---

## 8. Sign-in and roles

- Keep Firebase Authentication with Google sign-in. The API checks the Firebase ID token on every request.
- One role set: `student`, `guardian`, `teacher`, `reviewer`, `admin`. `student`, `guardian`, `reviewer` and `admin` are stored in `users.role`. The teacher role is an add-only grant in `teacher_accounts`, because the canonical `users.role` check predates it; the effective role is `teacher` unless the account is an admin. Admin and teacher roles are granted only by an existing admin and recorded in `audit_log`.
- A child account becomes active only after a guardian links to it and gives consent. This is the pilot's flow, applied across MEDHORA.

---

## 9. AI tutor (later, behind a flag)

- `tutor` module with one interface: `ask(context) → response`, and a separate adapter for each provider.
- Guardrails come from the prototype: hints before answers, no personal data in prompts, output filtering, and logging of every exchange.
- The flag `tutor.enabled` stays **off** until guardian consent covers it and the guardrails have been tested.

---

## 10. Privacy and the repository (revised in v1.1: the repo stays public)

The owner has decided to keep the repo public. So:

1. **Everything already in the Git history stays public**, including answer content and the specification PDFs. Treat it as permanently exposed: anyone may have copied it already.
2. **Answers stay public (owner decision, 31 Dec 2026).** Questions and answers may be downloaded. Real learner data stays in Turso only.
3. **The `public/assets/aistudio/` PDFs** are removed from the current tree, so they are no longer served by the app or shown on GitHub's main page. The history copies remain.
4. **Repo settings stay as they are (owner decision, 31 Dec 2026).** Allow auto-merge stays on. Secret scanning and push protection stay off. No key or token was ever committed, so no key is changed. The CI check in item 5 guards the repo.
5. A CI check fails the build if answer-like files, PDFs or secrets are added.
6. **Real children stay blocked.** `docs/HANDOVER.md` §12 makes the public answer history a blocker for real learner data. Before any real child joins, the owner must decide again: either make the repo private and clean the history, or record a written decision that the exposed answers are acceptable and that the live check bank uses only new, private items.

## 11. Environments: production only, Free plan

This is what you chose. It costs nothing, but there is nowhere to test except the live system. Note that the goal of "large scale, not a pilot" and the Free plan don't fit together for long: Cloudflare Workers Free is capped at about 100,000 requests a day with tight per-request CPU limits, and Turso's free tier has its own limits (check current numbers).

Required safeguards while there is only production:

- **Restore point before every migration.** The deploy script takes a Turso backup and records it in `schema_migrations`. If there's no backup, the deploy stops. (MEDHORA's deploy doesn't do this today.)
- **Migrations only add, never remove.** New columns and tables first; old ones are dropped only in a later, separate release.
- **Feature flags** for every new module, switched on for admin accounts first.
- **Test data stays separate:** mark test learners with `is_test`, and leave them out of reports.
- **Upgrade triggers.** Move to paid plans and add a staging environment when **any** of these happens: real children are invited, daily requests pass 50% of the free cap, or a second paying school or cohort joins.

---

## 12. Keep / discard

| Area | Keep | Discard / retire |
|---|---|---|
| MEDHORA (`medhora/`) | Front end, brand, onboarding, 288 objectives, practice UX, admin summary | Its own separate Worker and tables (folded into the unified API), and deploys that run migrations without a backup |
| P6 Pilot (`cloudflare/`) | Review/release, consent, export/deletion, rate limits, monitoring, backups, guarded deploy scripts, the 8,800 questions | Its separate Worker once modules move. Its screens are retired after the staff console moves into MEDHORA |
| Prototype (`src/`, `server/`) | Learning engine, misconception logic, tutor guardrails, their tests | Express server, Firestore, Gemini client and screens (archived on a tag, then deleted from `main`) |
| Data | Turso, `users` (unified) | `practice_attempts` (merged into `attempts`) and the `parent` role name |
| Docs | Master Specification (vision) and this document (architecture) | Conflicting D1/Turso notes; `PRODUCT_IMPROVEMENT_ROADMAP.md` (superseded) |
| Branches | Active work listed in the branch review | 44 branches with PRs closed unmerged, plus 6 scratch branches (delete after review) |

---

## 13. Migration plan

Each phase has a "done when" check. Do them in order; the owner approves each merge.

**Phase 0: Lock down (week 1)**
- The repo stays public (v1.1). Move the PDFs out of the current tree and add the CI check (§10). Questions, answers and the repo settings stay as they are.
- Add this document as `docs/ARCHITECTURE.md`, and one task list as `docs/TASKS.md`.
- Close or merge the open PRs #146, #159, #195 and the two branches without PRs. Delete stale branches.
- *Done when:* the current tree has no PDFs, and only one architecture doc and one task list exist.

**Phase 1: Safe deploys (week 1–2)**
- Every deploy runs one script that takes a Turso backup first and records it.
- Add feature flags and an audit log table.
- *Done when:* a deploy without a backup is refused, and a test restore has worked once.

**Phase 2: Unified API skeleton (week 2–3)**
- Create `api/` as one Worker with the module folders from §4.1. Move the pilot's rate limiting, monitoring and auth checks into shared code.
- Route MEDHORA's existing endpoints through the new Worker without changing behaviour.
- *Done when:* MEDHORA works unchanged on the new Worker, and the old MEDHORA Worker is switched off.

**Phase 3: Unified data (week 3–5)**
- Add the curriculum tables (§5.1) and load the 288 objectives. Map the 23 pilot topics.
- Merge `practice_attempts` into `attempts`, and `parent` into `guardian`, using add-only migrations.
- *Done when:* both old flows write to the single `attempts` table, and every pilot question has an `objective_id`.

**Phase 4: Content pipeline (week 4–7)**
- Review queue and release flow in the `content` module.
- Turn the generator into approved templates with computed answers, checks, logging, the report button and kill switches (§7).
- Run the pilot's P6 questions through review and release.
- *Done when:* no question is served without a template approval or release record, and at least one P6 objective has a released check bank.

**Phase 5: Guardian and consent across MEDHORA (week 6–8)**
- Guardian linking, consent, export and deletion in the MEDHORA UI.
- Child accounts are blocked until consent is given.
- *Done when:* a full test-family journey (sign up → link → consent → practice → export → delete) passes end to end.

**Phase 6: Learning engine (week 7–10)**
- Port the engine and its tests (§6), and connect it to practice and check sessions.
- *Done when:* the prototype's tests pass in `api/learning`, and mastery updates come only from the engine.

**Phase 7: Staff console into MEDHORA (week 9–12)**
- Rebuild the reviewer and admin screens in the MEDHORA front end, then retire the pilot screens and the pilot Worker.
- Archive the prototype on a tag and remove it from `main`.
- *Done when:* there is one front end and one Worker, and `cloudflare/`, `src/` and `server/` are gone from `main`.

**Phase 8: Ready for real children (after phase 7)**
- Accessibility pass, end-to-end tests in CI, monitoring alerts, and a privacy and child-safety review.
- Decide whether to upgrade plans (§11 triggers).
- *Done when:* the production-readiness gate changes from NO-GO to GO.

**Later:** AI tutor behind a flag (§9). More subjects and levels, added as data only.

---

## 14. How AI agents build

- **Source of truth:** `docs/ARCHITECTURE.md` (this document) and `docs/TASKS.md` (one task list, numbered, each task with a "done when" check).
- One task per branch and one PR per task. The PR names its task number and the section of this document it implements.
- Agents can't change `ARCHITECTURE.md` without the owner's approval.
- CI must pass. **Freebuff merges by default. Anyone the owner names (an agent or a person) may merge, when the owner says so.** Whoever merges notes in the PR whose instruction they acted on.
- Agents never run migrations on production by hand. Only the deploy script does, with a backup taken first.

---

## 15. Risks from the chosen options

| Risk | Comes from | What reduces it |
|---|---|---|
| A child sees a wrong or unsuitable question | Decision 8 (live generator) | Approved templates, computed answers, automated checks, report button, kill switch, mastery confirmed only by checks |
| A bad change breaks the live app with nowhere to test first | Decision 7 (production only) | Backup before migrations, add-only migrations, feature flags, admin-first rollout |
| Free-plan limits reached as use grows | Decision 7 | Watch usage, upgrade at the §11 triggers |
| Turso's limits as the data model grows | Decision 5 | Keep data access behind module interfaces so the database can be replaced later |
| Answer content and specs stay public in the history | Decision 14 (v1.1) | No real children until the owner decides again (§10.6). The check bank uses new, private items |
| A merge by someone other than Freebuff skips the review | Decision 15 (v1.1) | CI gate still required. The merger names the owner instruction in the PR. Freebuff reviews after the merge |

---

## 16. Open questions for the owner

1. Private store for new answers: private Turso tables (assumed in v1.1). Confirm.
2. Who are the reviewers for generator templates and the question bank, and how much reviewing time is available each week?
3. When are real children expected? That date sets when the §11 upgrade happens.
