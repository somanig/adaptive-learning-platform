// Interfaces for the staff console port. No module imports another module's
// tables; every read and write goes through these small ports.

export type AdminRole = 'student' | 'guardian' | 'reviewer' | 'admin';

export const ADMIN_ROLES: readonly AdminRole[] = [
  'student',
  'guardian',
  'reviewer',
  'admin',
];

export interface AdminActor {
  id: string;
  role: AdminRole | string;
}

export interface AdminUser {
  id: string;
  role: string;
  enabled: boolean;
  createdAt: string;
}

export type ReviewDimension = 'curriculum' | 'mathematics' | 'hintSafety';

export const REVIEW_DIMENSIONS: readonly ReviewDimension[] = [
  'curriculum',
  'mathematics',
  'hintSafety',
];

export type ReviewDecision = 'approve' | 'changes_requested';

export interface ReviewCheck {
  code: string;
  label: string;
  passed: boolean;
  message: string;
}

export interface AdminTopic {
  id: string;
  title: string;
  pathway: string;
  digest: string;
  questionCount: number;
}

export interface ReviewQueueItem {
  id: string;
  topicId: string;
  ordinal: number;
  purpose: string;
  prompt: string;
  answer: string;
  digest: string;
  reviewPass: number;
  valid: boolean;
  publicationStatus: string;
  quarantineStatus: string;
  requiresHumanReview: boolean;
  answerSelfCheckPassed: boolean;
}

export interface ReviewDecisionRecord {
  id: string;
  itemId: string;
  topicId: string;
  dimension: ReviewDimension;
  digest: string;
  actorId: string;
  decision: ReviewDecision;
  note: string;
  at: string;
}

export interface AdminReleaseRecord {
  id: string;
  batchId: string;
  action: 'release' | 'withdraw';
  topicId: string;
  digest: string | null;
  actorId: string;
  at: string;
  note: string | null;
  itemCount: number;
  approvedCount: number;
  active: boolean;
}

// Audit lines keep four safe fields only. Anything else is dropped on write
// and on read so answers, names, emails, ages or learner data cannot leak.
export interface AuditLine {
  id: string;
  actor: string | null;
  action: string;
  target: string | null;
  at: string;
}

export interface AuditReader {
  listAudit(limit?: number): Promise<AuditLine[]>;
}

export interface ReviewDecisionFilter {
  itemId?: string;
  topicId?: string;
}

export type ReviewDecisionSaveResult = 'saved' | 'conflict';

export interface AdminStore extends AuditReader {
  listUsers(): Promise<AdminUser[]>;
  getUser(id: string): Promise<AdminUser | null>;
  putUser(user: AdminUser): Promise<void>;

  listTopics(): Promise<AdminTopic[]>;
  getTopic(topicId: string): Promise<AdminTopic | null>;
  listReviewQueue(topicId?: string): Promise<ReviewQueueItem[]>;

  listReviewDecisions(filter?: ReviewDecisionFilter): Promise<ReviewDecisionRecord[]>;
  saveReviewDecision(record: ReviewDecisionRecord): Promise<ReviewDecisionSaveResult>;

  listReleases(topicId?: string): Promise<AdminReleaseRecord[]>;
  commitReleases(
    records: readonly AdminReleaseRecord[],
    audits: readonly AuditLine[],
  ): Promise<void>;

  appendAudit(line: AuditLine): Promise<void>;
}

// Feedback is written by a signed-in member and read by an enabled admin.
// The store writes the entry and its audit line together, so a reply cannot
// land without a record of who sent it.
export type FeedbackKind = 'bug' | 'idea' | 'other';

export const FEEDBACK_KINDS: readonly FeedbackKind[] = ['bug', 'idea', 'other'];

export type FeedbackStatus = 'new' | 'replied';

export interface FeedbackReply {
  body: string;
  byUserId: string;
  at: string;
}

export interface FeedbackEntry {
  feedbackId: string;
  senderUserId: string;
  senderRole: string;
  kind: FeedbackKind;
  message: string;
  status: FeedbackStatus;
  createdAt: string;
  reply: FeedbackReply | null;
}

export interface FeedbackFilter {
  status?: FeedbackStatus;
}

export interface FeedbackStore extends Pick<AdminStore, 'getUser'> {
  saveFeedback(entry: FeedbackEntry, audit: AuditLine | null): Promise<void>;
  getFeedback(feedbackId: string): Promise<FeedbackEntry | null>;
  listFeedbackBySender(senderUserId: string): Promise<FeedbackEntry[]>;
  listFeedback(filter?: FeedbackFilter): Promise<FeedbackEntry[]>;
}

// Learner activity lives in another module. The dashboard reads only these
// aggregate counts through this port and never reads attempt tables directly.
export interface LearnerActivityCounts {
  attempts: number;
  correct: number;
  incorrect: number;
  activeDaysLast7: number;
  objectivesPractised: number;
  curriculumObjectives: number;
}

export interface AdminDashboardSource {
  readLearnerActivityCounts(): Promise<LearnerActivityCounts>;
}
