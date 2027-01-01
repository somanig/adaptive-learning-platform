import type { ContentStore } from '../content/ports';
import type { GeneratorStore } from './ports';
import type { GeneratedCandidate } from './types';

export class ContentGeneratorStore implements GeneratorStore {
  public constructor(private readonly content: ContentStore) {}

  public async hasDuplicatePrompt(prompt: string): Promise<boolean> {
    const normalized = prompt.trim().toLowerCase();
    const items = await this.content.listItems();
    return items.some((item) => item.stem.trim().toLowerCase() === normalized);
  }

  public async saveCandidate(candidate: GeneratedCandidate): Promise<void> {
    await this.content.putItem({
      id: candidate.id,
      objectiveId: candidate.objectiveId,
      source: 'generated',
      difficulty: 5,
      stem: candidate.prompt,
      format: 'numeric_input',
      status: 'in_review',
      version: 1,
    });
    await this.content.putGeneratedItem({
      id: candidate.id,
      objectiveId: candidate.objectiveId,
      generatorVersion: candidate.templateVersion,
      seedParams: { seed: candidate.seed, templateId: candidate.templateId, ...candidate.parameters },
      flagged: false,
      servedCount: 0,
    });
  }

  public async flagForReview(candidateId: string): Promise<boolean> {
    const record = await this.content.getGeneratedItem(candidateId);
    if (!record) return false;
    await this.content.putGeneratedItem({ ...record, flagged: true });
    return true;
  }
}
