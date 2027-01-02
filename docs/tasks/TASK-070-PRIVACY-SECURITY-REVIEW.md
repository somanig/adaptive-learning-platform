# TASK-070 - Independent privacy, security and child-safety review

Status: review complete on branch `agent/openhands/task-070-privacy-safety-review`, pull request
open, not merged, not deployed. **The readiness gate stays NO-GO.** This is a review, not a release,
and only the owner's written GO changes the gate. Four defects the review found are fixed in the
same pull request; the rest are listed as open actions with the role that must decide. No migration.

Last updated: 2 January 2027. Reviewed `main` at `2bc044d` (TASK-072 merged). All data in tests is
synthetic. Roles are named by title only.

## What the task asked for

- An independent review of the service for privacy, security and child safety, with written findings.
- Readiness stays NO-GO until the owner gives a written GO.
- Prerequisites TASK-064, TASK-065, TASK-069 and TASK-072 are merged.

## What was reviewed, and how

The review looked at **the code that runs in production**, not at the module layer:

| Area | Files |
| --- | --- |
| Request handling, auth, routing | `medhora/worker/index.ts` |
| Guardian access, consent, export, delete | `medhora/worker/guardian.ts`, `medhora/worker/access.ts`, `medhora/worker/audit.ts` |
| Learner data stores | `medhora/migrations/0001` to `0020` |
| Child and parent screens | `medhora/src/components/GuardianDashboard.tsx`, `medhora/src/pages/PracticePage.tsx`, `medhora/src/lib/*` |
| Written promises | `docs/PRIVACY_NOTICE.md`, `docs/RETENTION_POLICY.md`, `docs/GUARDIAN_CONSENT_EXPORT_DELETION.md`, `docs/CHILD_SAFETY_READINESS.md`, `docs/TERMS_OF_USE.md`, `docs/INCIDENT_AND_SAFEGUARDING_RUNBOOK.md`, `docs/RATE_LIMITS_PUBLIC_ROUTES.md`, `docs/MONITORING.md` |

Method: read the live path first, then prove each rule with a test. A rule that could not be proven
is written down as an open action, never marked pass.

## Why this review reaches a different result from the December review

`docs/CHILD_SAFETY_READINESS.md` (31 December, `main` at `2ce6bf3`) certified the `api/*` modules and
said plainly that "the MEDHORA Worker runs the older live guardian flow". The live flow is what a
family actually uses. Three rules that pass in the module fail in the live path:

| Rule | Module (`api/guardian`) | Live service before this PR |
| --- | --- | --- |
| Guardian access comes from the stored role only | Pass | **Fail**: a self-set profile persona was enough |
| Delete removes the child's records | Pass (module store) | **Fail**: 12 stores were left untouched |
| Export holds every record kept about the child | Pass | **Fail**: mastery, starting level and points were missing |

The rest of the live path held up better than the module evidence suggests. It is written below.

## Findings

Severity: **High** means a child's data or access could reach the wrong person, or a published
promise is broken. **Medium** means a control is weaker than the documents say. **Low** is hygiene.

| ID | Severity | Finding | Evidence | State |
| --- | --- | --- | --- | --- |
| F1 | High | Guardian routes trusted the profile `persona`, which the signed-in user sets themselves. A child could make themselves a guardian, approve their own consent, and read another linked child's progress. | `medhora/worker/guardian.ts` `isGuardianUser` fell back to `medhora_profiles.persona` | **Fixed** in this PR |
| F2 | High | "Delete my child's data" removed profile, attempts, login history, consents, links and the account, then stopped. Mastery, starting levels, points, practice resume, practice questions, chill, stories, pets, study circle, class membership and enrollment requests survived. The published promise is that a delete removes what the service holds. | `handleDeleteData`; `medhora/migrations/0011`, `0014`, `0015`, `0018`, `0020` | **Fixed** in this PR |
| F3 | High (fixed) | The delete ran statement by statement with no transaction, so a failure half way left a partly deleted child and a `pending` request. | `handleDeleteData` | **Fixed** in this PR |
| F4 | Medium | A parent data export left out mastery, starting level and points, so the copy was not the full record. | `handleExportData` | **Fixed** in this PR |
| F5 | Medium | A child link code never expired and used 6 characters from a 32-symbol alphabet. A code issued in October still worked in January. | `ensurePendingLinkCode`, `generateLinkCode` | **Fixed** in this PR |
| F6 | Medium | No rate limit on the live guardian link route, the practice answer route or the sign-in exchange. Limits exist only for donations, pets and the study circle. | `429` responses exist in `donations.ts`, `pets.ts`, `studyCircle.ts` only | **Open**: needs a migration number (see action 1) |
| F7 | Medium | The practice question sent to the browser contains `answer` and the worked `steps`, in every method including independent practice. A child can read the answer from the page. | `medhora/worker/index.ts` returns the whole `Question` from `medhora/shared/questionGenerator.ts`; `medhora/src/lib/practiceMethods.ts` and `PracticePage.tsx` read `question.answer` and `question.steps` | **Open**: owner decision (action 2) |
| F8 | Medium | `docs/PRIVACY_NOTICE.md` says "we do not ask for a child's ... birthday", but the profile form asks for an exact age and the API requires it (integer 5 to 120) and stores it. | `docs/PRIVACY_NOTICE.md` line 22; `medhora/src/pages/PracticePage.tsx` age field; `medhora/worker/index.ts` profile validation; `medhora_profiles.age` | **Open**: owner decision (action 3) |
| F9 | Low | The public repository holds the answer content and its history, and legacy Firebase files (`firestore.rules`, `security_spec.md`, `firebase-blueprint.json`) still sit next to the Turso code. A reader cannot tell which rules are live. | repository root | **Open**: owner decision (action 4) |
| F10 | Low | `docs/CHILD_SAFETY_READINESS.md` and `docs/MONITORING.md` name a person where the collaboration rules require a role. | both files | **Open**: integrator (action 5) |

