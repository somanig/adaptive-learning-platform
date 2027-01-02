import type {
  AdminDashboardSource,
  AdminReleaseRecord,
  AdminStore,
  AdminTopic,
  AdminUser,
  AuditLine,
  FeedbackEntry,
  FeedbackFilter,
  FeedbackStore,
  LearnerActivityCounts,
  ReviewDecisionFilter,
  ReviewDecisionRecord,
  ReviewDecisionSaveResult,
  ReviewQueueItem,
} from './ports';

export interface MemoryAdminSeed {
  users?: readonly AdminUser[];
  topics?: readonly AdminTopic[];
  reviewQueue?: readonly ReviewQueueItem[];
  reviewDecisions?: readonly ReviewDecisionRecord[];
  releases?: readonly AdminReleaseRecord[];
  audit?: readonly AuditLine[];
}

function copyDecision(record: ReviewDecisionRecord): ReviewDecisionRecord {
  return { ...record };
}

function copyRelease(record: AdminReleaseRecord): AdminReleaseRecord {
  return { ...record };
}

/** In-memory AdminStore for tests. Returns copies, not stored references. */
export class MemoryAdminStore implements AdminStore {
  private readonly users = new Map<string, AdminUser>();
  private readonly topics = new Map<string, AdminTopic>();
  private readonly queue: ReviewQueueItem[] = [];
  private readonly decisions: ReviewDecisionRecord[] = [];
  private readonly releases: AdminReleaseRecord[] = [];
  private readonly audit: AuditLine[] = [];

  constructor(seed: MemoryAdminSeed = {}) {
    for (const user of seed.users ?? []) this.users.set(user.id, { ...user });
    for (const topic of seed.topics ?? []) this.topics.set(topic.id, { ...topic });
    for (const item of seed.reviewQueue ?? []) this.queue.push({ ...item });
    for (const decision of seed.reviewDecisions ?? []) this.decisions.push(copyDecision(decision));
    for (const release of seed.releases ?? []) this.releases.push(copyRelease(release));
    for (const line of seed.audit ?? []) this.audit.push({ ...line });
  }

  async listUsers(): Promise<AdminUser[]> {
    return [...this.users.values()].map((user) => ({ ...user }));
  }

  async getUser(id: string): Promise<AdminUser | null> {
    const user = this.users.get(id);
    return user ? { ...user } : null;
  }

  async putUser(user: AdminUser): Promise<void> {
    this.users.set(user.id, { ...user });
  }

  async listTopics(): Promise<AdminTopic[]> {
    return [...this.topics.values()].map((topic) => ({ ...topic }));
  }

  async getTopic(topicId: string): Promise<AdminTopic | null> {
    const topic = this.topics.get(topicId);
    return topic ? { ...topic } : null;
  }

  /** Test helper for simulating topic content changes. */
  putTopic(topic: AdminTopic): void {
    this.topics.set(topic.id, { ...topic });
  }

  async listReviewQueue(topicId?: string): Promise<ReviewQueueItem[]> {
    return this.queue
      .filter((item) => topicId === undefined || item.topicId === topicId)
      .map((item) => ({ ...item }));
  }

  /** Test helper for simulating a question edit and new review pass. */
  putReviewQueueItem(item: ReviewQueueItem): void {
    const index = this.queue.findIndex((candidate) => candidate.id === item.id);
    if (index >= 0) this.queue.splice(index, 1);
    this.queue.push({ ...item });
  }

  async listReviewDecisions(filter: ReviewDecisionFilter = {}): Promise<ReviewDecisionRecord[]> {
    return this.decisions
      .filter((record) =>
        (filter.itemId === undefined || record.itemId === filter.itemId)
        && (filter.topicId === undefined || record.topicId === filter.topicId))
      .map(copyDecision);
  }

  async saveReviewDecision(record: ReviewDecisionRecord): Promise<ReviewDecisionSaveResult> {
    const index = this.decisions.findIndex((candidate) =>
      candidate.itemId === record.itemId
      && candidate.dimension === record.dimension
      && candidate.actorId === record.actorId);
    if (index >= 0) this.decisions.splice(index, 1);
    this.decisions.push(copyDecision(record));
    return 'saved';
  }

  async listReleases(topicId?: string): Promise<AdminReleaseRecord[]> {
    return this.releases
      .filter((record) => topicId === undefined || record.topicId === topicId)
      .map(copyRelease);
  }

