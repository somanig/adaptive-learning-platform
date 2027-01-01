// Store and audit contracts for the guardian module.
// Ported from medhora/worker/guardian.ts and cloudflare/worker.ts.

export type ConsentScope = 'practice' | 'analytics' | 'all';
export type LinkStatus = 'pending' | 'active' | 'revoked';
export type DataRequestType = 'export' | 'delete';
export type DataRequestStatus = 'pending' | 'done' | 'failed';

export interface GuardianActor {
  userId: string;
  role: string;
}

export interface GuardianLink {
  id: string;
  guardianId: string | null;
  learnerId: string;
  linkCode: string | null;
  status: LinkStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ConsentRecord {
  id: string;
  learnerId: string;
  guardianId: string;
  scope: ConsentScope;
  version: string;
  grantedAt: string;
  withdrawnAt: string | null;
}

export interface DataRequest {
  id: string;
  type: DataRequestType;
  requestedBy: string;
  learnerId: string | null;
  status: DataRequestStatus;
  createdAt: string;
  completedAt: string | null;
}

// Read-only shape for export. In production an adapter fills these from the
// identity and practice modules; guardian code never reads their tables.
export interface LearnerProfile {
  learnerId: string;
  persona: string | null;
  fullName: string | null;
  age: number | null;
  primaryLevel: number | null;
  mathsPathway: string | null;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface LearnerAttempt {
  id: string;
  learnerId: string;
  curriculumId: string | null;
  difficulty: string | null;
  answerText: string | null;
  outcome: string | null;
  createdAt: string | null;
}

// The child's own row in the identity store. Deletion removes it with the rest of
// the child's records; export includes it so the download is complete.
export interface LearnerIdentityRow {
  id: string;
  role: string;
  createdAt: string;
}

// Practice evidence from the practice module: sessions, attempts and the
// misconception events recorded against them.
export interface LearnerSession {
  id: string;
  learnerId: string;
  kind: string;
  objectiveId: string;
  startedAt: string;
  endedAt: string | null;
}

export interface PracticeAttemptRecord {
  id: string;
  learnerId: string;
  sessionId: string;
  itemId: string | null;
  generatedItemId: string | null;
  response: string;
  correct: boolean;
  timeMs: number;
  hintsUsed: number;
  misconceptionCode: string | null;
  practiceMethod: string | null;
  at: string;
}

export interface MisconceptionEventRecord {
  id: string;
  learnerId: string;
  objectiveId: string;
  code: string;
  attemptId: string;
  at: string;
}

// Learning evidence from the learning module. The mastery ledger records which
// attempts the engine has already applied, so it is part of the child's data.
export interface LearnerMasteryRecord {
  learnerId: string;
  objectiveId: string;
  state: string;
  evidenceCount: number;
  lastSeen: string;
  nextReviewAt: string | null;
  strength: number;
  progressJson: string;
}

export interface MasteryAppliedAttemptRecord {
  learnerId: string;
  attemptId: string;
  appliedAt: string;
}

// Every store that keeps child data, reached through one port so guardian code
// never reads or writes another module's tables. Each delete reports the rows it
// removed and removes nothing on a repeat call.
export interface LearnerRecords {
  getIdentityRow(learnerId: string): Promise<LearnerIdentityRow | null>;
  listSessions(learnerId: string): Promise<LearnerSession[]>;
  listPracticeAttempts(learnerId: string): Promise<PracticeAttemptRecord[]>;
  listMisconceptionEvents(learnerId: string): Promise<MisconceptionEventRecord[]>;
  listMastery(learnerId: string): Promise<LearnerMasteryRecord[]>;
  listMasteryAppliedAttempts(learnerId: string): Promise<MasteryAppliedAttemptRecord[]>;

  deleteIdentityRow(learnerId: string): Promise<number>;
  deleteSessions(learnerId: string): Promise<number>;
  deletePracticeAttempts(learnerId: string): Promise<number>;
  deleteMisconceptionEvents(learnerId: string): Promise<number>;
  deleteMastery(learnerId: string): Promise<number>;
  deleteMasteryAppliedAttempts(learnerId: string): Promise<number>;
}

// Audit lines hold only actor, action, target and time. Counts may be added,
// never child ids, names, emails, ages or learner answers.
export interface AuditEntry {
  id: string;
  actor: string;
  action: string;
  target: string | null;
  at: string;
  counts?: Record<string, number>;
}

export interface AuditSink {
  record(entry: AuditEntry): Promise<void>;
  list(): Promise<AuditEntry[]>;
}

export interface GuardianStore {
  // Guardian links.
  createPendingLink(link: GuardianLink): Promise<void>;
  getLink(id: string): Promise<GuardianLink | null>;
  findPendingLinkByCode(code: string): Promise<GuardianLink | null>;
  findPendingLinkByLearner(learnerId: string): Promise<GuardianLink | null>;
  activateLink(linkId: string, guardianId: string, updatedAt: string): Promise<GuardianLink | null>;
  getActiveLink(guardianId: string, learnerId: string): Promise<GuardianLink | null>;
  listActiveLinksByGuardian(guardianId: string): Promise<GuardianLink[]>;
  listActiveLinksByLearner(learnerId: string): Promise<GuardianLink[]>;
  listLinksByLearner(learnerId: string): Promise<GuardianLink[]>;
  deleteLinksByLearner(learnerId: string): Promise<number>;

  // Consents.
  createConsent(consent: ConsentRecord): Promise<void>;
  findActiveConsent(learnerId: string, guardianId: string, scope: ConsentScope): Promise<ConsentRecord | null>;
  withdrawConsent(id: string, withdrawnAt: string): Promise<ConsentRecord | null>;
  withdrawConsents(
    learnerId: string,
    guardianId: string,
    scopes: readonly ConsentScope[],
    withdrawnAt: string,
  ): Promise<number>;
  listActiveConsentsForGuardianChild(learnerId: string, guardianId: string): Promise<ConsentRecord[]>;
  listConsentsForGuardianChild(learnerId: string, guardianId: string): Promise<ConsentRecord[]>;
  listActiveConsentsByLearner(learnerId: string): Promise<ConsentRecord[]>;
  listConsentsByLearner(learnerId: string): Promise<ConsentRecord[]>;
  deleteConsentsByLearner(learnerId: string): Promise<number>;

  // Data requests. A completed delete request has learnerId = null.
  createDataRequest(request: DataRequest): Promise<void>;
  getDataRequest(id: string): Promise<DataRequest | null>;
  completeDataRequest(id: string, completedAt: string, clearLearner: boolean): Promise<DataRequest | null>;
  listDataRequests(): Promise<DataRequest[]>;

  // Learner data boundary used by export and deletion.
  getLearnerProfile(learnerId: string): Promise<LearnerProfile | null>;
  putLearnerProfile(profile: LearnerProfile): Promise<void>;
  listLearnerAttempts(learnerId: string): Promise<LearnerAttempt[]>;
  deleteLearnerProfile(learnerId: string): Promise<number>;
  deleteLearnerAttempts(learnerId: string): Promise<number>;
  deleteLearnerAccount(learnerId: string): Promise<number>;
}

export type GuardianClock = () => Date;
