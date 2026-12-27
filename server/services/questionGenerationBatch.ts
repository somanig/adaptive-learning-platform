import type { LearningObjective, TaskPurpose } from '../../src/types/domain';

export const BULK_GENERATION_LIMITS = {
  maxItemsPerJob: 50,
  maxItemsPerUtcDay: 100,
  maxItemsPerObjective: 10,
  supportedPurposes: ['diagnostic_broad', 'diagnostic_targeted', 'teaching', 'guided_practice', 'independent_check', 'transfer', 'retention_check'] as const,
} as const;

export type BulkGenerationPurpose = (typeof BULK_GENERATION_LIMITS.supportedPurposes)[number];

export interface GenerationCoverageCount {
  objectiveId: string;
  purpose: TaskPurpose;
  difficultyLevel: number;
  existingDrafts: number;
  existingPublished: number;
  existingReserved: number;
  existingItems: number;
  targetDrafts: number;
}

export interface BulkGenerationTask {
  taskId: string;
  objectiveId: string;
  purpose: BulkGenerationPurpose;
  difficultyLevel: number;
  sequence: number;
}

export interface BulkGenerationPlan {
  createdAt: string;
  tasks: BulkGenerationTask[];
  skippedObjectives: Array<{ objectiveId: string; reason: string }>;
  coverage: GenerationCoverageCount[];
  limits: {
    maxItemsPerJob: number;
    dailyRemaining: number;
    plannedItems: number;
  };
}

/**
 * Creates a bounded replenishment plan from verified curriculum objectives and
 * persisted draft counts. It never generates content or changes publication state.
 */
export function buildBulkGenerationPlan(params: {
  objectives: LearningObjective[];
  existingDraftCounts: Record<string, number>;
  existingPublishedCounts?: Record<string, number>;
  existingReservedCounts?: Record<string, number>;
  targetPerObjectivePurpose?: number;
  requestedMaxItems?: number;
  dailyRemaining: number;
  createdAt?: string;
}): BulkGenerationPlan {
  const target = Math.max(1, Math.min(
    BULK_GENERATION_LIMITS.maxItemsPerObjective,
    Math.floor(params.targetPerObjectivePurpose ?? 1),
  ));
  const requested = Math.max(1, Math.min(
    BULK_GENERATION_LIMITS.maxItemsPerJob,
    Math.floor(params.requestedMaxItems ?? BULK_GENERATION_LIMITS.maxItemsPerJob),
  ));
  const dailyRemaining = Math.max(0, Math.min(
    BULK_GENERATION_LIMITS.maxItemsPerUtcDay,
    Math.floor(params.dailyRemaining),
  ));
  const capacity = Math.min(requested, dailyRemaining);
  const skippedObjectives: BulkGenerationPlan['skippedObjectives'] = [];
  const coverage: GenerationCoverageCount[] = [];
  const candidates: Array<Omit<BulkGenerationTask, 'sequence'> & { coverageSlot: number }> = [];

  const eligible = params.objectives.filter((objective) => {
    const status = String((objective as LearningObjective & { status?: string }).status ?? objective.initialReviewStatus);
    const mapped = Boolean(objective.officialTopicId) &&
      objective.contentOrigin !== 'legacy_demo_needs_remapping';
    if (!mapped) {
      skippedObjectives.push({ objectiveId: objective.id, reason: 'curriculum_mapping_required' });
      return false;
    }
    if (status !== 'validated' && status !== 'approved_published') {
      skippedObjectives.push({ objectiveId: objective.id, reason: 'objective_not_validated' });
      return false;
    }
    return true;
  });

  for (const objective of eligible) {
    for (let difficultyLevel = 1; difficultyLevel <= 10; difficultyLevel += 1) {
      for (const purpose of BULK_GENERATION_LIMITS.supportedPurposes) {
      const key = `${objective.id}:${purpose}:d${difficultyLevel}`;
      const existingDrafts = Math.max(0, Math.floor(params.existingDraftCounts[key] ?? 0));
      const existingPublished = Math.max(0, Math.floor(params.existingPublishedCounts?.[key] ?? 0));
      const existingReserved = Math.max(0, Math.floor(params.existingReservedCounts?.[key] ?? 0));
      const existingItems = existingDrafts + existingPublished + existingReserved;
      coverage.push({ objectiveId: objective.id, purpose, difficultyLevel, existingDrafts, existingPublished, existingReserved, existingItems, targetDrafts: target });
      const deficit = Math.max(0, target - existingItems);
      for (let i = 0; i < deficit; i += 1) {
        candidates.push({
          taskId: `${objective.id}:${purpose}:d${difficultyLevel}:${existingItems + i + 1}`,
          objectiveId: objective.id,
          purpose,
          difficultyLevel,
          coverageSlot: i + 1,
        });
      }
      }
    }
  }

  const purposeOrder = new Map(BULK_GENERATION_LIMITS.supportedPurposes.map((purpose, index) => [purpose, index]));
  candidates.sort((left, right) =>
    left.difficultyLevel - right.difficultyLevel ||
    (purposeOrder.get(left.purpose) ?? 0) - (purposeOrder.get(right.purpose) ?? 0) ||
    left.coverageSlot - right.coverageSlot ||
    left.objectiveId.localeCompare(right.objectiveId),
  );
  const tasks: BulkGenerationTask[] = candidates.slice(0, capacity).map(({ coverageSlot: _coverageSlot, ...task }, index) => ({ ...task, sequence: index + 1 }));

  return {
    createdAt: params.createdAt ?? new Date().toISOString(),
    tasks,
    skippedObjectives,
    coverage,
    limits: {
      maxItemsPerJob: BULK_GENERATION_LIMITS.maxItemsPerJob,
      dailyRemaining,
      plannedItems: tasks.length,
    },
  };
}

export type BulkGenerationJobStatus = 'queued' | 'processing' | 'completed' | 'completed_with_errors' | 'failed' | 'cancelled';

export function transitionBulkGenerationJob(input: {
  currentStatus: BulkGenerationJobStatus;
  action: 'start' | 'complete' | 'fail' | 'cancel';
  completedItems: number;
  failedItems: number;
  totalItems: number;
}): BulkGenerationJobStatus {
  if (input.action === 'start') {
    if (input.currentStatus !== 'queued') throw new Error('JOB_NOT_STARTABLE');
    return 'processing';
  }
  if (input.action === 'cancel') {
    if (input.currentStatus !== 'queued') throw new Error('JOB_NOT_CANCELLABLE');
    return 'cancelled';
  }
  if (input.currentStatus !== 'processing') throw new Error('JOB_NOT_PROCESSING');
  if (input.action === 'fail') return 'failed';
  if (input.completedItems + input.failedItems < input.totalItems) {
    throw new Error('JOB_ITEMS_REMAINING');
  }
  return input.failedItems > 0 ? 'completed_with_errors' : 'completed';
}
