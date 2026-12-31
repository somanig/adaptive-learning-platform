// Environment bindings for the unified API Worker. Secrets are set with
// `wrangler secret put`; no value is ever committed to the repository.
export interface WorkerEnv {
  ENVIRONMENT?: string;
  FIREBASE_PROJECT_ID?: string;
  FIREBASE_WEB_CONFIG?: string;
}
