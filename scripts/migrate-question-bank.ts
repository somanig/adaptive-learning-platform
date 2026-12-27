import 'dotenv/config';
import { runQuestionBankMigration } from '../server/lib/questionBankMigration';

const execute = process.argv.includes('--execute');
const confirmation = process.env.QUESTION_BANK_MIGRATION_CONFIRM;

if (execute && confirmation !== 'WRITE_TO_FIRESTORE') {
  console.error('Refusing live migration. Set QUESTION_BANK_MIGRATION_CONFIRM=WRITE_TO_FIRESTORE and pass --execute.');
  process.exitCode = 1;
} else {
  try {
    const { report } = await runQuestionBankMigration({ dryRun: !execute });
    console.log(JSON.stringify({
      mode: execute ? 'LIVE_FIRESTORE_WRITE' : 'DRY_RUN',
      targetProject: report.targetFirebaseProjectId,
      targetDatabase: report.targetFirestoreDatabaseId,
      storageTarget: report.storageTarget,
      runId: report.runId,
      counts: report.counts,
      byCohort: report.byCohort,
      byPurpose: report.byPurpose,
      byPublicationStatus: report.byPublicationStatus,
      byQuarantineStatus: report.byQuarantineStatus,
      reconciliation: report.reconciliation,
      flaggedLegacyRecords: report.flaggedLegacyRecords,
    }, null, 2));
  } catch (error) {
    console.error('Question-bank migration failed:', error instanceof Error ? error.message : 'Unknown migration failure');
    process.exitCode = 1;
  }
}