## What changed in this pull request

| File | Change |
| --- | --- |
| `medhora/worker/guardian.ts` | `isGuardianUser` reads the enabled `users` row and accepts only `guardian` or `parent`. The persona is no longer consulted. |
| `medhora/worker/guardian.ts` | Link codes are 8 characters, a pending code stops working after 7 days, and a stale code is cleared the next time the child opens the consent screen. |
| `medhora/worker/guardian.ts` | Delete covers every store in one transaction, from child rows to the `users` row, including a study circle the child created, and marks the request `failed` if the transaction does not complete. |
| `medhora/worker/guardian.ts` | Export adds mastery, starting level and the points balance. |
| `medhora/src/components/GuardianDashboard.tsx` | Code entry no longer promises "6-character", and an unapproved account is told to ask for the parent role instead of seeing a bare error. |
| `medhora/src/lib/guardianApi.ts` | The export type matches the wider export. |
| `medhora/tests/guardian-worker.test.ts` | Four new assertions: persona cannot grant guardian access, an old code is refused and cleared, the export holds the wider record, and the delete clears every store. The suite now applies every migration so the test schema matches the live database. |
| `medhora/tests/guardian-picks.test.ts` | The fake database answers the role query, because guardian access now comes from the `users` row. |
| `medhora/tests/guardian-ui.test.tsx` | The link-code placeholder assertion follows the new wording. |

## What was checked and found sound

- **Consent gates practice.** `hasActiveConsent` is required before a practice answer and before a
  practice question, and answers return `403 CONSENT_REQUIRED`. Analytics consent gates the parent
  learning summary separately (`ANALYTICS_CONSENT_REQUIRED`).
- **Consent is one family's business.** Every guardian route resolves the link first and refuses a
  child that is not linked to the caller.
- **Export and delete leave one audit line.** One `data_requests` row is written before the work; the
  delete row keeps `learner_id` NULL and no child data.
- **Consent history is visible to administrators.** The admin audit view reads the `consents` table
  directly, so a grant and a withdrawal both appear with their times.
- **No third-party trackers.** The client loads no analytics, advertising or social script. The only
  outbound links are YouTube topic videos with `rel="noopener noreferrer"` and a new tab.
- **No child data in logs.** The worker writes no `console` output at all, so no token, answer or name
  can reach a log line by accident.
- **No free text between children.** Study circle cheers are preset phrases with no recipient text and
  no chat, and the tutor hint log (`tutor_hint_calls`, migration `0020`) keeps a hashed caller key
  with no learner id, name or answer.
- **Backups, retention and monitoring exist.** TASK-047, TASK-065 and TASK-069 are merged: alert
  rules, retention and the daily health email are in place, and the incident runbook covers a data
  breach, a safeguarding concern and a bad deploy.

## Open actions

1. **Rate limit the live routes (F6).** The limits for donations, pets and the study circle use a
   table per route. The guardian link route needs the same treatment, plus the practice answer route.
   It needs a migration number from the integrator before it can be built.
2. **Decide whether practice may send the answer to the browser (F7).** Guided practice needs
   `steps` before the child answers, and the multiple-choice builder reads `answer`. Hiding both
   means moving that logic to the worker, which changes the practice engine. Owner decides whether
   practice integrity or the current guided behaviour matters more.
3. **Decide how age is collected (F8).** Either the privacy notice lists an age, or the profile stops
   asking for an exact age and keeps only the level. Both are outside a review's scope: one edits a
   shared document, the other changes the profile API.
4. **Decide on the public repository (F9).** Answer content is in git history, and the legacy
   Firebase files still describe rules that no longer run. Removing the legacy files is safe; the
   history decision belongs to the owner.
5. **Replace a person's name with a role (F10)** in `docs/CHILD_SAFETY_READINESS.md` and
   `docs/MONITORING.md`. Both are shared documents, so the integrator owns the edit.

## Deploy notes

- After this change a parent account must hold an approved `guardian` or `parent` role in `users`.
  An account that only chose the parent persona now receives `403 Guardian access required` and the
  dashboard explains how to ask for the role. Check the pilot parent accounts before deploying.
- A parent with an unused link code may need the child to open the consent screen once to receive a
  fresh 8-character code. Codes issued before the deploy still work for 7 days from issue.
- The delete names every learner table up to migration `0020`. If a database is behind on
  migrations the transaction fails and removes nothing, and the request is marked `failed`; it does
  not half-delete a child.
- No migration, no secret change, no deploy setting change, and no change to auto-merge settings.

## How this was checked

Run in the clone on 2 January 2027, from the branch head:

- `npm run lint` - passed. On a clean `main` in a plain npm environment the same command fails in
  `tests/questionBankMigration.test.ts` because `eslint` is not in `package-lock.json`; CI runs
  `bun run lint`, which supplies it. With `eslint` present the command passes with this change and
  the failure is unrelated to it.
- `npm run question-bank:validate-drafts` - passed.
- `npm run build` - passed.
- `npm run test` - passed, 64 verification checks.
- `npx tsx --test tests/*.test.ts` - passed, 176 tests.
- `npm --prefix medhora run build` - passed.
- `npx vitest run` in `medhora/` - passed, 73 files and 555 tests, including the four new guardian
  assertions.
- `npm run test:e2e:medhora` - passed, 15 tests, including the parent link and consent journey.
- `node scripts/checkRepoSafety.mjs` - passed before commit; the pull request check scans the final
  diff.

No merge and no deploy.
