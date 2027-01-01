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

Medhora runs its own numbered migrations in `medhora/migrations/` and tracks them in its own `_migrations` table. They must never drop or rename pilot tables. The old draft of `0003_curriculum.sql` had `DROP TABLE IF EXISTS topics` and other drops; that was removed because the shared database has a live pilot `topics` table.

Medhora code reads and writes only the tables above. It must not touch pilot tables such as `questions`, `reviews`, `topics`, `question_signoffs`, `release_audit`, `progress` or `attempts`.

Parent and guardian links will reuse the pilot's `child_profiles` and `guardian_children` tables when that screen is built.
