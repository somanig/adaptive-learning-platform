# Question Bank Database Architecture

Status: implementation specification aligned to the existing Firestore repository and migration code.

## 1. Coverage target

The target is **10–20 reviewed questions for every curriculum topic at each overall difficulty level (1–10)**.

- Minimum baseline: 10 questions × 10 levels = 100 questions per topic.
- Enriched target: 20 questions × 10 levels = 200 questions per topic.
- Questions within each topic/difficulty cell must vary in learning purpose, representation, interaction format, reasoning approach and context.
- Overall difficulty 1–10 is separate from the nine WS02 difficulty attributes, which remain on their existing 1–4 scales.
- Difficulty is calibrated within the same grade, pathway and objective; level 10 remains an age-appropriate extension of that curriculum scope.
- Every item retains its exact objective mapping. Topic-level coverage must not weaken objective alignment.
- Count only published/approved, pending-review and reserved content toward replenishment. Failed, quarantined, retired and superseded items do not count.
- Generate deficits only; do not inflate the bank with near-duplicates.

The current mapped corpus has 92 topic mappings. If those are treated as distinct topic/cohort entries, the initial target is 9,200–18,400 questions. The 100,000 target should be reached through additional verified subject, grade/pathway/topic coverage and useful content diversity—not duplicated variants.

## 2. System of record

**Cloud Firestore is the authoritative operational question bank.** TypeScript curriculum files remain the source registry and migration fixtures, not the long-term store for generated content. Student clients retrieve bounded pages through server APIs and never download the full bank.

The repository already includes a Firestore-backed repository, canonical migration builder, idempotent migration writer, pagination, student-safe DTO conversion and composite indexes.

| Collection | Document key | Purpose |
|---|---|---|
| `questionBankPublic` | `questionId` | Student-safe prompt, options, safe hints, curriculum tags, difficulty and publication state |
| `questionBankConfidential` | `questionId` | Canonical answer, evaluator, full hint ladder, worked solution and reviewer-only metadata |
| `questionBankVersions` | `versionDocId` | Immutable public + confidential snapshot per content version |
| `questionBankValidation` | `questionId` | Latest deterministic validation result and warnings |
| `questionBankWorkedExamples` | `workedExampleId` | Separate worked-example catalogue; excluded from question counts |
| `questionBankDrafts` | `draftId` | AI/reviewer draft lifecycle; review events are a subcollection |
| `questionGenerationJobs` | `jobId` | Bounded tasks, leases, progress and compact coverage summary |
| `questionGenerationUsage` | UTC date | Transactional daily provider-request budget |
| `questionBankMigrations` | `runId` | Migration audit reports and reconciliation |
| `questionBankEmbeddings` | deterministic content key | Optional future semantic-search metadata |

## 3. Canonical question record

Each question has a stable ID and carries:
- Curriculum identity: subject, grade, pathway/cohort, official topic ID, objective ID/code/title, strand and subtopic.
- Learning design: purpose, interaction format, overall difficulty 1–10, nine-axis difficulty vector, SLP dimensions and misconception tags.
- Content: prompt, public options, safe L0–L3 hints, context and variant-family identity.
- Governance: provenance, author/generator, schema version, content version, approval/publication/quarantine states and timestamps.
- Confidential companion: canonical answer, accepted equivalents, deterministic evaluator, correct option IDs, complete hint ladder, worked solution, validation, duplicate fingerprints and reviewer notes.

Public and confidential data are stored separately. The public API must use an explicit allow-list DTO. UI hiding is not a security boundary.

## 4. Scaling to 100,000 questions

100,000 question documents is a reasonable Firestore workload with query-driven access.

- Use stable document IDs and indexed filters.
- Student queries are bounded (default 20, hard maximum 50) and cursor-paginated.
- Filter by publication state, then the most selective curriculum key (topic, objective or cohort).
- Exempt large text/array/map fields from indexes unless a real query requires them.
- Store illustrations/audio/video in Cloud Storage; keep object paths and metadata in Firestore.
- Never put all question IDs in one document or array.
- Coverage reporting belongs in scheduled/admin aggregation jobs, not a full bank scan on every student request. Use maintained topic/difficulty counters for production replenishment.
- Production generation should use resumable Cloud Tasks/Cloud Run workers with idempotent task IDs, leases, retries, dead-letter handling and cost telemetry.
- Semantic retrieval may be added later; Firestore remains the source of truth.

## 5. Security and lifecycle

- Students: published, active, non-quarantined public records only.
- Reviewers: drafts, confidential detail, validation reports and version history after verified authentication and role checks.
- Admins: migration execution and publication controls.
- Canonical writes are server-authoritative; Firestore client rules deny direct create/update/delete.
- Approval and publication are separate. Generation workers never publish automatically.
- Retain immutable versions and audit events.

## 6. Migration rollout

The migration builder reconciles the curriculum registry into canonical bundles, separates worked examples, detects source-ID collisions and content duplicates, and reports legacy/unmapped items. Writes are idempotent and use bounded Firestore batches.

Dry-run first:

```powershell
bun run question-bank:migrate
```

Only after reviewing the report, configuring Firebase Admin ADC/IAM, deploying Firestore rules/indexes, and confirming the target project/database should an authorised operator execute:

```powershell
$env:QUESTION_BANK_MIGRATION_CONFIRM = "WRITE_TO_FIRESTORE"
bun run question-bank:migrate -- --execute
```

The live command requires both an explicit flag and confirmation variable. It writes to the configured Firebase project/database; it does not create credentials, grant IAM, deploy rules/indexes or change Firebase Console settings.

Migration tests use an in-memory store. Passing them proves transformation and idempotency logic, not live Firebase population. A successful live migration report is required before claiming the database has been populated.
