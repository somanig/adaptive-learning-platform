# TASK-027 implementation report

**Branch:** `agent/gpt1/task-027-content-pipeline`  
**Base:** `main` at `cfe4f99ae0719d1651505f8c5f722abd52eb926a`  
**Scope:** `api/content/` only. No merge, deployment or migration execution.

## Source files read

- `docs/ARCHITECTURE.md`: Phase 4 and §7 content pipeline requirements.
- `docs/CODING_RULES.md`: module ownership, strict typing, fail-closed policy, privacy, tests and add-only migration rules.
- `server/lib/questionBankRepository.ts`: existing repository behaviour and delivery policy.
- `api/content/ports.ts`, `memory.ts`, `questionBankRepository.ts`, `README.md`, `REPORT.md`, `migrations/0001_content.sql`, and `tests/questionBankRepository.test.ts`.
- Prototype review/release implementation and tests: `cloudflare/reviewRelease.ts`, `tests/reviewRelease.test.ts`, `tests/reviewReleaseHelpers.ts`, `cloudflare/migrations/0003_independent_reviewers.sql`, and `cloudflare/migrations/0011_release_audit.sql`.

## Work completed

- Added a reviewer-only submission operation that transitions draft bank items to in-review.
- Added an immutable one-decision-per-item sign-off, recording reviewer ID, decision, notes and timestamp. Duplicate sign-offs are refused.
- Added an objective release gate. Every non-retired bank item must have exactly one approval. Generated items do not enter the check bank.
- Added release records with objective, item IDs, actor and timestamp; approved items transition to released.
- Added a fail-closed check-session item lookup. Draft, in-review, approved-but-unreleased, retired and generated items are refused; a released bank item must also appear in an objective release record.
- Extended `ContentStore` and `MemoryContentStore` with an atomic in-memory `putReviewIfAbsent` operation.
- Added an add-only unique index migration. It was not run.
- Added isolated synthetic tests for the full lifecycle, role refusal, duplicate sign-off, incomplete release refusal, release actor/time and check-session delivery.
- No dependency or root package script change.

## File inventory

| File | Lines | Purpose / coverage |
|---|---:|---|
| `api/content/ports.ts` | 142 | Store contract; unique review write capability |
| `api/content/memory.ts` | 82 | In-memory store implementation; duplicate review guard |
| `api/content/reviewRelease.ts` | 200 | Review queue, reviewer decisions, objective release and check delivery |
| `api/content/tests/reviewRelease.test.ts` | 145 | Full flow, role, duplicate, release gate, actor/time and delivery tests |
| `api/content/migrations/0002_content_review_release.sql` | 3 | Add-only unique index |
| `api/content/README.md` | 28 | Module and policy documentation |
| `api/content/REPORT.md` | 52 | This implementation report |
| **Total** | **652** | |

## Checks

| Check | Result |
|---|---|
| `npm install` / `npm install --legacy-peer-deps` | Not run in this remote GitHub-only editing environment |
| `npx tsc --noEmit` | Not run locally; CI required |
| `npm run test:content` | Added tests; not run locally |
| `npm run test:unit` | Existing script already includes test:content; not run locally |
| Migration execution | Not run, as required |
| Scope review | Changes authored under `api/content/` only |

## Open items

- The unique index migration must be applied only through the controlled migration path after a restore point.
- CI must run typecheck, content tests and unit tests on the pull request. Any failure must be fixed before the PR is considered ready.
- The current `ContentStore` contract is persistence-agnostic; a production adapter must implement `putReviewIfAbsent` transactionally to preserve the invariant under concurrent requests.
