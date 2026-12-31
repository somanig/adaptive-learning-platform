# api/adapters/turso

Real Turso adapters for the module store ports. Every adapter uses the shared `SqlClient` from `api/adapters/sqlClient.ts` and bound parameters only. No adapter connects to live Turso, runs migrations or imports Firestore or Gemini.

## Adapters

| Adapter | Port | Tables | Migration |
|---|---|---|---|
| `TursoContentStore` (`content.ts`, extends `contentQuestionBank.ts`) | `ContentStore` | `items`, `content_review_signoffs`, `content_review_events`, `releases`, `content_release_snapshots`, `content_release_audit`, `generated_items`, `question_bank_public`, `question_bank_confidential`, `question_bank_versions`, `question_bank_validation`, `question_bank_worked_examples`, `question_bank_migrations` | `api/content/migrations/0001`, `0003` |
| `TursoGuardianStore` and `TursoAuditSink` (`guardian.ts`) | `GuardianStore`, `AuditSink` | `guardian_links`, `consents`, `data_requests`; learner boundary reads `medhora_profiles`, `practice_attempts`, `users`; `audit_log` | `api/guardian/migrations/0001`, `medhora/migrations/0005` and `0004` |
| `TursoAdminStore` (`admin.ts`) | `AdminStore` | `users`, `account_profiles`, `topics`, `questions`, `reviews`, `release_audit`, `audit_log` | no admin migration; pilot and shared tables |
| `TursoAttemptsReader` and `TursoMasteryStore` (`learning.ts`) | `AttemptsReader`, `MasteryStore` | `attempts`, `sessions`, `items` (read only); `mastery`, `mastery_applied_attempts` | `api/practice/migrations/0001`, `api/learning/migrations/0001` |

TASK-021 adapters live in the same folder: `shared.ts`, `identity.ts`, `practice.ts`.

## Rules

- Every value is a bound parameter. No value goes into SQL text.
- Question bank records are stored as JSON payloads. Filters and pagination run in TypeScript over the ordered rows so results match `MemoryContentStore`.
- Consent reads only count consents that join an active guardian link.
- Delete keeps one audit line with no child data; the audit sink writes only `id`, `actor`, `action`, `target` and `at`.
- Admin audit views and writes keep only the five safe audit columns.
- `mastery` is read and written only by the learning engine through `MasteryStore`. `AttemptsReader` is read only and fails closed on the released flag.
- One `guardian_links` table is chosen: the `api/guardian` table (`guardian_links` with `status` and `link_code`). See `REPORT.md`.

## Tests

Each adapter has its own test file under `tests/`, all using `tests/fakeSqlClient.ts`.

```
npm run test:adapters
```

The root `test:unit` command chains this suite.
