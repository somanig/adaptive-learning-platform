import { getAuth } from 'firebase-admin/auth';
import { FieldValue } from 'firebase-admin/firestore';
import { initializeFirebaseAdmin } from '../server/lib/firebaseAdmin';
import { loadServerEnv } from '../server/lib/env';

/**
 * One-time bootstrap of the first administrator marker in an isolated staging
 * Firebase project. This script deliberately refuses production targets.
 *
 * Required safeguards:
 * - FIREBASE_TARGET_ENV=staging
 * - ALLOW_STAGING_ADMIN_PROVISIONING=true
 * - FIREBASE_PROJECT_ID=STAGING_FIREBASE_PROJECT_ID
 * - PRODUCTION_FIREBASE_PROJECT_ID is set and differs from the staging project
 */
async function main(): Promise<void> {
  const targetEnvironment = (process.env.FIREBASE_TARGET_ENV ?? '').trim().toLowerCase();
  const allowProvisioning = (process.env.ALLOW_STAGING_ADMIN_PROVISIONING ?? '').trim().toLowerCase();
  const stagingProjectId = (process.env.STAGING_FIREBASE_PROJECT_ID ?? '').trim();
  const productionProjectId = (process.env.PRODUCTION_FIREBASE_PROJECT_ID ?? '').trim();
  const stagingDatabaseId = (process.env.STAGING_FIREBASE_DATABASE_ID ?? '').trim();
  const productionDatabaseId = (process.env.PRODUCTION_FIREBASE_DATABASE_ID ?? '').trim();
  const configuredProjectId = (process.env.FIREBASE_PROJECT_ID ?? '').trim();
  const configuredDatabaseId = (process.env.FIREBASE_DATABASE_ID ?? '').trim();

  if (targetEnvironment !== 'staging') {
    throw new Error('Refusing administrator provisioning: FIREBASE_TARGET_ENV must be exactly staging.');
  }
  if (allowProvisioning !== 'true') {
    throw new Error('Refusing administrator provisioning: ALLOW_STAGING_ADMIN_PROVISIONING must be true.');
  }
  if (!stagingProjectId || configuredProjectId !== stagingProjectId) {
    throw new Error('Refusing administrator provisioning: FIREBASE_PROJECT_ID must exactly match STAGING_FIREBASE_PROJECT_ID.');
  }
  if (!productionProjectId || stagingProjectId === productionProjectId) {
    throw new Error('Refusing administrator provisioning: a distinct PRODUCTION_FIREBASE_PROJECT_ID must be configured.');
  }
  if (!stagingDatabaseId || configuredDatabaseId !== stagingDatabaseId) {
    throw new Error('Refusing administrator provisioning: FIREBASE_DATABASE_ID must exactly match STAGING_FIREBASE_DATABASE_ID.');
  }
  if (!productionDatabaseId || (stagingProjectId === productionProjectId && stagingDatabaseId === productionDatabaseId)) {
    throw new Error('Refusing administrator provisioning: a distinct production database target must be configured.');
  }

  const env = loadServerEnv(process.env);
  if (!env.bootstrapAdminEmail) {
    throw new Error('BOOTSTRAP_ADMIN_EMAIL must identify the intended staging administrator.');
  }

  const initialized = initializeFirebaseAdmin(env);
  if (!initialized.app || !initialized.db || !initialized.status.configured) {
    throw new Error('Firebase Admin is not configured for the isolated staging project.');
  }
  if (env.firebaseProjectId !== stagingProjectId || initialized.app.options.projectId !== stagingProjectId) {
    throw new Error('Refusing administrator provisioning: Firebase Admin resolved a project other than the configured staging project.');
  }
  if (env.firebaseDatabaseId !== stagingDatabaseId) {
    throw new Error('Refusing administrator provisioning: Firebase Admin database does not match the configured staging database.');
  }

  const user = await getAuth(initialized.app).getUserByEmail(env.bootstrapAdminEmail);
  if (user.emailVerified !== true) {
    throw new Error('The staging bootstrap account must have a verified email address.');
  }

  const marker = initialized.db.doc('admins/' + user.uid);
  const existing = await marker.get();
  if (existing.exists) {
    console.log('Staging administrator marker already exists; no write was performed.');
    return;
  }

  await marker.create({
    grantedAt: FieldValue.serverTimestamp(),
    grantedBy: 'bootstrap_provisioning',
  });
  console.log('Provisioned the first administrator marker in the isolated staging project for UID ' + user.uid + '.');
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'Unknown provisioning error.';
  console.error(message);
  process.exitCode = 1;
});
