import type {
  ContentItem,
  ContentRelease,
  ContentStore,
  GeneratedItem,
  ItemReview,
  QuestionReport,
  ReviewEvent,
  ContentReleaseAudit,
} from './ports';
import { InMemoryQuestionBankStore } from './memoryQuestionBank';

function clone<T>(value: T): T {
  return structuredClone(value);
}

export class MemoryContentStore extends InMemoryQuestionBankStore implements ContentStore {
  private readonly items = new Map<string, ContentItem>();
  private readonly reviews = new Map<string, ItemReview[]>();
  private readonly releases = new Map<string, ContentRelease>();
  private readonly generated = new Map<string, GeneratedItem>();
  private readonly questionReports = new Map<string, QuestionReport>();
  private readonly reviewEvents: ReviewEvent[] = [];
  private readonly releaseAudits: ContentReleaseAudit[] = [];
  private writeSequence = 0;

  private nextWriteSequence(): number {
    this.writeSequence += 1;
    return this.writeSequence;
  }

  public async getItem(id: string): Promise<ContentItem | null> {
    const item = this.items.get(id);
    return item ? clone(item) : null;
  }

  public async listItems(objectiveId?: string): Promise<ContentItem[]> {
    return [...this.items.values()]
      .filter((item) => !objectiveId || item.objectiveId === objectiveId)
      .sort((a, b) => a.id.localeCompare(b.id))
      .map(clone);
  }

  public async putItem(item: ContentItem): Promise<void> {
    this.items.set(item.id, clone(item));
  }

  public async listReviews(itemId: string): Promise<ItemReview[]> {
    return (this.reviews.get(itemId) ?? []).map(clone);
  }

  public async putReview(review: ItemReview): Promise<void> {
    await this.upsertReviewForPass(review);
  }

  public async putReviewIfAbsent(review: ItemReview): Promise<boolean> {
    const existing = this.reviews.get(review.itemId) ?? [];
    if (existing.some((entry) => entry.reviewPass === review.reviewPass)) return false;
    this.reviews.set(review.itemId, [...existing, clone(review)]);
    return true;
  }

  public async upsertReviewForPass(review: ItemReview): Promise<ItemReview> {
    const existing = this.reviews.get(review.itemId) ?? [];
    const next = existing.filter((entry) => entry.reviewPass !== review.reviewPass);
    next.push(clone(review));
    next.sort((left, right) => left.reviewPass - right.reviewPass);
    this.reviews.set(review.itemId, next);
    return clone(review);
  }

  public async commitReviewBatch(
    reviews: readonly ItemReview[],
    events: readonly ReviewEvent[],
    updatedItems: readonly ContentItem[],
  ): Promise<void> {
    for (const review of reviews) await this.upsertReviewForPass(review);
    for (const event of events) this.reviewEvents.push(clone(event));
    for (const item of updatedItems) this.items.set(item.id, clone(item));
  }

  public async listReviewEvents(objectiveId?: string): Promise<ReviewEvent[]> {
    return this.reviewEvents
      .filter((event) => !objectiveId || event.objectiveId === objectiveId)
      .sort((left, right) => left.at.localeCompare(right.at))
      .map(clone);
  }

  public async appendReviewEvent(event: ReviewEvent): Promise<void> {
    this.reviewEvents.push(clone(event));
  }

  public async listReleases(objectiveId?: string): Promise<ContentRelease[]> {
    return [...this.releases.values()]
      .filter((release) => !objectiveId || release.objectiveId === objectiveId)
      .sort((left, right) =>
        (left.writeSequence ?? Number.MAX_SAFE_INTEGER) - (right.writeSequence ?? Number.MAX_SAFE_INTEGER)
        || left.at.localeCompare(right.at)
        || left.id.localeCompare(right.id),
      )
      .map(clone);
  }

  public async putRelease(release: ContentRelease): Promise<void> {
    this.releases.set(release.id, { ...clone(release), writeSequence: this.nextWriteSequence() });
  }

  public async listReleaseAudits(objectiveId?: string): Promise<ContentReleaseAudit[]> {
    return this.releaseAudits
      .filter((audit) => !objectiveId || audit.objectiveId === objectiveId)
      .sort((left, right) =>
        (left.writeSequence ?? Number.MAX_SAFE_INTEGER) - (right.writeSequence ?? Number.MAX_SAFE_INTEGER)
        || left.at.localeCompare(right.at)
        || left.id.localeCompare(right.id),
      )
      .map(clone);
  }

  public async appendReleaseAudit(audit: ContentReleaseAudit): Promise<void> {
    this.releaseAudits.push(clone(audit));
  }

  public async commitReleaseBatch(
    releases: readonly ContentRelease[],
    audits: readonly ContentReleaseAudit[],
    updatedItems: readonly ContentItem[],
  ): Promise<void> {
    for (const item of updatedItems) this.items.set(item.id, clone(item));
    for (const release of releases) {
      this.releases.set(release.id, { ...clone(release), writeSequence: this.nextWriteSequence() });
    }
    for (const audit of audits) {
      this.releaseAudits.push({ ...clone(audit), writeSequence: this.nextWriteSequence() });
    }
  }

  public async commitWithdrawalBatch(
    releaseIds: readonly string[],
    audits: readonly ContentReleaseAudit[],
    updatedItems: readonly ContentItem[],
    events: readonly ReviewEvent[],
  ): Promise<void> {
    for (const releaseId of releaseIds) {
      const release = this.releases.get(releaseId);
      if (release) this.releases.set(releaseId, { ...clone(release), active: false });
    }
    for (const item of updatedItems) this.items.set(item.id, clone(item));
    for (const audit of audits) {
      this.releaseAudits.push({ ...clone(audit), writeSequence: this.nextWriteSequence() });
    }
    for (const event of events) this.reviewEvents.push(clone(event));
  }

  public async getGeneratedItem(id: string): Promise<GeneratedItem | null> {
    const item = this.generated.get(id);
    return item ? clone(item) : null;
  }

  public async listGeneratedItems(objectiveId?: string): Promise<GeneratedItem[]> {
    return [...this.generated.values()]
      .filter((item) => !objectiveId || item.objectiveId === objectiveId)
      .sort((a, b) => a.id.localeCompare(b.id))
      .map(clone);
  }

  public async putGeneratedItem(item: GeneratedItem): Promise<void> {
    this.generated.set(item.id, clone(item));
  }

  public async putQuestionReportIfAbsent(report: QuestionReport): Promise<boolean> {
    if (this.questionReports.has(report.id)) return false;
    this.questionReports.set(report.id, clone(report));
    return true;
  }

  public async getQuestionReport(id: string): Promise<QuestionReport | null> {
    const report = this.questionReports.get(id);
    return report ? clone(report) : null;
  }

  public async listQuestionReports(): Promise<QuestionReport[]> {
    return [...this.questionReports.values()]
      .sort((a, b) => b.at.localeCompare(a.at) || a.id.localeCompare(b.id))
      .map(clone);
  }
}

export { InMemoryQuestionBankStore };
