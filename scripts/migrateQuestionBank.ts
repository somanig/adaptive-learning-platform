import 'dotenv/config';
import { loadServerEnv } from '../server/lib/env';
import { getFirebaseAdminStatus } from '../server/lib/firebaseAdmin';
import { runQuestionBankMigration } from '../server/lib/questionBankMigration';

async function main(): Promise<void> {
  const args = new Set(process.argv.slice(2));
  const execute = args.has('--execute');
  const dryRun = !execute;

  const env = loadServerEnv();
  const adminStatus = getFirebaseAdminStatus(env);

  if (execute && !adminStatus.configured) {
    console.error(
      JSON.stringify(
        {
          ok: false,
          errorCode: 'FIREBASE_ADMIN_NOT_CONFIGURED',
          message: adminStatus.message,
          targetFirebaseProjectId: env.firebaseProjectId,
          targetFirestoreDatabaseId: env.firebaseDatabaseId,
        },
        null,
        2,
      ),
    );
    process.exit(1);
  }

  const { report } = await runQuestionBankMigration({
    dryRun,
    env,
  });

  console.log(JSON.stringify(report, null, 2));

  if (
    !report.reconciliation.sourceCountMatchesMigratedCount ||
    !report.reconciliation.allSourceObjectivesAccountedFor ||
    !report.reconciliation.allContentHashesVerified ||
    report.counts.invalidQuestionsCount > 0
  ) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Question Bank migration failed:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
