import type {
  AuditEntry,
  AuditSink,
  ConsentRecord,
  ConsentScope,
  DataRequest,
  GuardianLink,
  GuardianStore,
  LearnerAttempt,
  LearnerIdentityRow,
  LearnerMasteryRecord,
  LearnerProfile,
  LearnerRecords,
  LearnerSession,
  MasteryAppliedAttemptRecord,
  MisconceptionEventRecord,
  PracticeAttemptRecord,
} from './ports';

function copy<T>(value: T): T {
  return structuredClone(value);
}

// In-memory GuardianStore for tests. Mirrors the queries in the Turso adapter
// and the Medhora guardian worker.
export class MemoryGuardianStore implements GuardianStore {
  private readonly links = new Map<string, GuardianLink>();
  private readonly consents = new Map<string, ConsentRecord>();
  private readonly requests = new Map<string, DataRequest>();
  private readonly profiles = new Map<string, LearnerProfile>();
  private readonly attempts = new Map<string, LearnerAttempt>();
  private readonly accounts = new Set<string>();

  // Test seeding helpers for data owned by other modules.
  public seedLearnerAccount(learnerId: string): void {
    this.accounts.add(learnerId);
  }
  public seedLearnerProfile(profile: LearnerProfile): void {
    this.profiles.set(profile.learnerId, copy(profile));
  }
  public seedLearnerAttempt(attempt: LearnerAttempt): void {
    this.attempts.set(attempt.id, copy(attempt));
  }

