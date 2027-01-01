export interface Env {
  ENVIRONMENT: string;
  TURSO_DATABASE_URL?: string;
  TURSO_AUTH_TOKEN?: string;
  FIREBASE_PROJECT_ID?: string;
  FIREBASE_WEB_CONFIG?: string;
  // Optional alert receiver for TASK-047. Unset means alerts stay in the worker log.
  ALERT_WEBHOOK_URL?: string;
}
