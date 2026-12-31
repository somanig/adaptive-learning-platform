import { AppError } from '../shared/errors';
import type { GeneratorFlagStore, GeneratorStore } from './ports';
import type { GenerationResult, GeneratorStrand, GeneratorTemplate } from './types';
import { validateCandidate } from './validation';

export class GeneratorService {
  private readonly templates: ReadonlyMap<GeneratorStrand, GeneratorTemplate>;

  public constructor(
    private readonly store: GeneratorStore,
    private readonly flags: GeneratorFlagStore,
    templates: readonly GeneratorTemplate[],
  ) {
    this.templates = new Map(templates.map((template) => [template.strand, template]));
  }

  public async generate(
    strand: GeneratorStrand,
    objectiveId: string,
    seed: number,
  ): Promise<GenerationResult> {
    if (!objectiveId.trim()) throw new AppError('bad_request', 'objectiveId is required.');
    const globalFlag = await this.flags.getGlobalEnabled();
    const objectiveFlag = await this.flags.getObjectiveEnabled(objectiveId);
    if (globalFlag === false || objectiveFlag === false) {
      throw new AppError('forbidden', 'Question generation is currently disabled.');
    }

    const template = this.templates.get(strand);
    if (!template || template.approved !== true) {
      throw new AppError('not_found', 'No approved template is available for this strand.');
    }
    const candidate = template.generate(seed, objectiveId);
    validateCandidate(template, candidate);
    if (await this.store.hasDuplicatePrompt(candidate.prompt)) {
      throw new AppError('bad_request', 'A matching question already exists.');
    }

    await this.store.saveCandidate(candidate);
    return {
      question: {
        id: candidate.id,
        objectiveId: candidate.objectiveId,
        templateId: candidate.templateId,
        templateVersion: candidate.templateVersion,
        strand: candidate.strand,
        prompt: candidate.prompt,
        masteryEligible: false,
        source: 'approved_template',
      },
      reviewStatus: 'in_review',
    };
  }

  public async report(candidateId: string): Promise<void> {
    if (!candidateId.trim()) throw new AppError('bad_request', 'candidateId is required.');
    const found = await this.store.flagForReview(candidateId);
    if (!found) throw new AppError('not_found', 'Generated question was not found.');
  }
}
