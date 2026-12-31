# Flags and rollout

Every new module and feature stays off until an admin turns it on. Flags default to off. A missing or unreadable flag is treated as off.

## Flag list

| Flag | Controls | Default |
|---|---|---|
| `tutor.enabled` | AI tutor entry point | off |
| `tutor.hints` | Tutor hints | off |
| `tutor.explanations` | Tutor explanations | off |
| `worker.routes` | New Worker routes | off |
| `student.screens` | Student screens on the unified API | off |
| `reviewer.screens` | Reviewer screens | off |
| `admin.screens` | Admin screens | off |
| `generator.enabled` | Generated questions feature flag | off |

Generator kill switches are separate and default to enabled until an admin disables them:

| Switch | Controls | Default |
|---|---|---|
| `generator.enabled` (global) | All generated questions | enabled |
| `generator.objective.<id>` | One objective | enabled |

## Admin-only first

A flag can be turned on for admins only by setting its scope to `admin`. Students and other roles still see it as off. Example: `setFlag(store, 'worker.routes', true, 'admin')`.

## Rollout order

1. Admin accounts.
2. Reviewer accounts.
3. A small student group.
4. All students.

## Reading a flag

Reading a flag writes an audit line with action `flag.read` and the flag name as the target. Unknown flag names are refused on write.

## Emergency off

1. Turn the flag off with `setFlag(store, key, false)`.
2. For generated questions, set the global or objective kill switch to false.
3. Confirm the change by reading the flag again; it must now be off.

No flag is switched on in production by this document.