  // Links.
  public async createPendingLink(link: GuardianLink): Promise<void> {
    this.links.set(link.id, copy(link));
  }
  public async getLink(id: string): Promise<GuardianLink | null> {
    const value = this.links.get(id);
    return value ? copy(value) : null;
  }
  public async findPendingLinkByCode(code: string): Promise<GuardianLink | null> {
    for (const link of this.links.values()) {
      if (link.status === 'pending' && link.linkCode === code) return copy(link);
    }
    return null;
  }
  public async findPendingLinkByLearner(learnerId: string): Promise<GuardianLink | null> {
    let found: GuardianLink | null = null;
    for (const link of this.links.values()) {
      if (link.learnerId === learnerId && link.status === 'pending' && link.linkCode !== null) {
        if (!found || link.createdAt >= found.createdAt) found = link;
      }
    }
    return found ? copy(found) : null;
  }
  public async activateLink(linkId: string, guardianId: string, updatedAt: string): Promise<GuardianLink | null> {
    const current = this.links.get(linkId);
    if (!current) return null;
    const updated: GuardianLink = {
      ...current,
      guardianId,
      status: 'active',
      linkCode: null,
      updatedAt,
    };
    this.links.set(linkId, updated);
    return copy(updated);
  }
  public async getActiveLink(guardianId: string, learnerId: string): Promise<GuardianLink | null> {
    for (const link of this.links.values()) {
      if (link.guardianId === guardianId && link.learnerId === learnerId && link.status === 'active') {
        return copy(link);
      }
    }
    return null;
  }
  public async listActiveLinksByGuardian(guardianId: string): Promise<GuardianLink[]> {
    return [...this.links.values()]
      .filter((link) => link.guardianId === guardianId && link.status === 'active')
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0))
      .map(copy);
  }
  public async listActiveLinksByLearner(learnerId: string): Promise<GuardianLink[]> {
    return [...this.links.values()]
      .filter((link) => link.learnerId === learnerId && link.status === 'active')
      .map(copy);
  }
  public async listLinksByLearner(learnerId: string): Promise<GuardianLink[]> {
    return [...this.links.values()].filter((link) => link.learnerId === learnerId).map(copy);
  }
  public async deleteLinksByLearner(learnerId: string): Promise<number> {
    let deleted = 0;
    for (const [id, link] of this.links.entries()) {
      if (link.learnerId === learnerId) {
        this.links.delete(id);
        deleted += 1;
      }
    }
    return deleted;
  }

  // Consents.
  public async createConsent(consent: ConsentRecord): Promise<void> {
    this.consents.set(consent.id, copy(consent));
  }
  public async findActiveConsent(
    learnerId: string,
    guardianId: string,
    scope: ConsentScope,
  ): Promise<ConsentRecord | null> {
    for (const consent of this.consents.values()) {
      if (
        consent.learnerId === learnerId &&
        consent.guardianId === guardianId &&
        consent.scope === scope &&
        consent.withdrawnAt === null
      ) {
        return copy(consent);
      }
    }
    return null;
  }
  public async withdrawConsent(id: string, withdrawnAt: string): Promise<ConsentRecord | null> {
    const current = this.consents.get(id);
    if (!current) return null;
    if (current.withdrawnAt !== null) return copy(current);
    const updated: ConsentRecord = { ...current, withdrawnAt };
    this.consents.set(id, updated);
    return copy(updated);
  }
  public async withdrawConsents(
    learnerId: string,
    guardianId: string,
    scopes: readonly ConsentScope[],
    withdrawnAt: string,
  ): Promise<number> {
    let count = 0;
    for (const [id, consent] of this.consents.entries()) {
      if (
        consent.learnerId === learnerId &&
        consent.guardianId === guardianId &&
        consent.withdrawnAt === null &&
        scopes.includes(consent.scope)
      ) {
        this.consents.set(id, { ...consent, withdrawnAt });
        count += 1;
      }
    }
    return count;
  }
  public async listActiveConsentsForGuardianChild(
    learnerId: string,
    guardianId: string,
  ): Promise<ConsentRecord[]> {
    return [...this.consents.values()]
      .filter((c) => c.learnerId === learnerId && c.guardianId === guardianId && c.withdrawnAt === null)
      .map(copy);
  }
  public async listConsentsForGuardianChild(
    learnerId: string,
    guardianId: string,
  ): Promise<ConsentRecord[]> {
    return [...this.consents.values()]
      .filter((c) => c.learnerId === learnerId && c.guardianId === guardianId)
      .map(copy);
  }
  public async listActiveConsentsByLearner(learnerId: string): Promise<ConsentRecord[]> {
    const activeGuardians = new Set(
      [...this.links.values()]
        .filter((link) => link.learnerId === learnerId && link.status === 'active' && link.guardianId !== null)
        .map((link) => link.guardianId as string),
    );
    return [...this.consents.values()]
      .filter(
        (c) =>
          c.learnerId === learnerId &&
          c.withdrawnAt === null &&
          activeGuardians.has(c.guardianId),
      )
      .map(copy);
  }
  public async listConsentsByLearner(learnerId: string): Promise<ConsentRecord[]> {
    return [...this.consents.values()].filter((c) => c.learnerId === learnerId).map(copy);
  }
  public async deleteConsentsByLearner(learnerId: string): Promise<number> {
    let deleted = 0;
    for (const [id, consent] of this.consents.entries()) {
      if (consent.learnerId === learnerId) {
        this.consents.delete(id);
        deleted += 1;
      }
    }
    return deleted;
  }

  // Data requests.
  public async createDataRequest(request: DataRequest): Promise<void> {
    this.requests.set(request.id, copy(request));
  }
  public async getDataRequest(id: string): Promise<DataRequest | null> {
    const value = this.requests.get(id);
    return value ? copy(value) : null;
  }
  public async completeDataRequest(
    id: string,
    completedAt: string,
    clearLearner: boolean,
  ): Promise<DataRequest | null> {
    const current = this.requests.get(id);
    if (!current) return null;
    const updated: DataRequest = {
      ...current,
      status: 'done',
      completedAt,
      learnerId: clearLearner ? null : current.learnerId,
    };
    this.requests.set(id, updated);
    return copy(updated);
  }
  public async listDataRequests(): Promise<DataRequest[]> {
    return [...this.requests.values()].map(copy);
  }

  // Learner data boundary.
  public async getLearnerProfile(learnerId: string): Promise<LearnerProfile | null> {
    const value = this.profiles.get(learnerId);
    return value ? copy(value) : null;
  }
  public async putLearnerProfile(profile: LearnerProfile): Promise<void> {
    this.profiles.set(profile.learnerId, copy(profile));
  }
  public async listLearnerAttempts(learnerId: string): Promise<LearnerAttempt[]> {
    return [...this.attempts.values()]
      .filter((attempt) => attempt.learnerId === learnerId)
      .map(copy);
  }
  public async deleteLearnerProfile(learnerId: string): Promise<number> {
    return this.profiles.delete(learnerId) ? 1 : 0;
  }
  public async deleteLearnerAttempts(learnerId: string): Promise<number> {
    let deleted = 0;
    for (const [id, attempt] of this.attempts.entries()) {
      if (attempt.learnerId === learnerId) {
        this.attempts.delete(id);
        deleted += 1;
      }
    }
    return deleted;
  }
  public async deleteLearnerAccount(learnerId: string): Promise<number> {
    return this.accounts.delete(learnerId) ? 1 : 0;
  }
}

