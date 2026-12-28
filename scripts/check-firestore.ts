import 'dotenv/config';
import { getAdminFirestore, getFirebaseAdminStatus, FirebaseAdminNotConfiguredError } from '../server/lib/firebaseAdmin';
import { loadServerEnv } from '../server/lib/env';

const env = loadServerEnv();
const status = getFirebaseAdminStatus(env);

if (!status.configured) {
  console.error(JSON.stringify({
    ok: false,
    stage: 'firebase_admin_initialization',
    projectId: status.projectId,
    databaseId: status.databaseId,
    mode: status.mode,
    errorCode: status.errorCode ?? 'NOT_CONFIGURED',
    message: status.message,
  }, null, 2));
  process.exitCode = 1;
} else {
  try {
    const db = getAdminFirestore(env);
    if (!db) throw new FirebaseAdminNotConfiguredError('Firestore Admin client is unavailable.');
    const [publicProbe, migrationProbe] = await Promise.all([
      db.collection('questionBankPublic').limit(1).get(),
      db.collection('questionBankMigrations').limit(1).get(),
    ]);
    console.log(JSON.stringify({
      ok: true,
      stage: 'firestore_read_probe',
      projectId: status.projectId,
      databaseId: status.databaseId,
      mode: status.mode,
      questionBankPublicHasDocuments: !publicProbe.empty,
      migrationHistoryHasDocuments: !migrationProbe.empty,
      note: 'Read-only connectivity check. No documents were created or changed.',
    }, null, 2));
  } catch (error) {
    console.error(JSON.stringify({
      ok: false,
      stage: 'firestore_read_probe',
      projectId: status.projectId,
      databaseId: status.databaseId,
      message: error instanceof Error ? error.message : 'Firestore connectivity check failed.',
    }, null, 2));
    process.exitCode = 1;
  }
}
