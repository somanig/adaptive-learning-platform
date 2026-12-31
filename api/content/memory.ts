import type {
  ContentItem,
  ContentRelease,
  ContentStore,
  GeneratedItem,
  ItemReview,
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
    const existing = this.reviews.get(review.itemId) ?? [];
    this.reviews.set(review.itemId, [...existing, clone(review)]);
  }

  public async putReviewIfAbsent(review: ItemReview): Promise<boolean> {
    const existing = this.reviews.get(review.itemId) ?? [];
    if (existing.length > 0) return false;
    this.reviews.set(review.itemId, [clone(review)]);
    return true;
  }

  public async listReleases(objectiveId?: string): Promise<ContentRelease[]> {
    return [...this.releases.values()]
      .filter((release) => !objectiveId || release.objectiveId === objectiveId)
      .sort((a, b) => a.at.localeCompare(b.at))
      .map(clone);
  }

  public async putRelease(release: ContentRelease): Promise<void> {
    this.releases.set(release.id, clone(release));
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
}

export { InMemoryQuestionBankStore };
