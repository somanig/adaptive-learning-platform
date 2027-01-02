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
  // Daily health email. Sender, receiver and provider values are secrets.
  HEALTH_EMAIL_FROM?: string;
  HEALTH_EMAIL_TO?: string;
  EMAIL_PROVIDER_URL?: string;
  EMAIL_PROVIDER_API_KEY?: string;
  // Cloudflare Workers Analytics read for the 24-hour request and 5xx totals.
  CLOUDFLARE_ACCOUNT_ID?: string;
  CLOUDFLARE_API_TOKEN?: string;
  CLOUDFLARE_WORKER_NAME?: string;
}
