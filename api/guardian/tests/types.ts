// Local test type aliases so test files do not depend on module-internal paths.
export type { GuardianActor, LearnerProfile as GuardianProfile } from '../ports';
export type {
  AuditEntry,
  ConsentRecord,
  DataRequest,
  GuardianLink,
  LearnerAttempt,
} from '../ports';