  async commitReleases(
    records: readonly AdminReleaseRecord[],
    audits: readonly AuditLine[],
  ): Promise<void> {
    for (const record of records) {
      for (const existing of this.releases) {
        if (existing.topicId === record.topicId && existing.active) existing.active = false;
      }
      this.releases.push(copyRelease(record));
    }
    for (const line of audits) this.audit.push({ ...line });
  }

  async appendAudit(line: AuditLine): Promise<void> {
    this.audit.push({ ...line });
  }

  async listAudit(limit = 50): Promise<AuditLine[]> {
    const size = Number.isInteger(limit) && limit > 0 ? limit : 50;
    return this.audit.slice(-size).reverse().map((line) => ({ ...line }));
  }
}

export interface LearnerActivityRow {
  topicId: string;
  outcome: 'correct' | 'incorrect';
  at: string;
}

export interface MemoryDashboardSeed {
  rows?: readonly LearnerActivityRow[];
  curriculumObjectives?: number;
  now?: string;
}

function utcDay(value: string): string {
  return new Date(value).toISOString().slice(0, 10);
}

/** Computes the medhora dashboard aggregates from seeded activity rows. */
export class MemoryDashboardSource implements AdminDashboardSource {
  private readonly rows: LearnerActivityRow[];
  private readonly curriculumObjectives: number;
  private readonly now: string;

  constructor(seed: MemoryDashboardSeed = {}) {
    this.rows = (seed.rows ?? []).map((row) => ({ ...row }));
    this.curriculumObjectives = seed.curriculumObjectives ?? 0;
    this.now = seed.now ?? new Date().toISOString();
  }

  async readLearnerActivityCounts(): Promise<LearnerActivityCounts> {
    const current = new Date(this.now);
    const cutoff = new Date(current);
    cutoff.setUTCDate(cutoff.getUTCDate() - 6);
    cutoff.setUTCHours(0, 0, 0, 0);
    const activeDays = new Set<string>();
    const objectives = new Set<string>();
    let correct = 0;
    let incorrect = 0;
    for (const row of this.rows) {
      if (row.outcome === 'correct') correct += 1;
      else incorrect += 1;
      objectives.add(row.topicId);
      const at = new Date(row.at);
      if (Number.isFinite(at.getTime()) && at >= cutoff && at <= current) {
        activeDays.add(utcDay(row.at));
      }
    }
    return {
      attempts: this.rows.length,
      correct,
      incorrect,
      activeDaysLast7: activeDays.size,
      objectivesPractised: objectives.size,
      curriculumObjectives: this.curriculumObjectives,
    };
  }
}

export class MemoryFeedbackStore implements FeedbackStore {
  private readonly entries = new Map<string, FeedbackEntry>();
  private readonly users = new Map<string, AdminUser>();
  private readonly audit: AuditLine[] = [];

  public constructor(users: readonly AdminUser[] = []) {
    for (const user of users) this.users.set(user.id, { ...user });
  }

  async saveFeedback(entry: FeedbackEntry, audit: AuditLine | null): Promise<void> {
    this.entries.set(entry.feedbackId, {
      ...entry,
      reply: entry.reply ? { ...entry.reply } : null,
    });
    if (audit) this.audit.push({ ...audit });
  }

  async getFeedback(feedbackId: string): Promise<FeedbackEntry | null> {
    const entry = this.entries.get(feedbackId);
    if (!entry) return null;
    return { ...entry, reply: entry.reply ? { ...entry.reply } : null };
  }

  async listFeedbackBySender(senderUserId: string): Promise<FeedbackEntry[]> {
    return [...this.entries.values()]
      .filter((entry) => entry.senderUserId === senderUserId)
      .map((entry) => ({ ...entry, reply: entry.reply ? { ...entry.reply } : null }));
  }

  async listFeedback(filter: FeedbackFilter = {}): Promise<FeedbackEntry[]> {
    return [...this.entries.values()]
      .filter((entry) => !filter.status || entry.status === filter.status)
      .map((entry) => ({ ...entry, reply: entry.reply ? { ...entry.reply } : null }));
  }

  async getUser(id: string): Promise<AdminUser | null> {
    const user = this.users.get(id);
    return user ? { ...user } : null;
  }

  public listAudit(): AuditLine[] {
    return this.audit.map((line) => ({ ...line }));
  }
}
