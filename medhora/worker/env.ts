export interface Env {
  ENVIRONMENT: string;
  TURSO_DATABASE_URL?: string;
  TURSO_AUTH_TOKEN?: string;
  FIREBASE_PROJECT_ID?: string;
  FIREBASE_WEB_CONFIG?: string;
  // Real-money support stays off unless DONATIONS_LIVE is '1' and the PayNow
  // number is configured as a secret.
  DONATIONS_LIVE?: string;
  DONATION_PAYNOW_NUMBER?: string;
  DONATION_PAYNOW_NAME?: string;
  // TASK-083. The help page shows an "Email support" link only when an owner
  // sets a support mailbox here. Unset, it stays on the in-app support steps.
  SUPPORT_EMAIL?: string;
}
