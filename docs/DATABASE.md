# One database

The platform uses ONE Turso database: `adaptive-p6-pilot` in Singapore. It holds the P6 pilot tables and the Medhora tables together. There is no second database.

## Medhora tables in the shared database

- `users` (shared with the pilot): `uid`, `role`, `enabled`. Stored roles: student, parent, guardian, reviewer, admin. Teacher access is an active grant in `teacher_accounts`, resolved as the effective teacher role.
- `account_profiles` (shared with the pilot): display name per `uid`.
- `student_profiles`: `uid`, `primary_level` (1 to 6), `maths_pathway` (standard or foundation for P5 and P6).
- `subjects`: mathematics (available), science and english (later).
- `curriculum`: one row per learning objective (288 rows imported).
- `practice_attempts`: one row per answered question.
- `teacher_accounts`: `uid`, `approved_by`, `approved_at`, `revoked_at`. An active row is an administrator-approved teacher grant.
- `donation_causes`: the funding purposes a grown-up can support. Add-only, seeded with three honest purposes.
- `donations`: one row per voluntary support record, with donor uid, cause, amount in cents, SGD, status, reference and idempotency key. No card or bank credential is ever stored.
- `donation_events`: who changed a donation, from which status to which, and when. Written in the same batch as the change.

New Medhora tables on `main` (migrations `0012`, `0013`, `0014`, `0018`, `0020`, `0021`, `0023` and `0024`; add-only, not yet applied on Turso):

- `worked_examples` (0012): one worked example per topic; `level`, `pathway`, `subject`, `topic`, `problem`, `steps_json`, `final_answer`.
- `practice_picks` (0013): each adaptive pick with its reason; `uid`, `curriculum_id`, `subject`, `topic`, `objective_code`, `rule_id`, `reason`, `parent_reason`.
- `starting_levels` (0014): one row per objective from the new-student starting check; `uid`, `curriculum_id`, `difficulty_band`, `practice_method`, `correct`.
- `points_wallet` (0018): one row per learner; `uid`, `balance`, `lifetime_earned`, `lifetime_spent`.
- `points_ledger` (0018): append-only awards and deductions; unique `(uid, source, source_ref)`.
- `chill_sessions`, `chill_completions` (0018): Chill corner sessions and daily completions.
- `story_progress` (0018): story unlock, reading position and completion per chapter.
- `pet_ownership`, `pet_inventory`, `pet_care_log` (0018): owned pets, item inventory and care log.
- `study_circles`, `study_circle_members`, `study_sessions`, `study_circle_cheers` (0018): Study circle groups, members, focus blocks and preset cheers.
- `classes`, `class_members` (0019): teacher-owned classes with a unique join code, and the learner-to-class mapping. The teacher roster reads a display name and primary level only; answers, scores and progress are never joined into the roster.
- `practice_answer_tries`, `tutor_hint_calls` (0020): per-try answers on one practice question, and a hashed caller-key counter for tutor hints.
- `student_doubts` (0021): a student's doubt about one practice question, with the safe hint shown, for reviewer follow-up. Pseudonymous child reference only.
- `study_plans` (0023): a student-chosen study plan stored as shown.
- `leaderboard_nicknames`, `leaderboard_opt_ins` (0024): opt-in nickname and guardian opt-in for the streak leaderboard.
- `usage_limits` (0022) is in open PR #399 and is not on `main` yet.

`api/tutor/` adds `tutor_exchanges` (0001_tutor.sql, unrun) for the tutor exchange log with no child data.

Medhora runs its own numbered migrations in `medhora/migrations/` and tracks them in its own `_migrations` table. They must never drop or rename pilot tables. The old draft of `0003_curriculum.sql` had `DROP TABLE IF EXISTS topics` and other drops; that was removed because the shared database has a live pilot `topics` table.

Medhora code reads and writes only the tables above. It must not touch pilot tables such as `questions`, `reviews`, `topics`, `question_signoffs`, `release_audit`, `progress` or `attempts`.

Parent and guardian links will reuse the pilot's `child_profiles` and `guardian_children` tables when that screen is built.
