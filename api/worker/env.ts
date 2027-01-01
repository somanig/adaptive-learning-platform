// Environment bindings for the unified API Worker. Secrets are set with
// `wrangler secret put`; no value is ever committed to the repository.
export interface WorkerEnv {
  ENVIRONMENT?: string;
  FIREBASE_PROJECT_ID?: string;
  FIREBASE_WEB_CONFIG?: string;
  // Canonical database. The retention job reads them; a Worker without them
  // counts nothing and deletes nothing.
  TURSO_DATABASE_URL?: string;
  TURSO_AUTH_TOKEN?: string;
  // off | dry-run | apply. Empty means dry-run, an unknown value means off.
  RETENTION_MODE?: string;
  // Row cap for one retention run per data type.
  RETENTION_MAX_ROWS?: string;
}