// In-memory audit sink for tests. Audit lines are append-only.
export class MemoryAuditSink implements AuditSink {
  private readonly entries: AuditEntry[] = [];

  public async record(entry: AuditEntry): Promise<void> {
    this.entries.push(copy(entry));
  }
  public async list(): Promise<AuditEntry[]> {
    return this.entries.map(copy);
  }
}

// In-memory LearnerRecords for tests. Mirrors the queries in the Turso adapter
// and keeps every store separate so a test can prove each one is reached.
export class MemoryLearnerRecords implements LearnerRecords {
  private readonly identityRows = new Map<string, LearnerIdentityRow>();
  private readonly sessions = new Map<string, LearnerSession>();
  private readonly practiceAttempts = new Map<string, PracticeAttemptRecord>();
  private readonly misconceptionEvents = new Map<string, MisconceptionEventRecord>();
  private readonly mastery = new Map<string, LearnerMasteryRecord>();
  private readonly masteryLedger = new Map<string, MasteryAppliedAttemptRecord>();

  public seedIdentityRow(row: LearnerIdentityRow): void {
    this.identityRows.set(row.id, copy(row));
  }
  public seedSession(session: LearnerSession): void {
    this.sessions.set(session.id, copy(session));
  }
  public seedPracticeAttempt(attempt: PracticeAttemptRecord): void {
    this.practiceAttempts.set(attempt.id, copy(attempt));
  }
  public seedMisconceptionEvent(event: MisconceptionEventRecord): void {
    this.misconceptionEvents.set(event.id, copy(event));
  }
  public seedMastery(record: LearnerMasteryRecord): void {
    this.mastery.set(record.learnerId + ':' + record.objectiveId, copy(record));
  }
  public seedMasteryAppliedAttempt(record: MasteryAppliedAttemptRecord): void {
    this.masteryLedger.set(record.learnerId + ':' + record.attemptId, copy(record));
  }

  public async getIdentityRow(learnerId: string): Promise<LearnerIdentityRow | null> {
    const value = this.identityRows.get(learnerId);
    return value ? copy(value) : null;
  }
  public async listSessions(learnerId: string): Promise<LearnerSession[]> {
    return this.byLearner(this.sessions, learnerId);
  }
  public async listPracticeAttempts(learnerId: string): Promise<PracticeAttemptRecord[]> {
    return this.byLearner(this.practiceAttempts, learnerId);
  }
  public async listMisconceptionEvents(learnerId: string): Promise<MisconceptionEventRecord[]> {
    return this.byLearner(this.misconceptionEvents, learnerId);
  }
  public async listMastery(learnerId: string): Promise<LearnerMasteryRecord[]> {
    return this.byLearner(this.mastery, learnerId);
  }
  public async listMasteryAppliedAttempts(learnerId: string): Promise<MasteryAppliedAttemptRecord[]> {
    return this.byLearner(this.masteryLedger, learnerId);
  }

  public async deleteIdentityRow(learnerId: string): Promise<number> {
    return this.identityRows.delete(learnerId) ? 1 : 0;
  }
  public async deleteSessions(learnerId: string): Promise<number> {
    return this.removeByLearner(this.sessions, learnerId);
  }
  public async deletePracticeAttempts(learnerId: string): Promise<number> {
    return this.removeByLearner(this.practiceAttempts, learnerId);
  }
  public async deleteMisconceptionEvents(learnerId: string): Promise<number> {
    return this.removeByLearner(this.misconceptionEvents, learnerId);
  }
  public async deleteMastery(learnerId: string): Promise<number> {
    return this.removeByLearner(this.mastery, learnerId);
  }
  public async deleteMasteryAppliedAttempts(learnerId: string): Promise<number> {
    return this.removeByLearner(this.masteryLedger, learnerId);
  }

  private byLearner<T extends { learnerId: string }>(source: Map<string, T>, learnerId: string): T[] {
    return [...source.values()].filter((row) => row.learnerId === learnerId).map(copy);
  }
  private removeByLearner<T extends { learnerId: string }>(source: Map<string, T>, learnerId: string): number {
    let deleted = 0;
    for (const [key, row] of source.entries()) {
      if (row.learnerId === learnerId) {
        source.delete(key);
        deleted += 1;
      }
    }
    return deleted;
  }
}
