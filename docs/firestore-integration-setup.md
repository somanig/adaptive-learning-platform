# Firestore Integration and First-Time Setup

Target Firebase project: `magnificent-era-14flp`  
Target Firestore database: `ai-studio-0654762e-f3d3-4ff7-bdda-2bf2d67d0e48`

The application already uses the Admin SDK-backed `FirestoreQuestionBankStore` when server credentials are configured. Without Admin credentials it intentionally fails closed for privileged operations and uses the existing static fallback for eligible student reads. This setup connects the server to the existing named database; it does not create a new Firebase project or database.

## 1. Install / verify Firebase CLI

From PowerShell in the repository:

```powershell
npm install -g firebase-tools
firebase --version
firebase login
```

Select the existing project and confirm the named database exists:

```powershell
firebase projects:list
firebase use magnificent-era-14flp
firebase firestore:databases:list
```

Do not create another database if the named database is already present.

## 2. Configure server credentials locally

Use Application Default Credentials (ADC), not a service-account JSON pasted into chat or committed to Git:

```powershell
gcloud auth application-default login
```

If Google Cloud CLI is not installed, install it from Google's official Cloud SDK instructions first. Sign in using an account authorised for this Firebase project.

Create/update the ignored local `.env` file (never commit it):

```dotenv
FIREBASE_PROJECT_ID=magnificent-era-14flp
FIREBASE_DATABASE_ID=ai-studio-0654762e-f3d3-4ff7-bdda-2bf2d67d0e48
FIREBASE_USE_ADC=true
BOOTSTRAP_ADMIN_EMAIL=your-authorised-admin-email
```

The identity used by ADC needs Firestore access to this project/database. For initial setup, ask the project owner to grant the minimum required Firestore data access role to the runtime identity. Do not grant Owner/Editor merely to make the connection work. For Cloud Run, use its attached runtime service account rather than a downloaded key.

## 3. Deploy Firestore rules and indexes

The repository now has a Firebase CLI configuration targeting the existing named database. From the repository root:

```powershell
firebase deploy --only firestore:rules,firestore:indexes --project magnificent-era-14flp
```

Wait until all indexes show as enabled in Firebase Console before relying on compound queries. The rules retain the default-deny posture; question-bank writes are server-side through Admin SDK, which bypasses client rules but still requires IAM.

## 4. Verify read-only connectivity

```powershell
bun install
bun run firestore:check
```

Expected output has `"ok": true` and `"stage": "firestore_read_probe"`. This performs only two bounded reads and does not modify data.

## 5. Run migration dry-run first

```powershell
bun run question-bank:migrate
```

Review project/database, reconciliation, quarantined records, legacy flags, and publication counts. The dry run writes nothing.

## 6. Execute the migration only after review

Only after confirming the project/database, IAM, rules and indexes, run:

```powershell
$env:QUESTION_BANK_MIGRATION_CONFIRM = "WRITE_TO_FIRESTORE"
bun run question-bank:migrate -- --execute
Remove-Item Env:QUESTION_BANK_MIGRATION_CONFIRM
```

The migration is idempotent and uses bounded Firestore batches. It separates student-safe public records from confidential answer/evaluator records, writes validation/version history and a migration report, and preserves unpublished/quarantined status. It does not publish drafts or generate new AI questions.

## 7. Verify the result

Run `bun run firestore:check` again, then inspect the latest migration report in the `questionBankMigrations` collection and verify counts in Firebase Console. A successful read probe alone is not proof that migration completed.

## 8. Production runtime

For Cloud Run / AI Studio hosting, configure the same project/database IDs as server environment variables and enable ADC for the attached runtime service account. Grant that identity only the required Firestore permissions. Never put Admin credentials in `VITE_*` variables, browser code, GitHub, or client-side Firebase configuration.

## Safety boundaries

- No live migration is run by CI or app startup.
- No automatic publication occurs during migration.
- Students can read only published, active, non-quarantined public records through server APIs.
- Confidential answer keys and evaluator definitions remain server-only.
- The migration command requires both `--execute` and an explicit confirmation environment variable.
