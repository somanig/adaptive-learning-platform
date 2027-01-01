import type { LearningState } from '../content/types/domain';

// A student pathway is a route the app proposes through steps. It never decides
// mastery: each step carries an evidence rule, and only met evidence finishes a
// required step. Nothing here reads a table or a network.

export type PathwayStepKind = 'practise' | 'confirm' | 'revisit';

export type PathwayEvidenceRule =
  | { kind: 'practice_volume'; objectiveId: string; requiredCorrect: number }
  | { kind: 'confirm_mastery'; objectiveId: string }
  | { kind: 'retention'; objectiveId: string; dueAt: string };

export type PathwayStepStatus = 'locked' | 'open' | 'finished' | 'skipped';

export type PathwayStep = {
  stepId: string;
  objectiveId: string;
  kind: PathwayStepKind;
  required: boolean;
  rule: PathwayEvidenceRule;
};

export type PathwayStepState = PathwayStep & {
  status: PathwayStepStatus;
  finishedAt: string | null;
  evidence: string | null;
};

export type StudentPathway = {
  pathwayId: string;
  learnerId: string;
  ruleVersion: string;
  createdAt: string;
  steps: PathwayStep[];
};

export type ProposedPathway = {
  pathway: StudentPathway;
  progress: PathwayStepState[];
};

export type PathwayObjectiveState = {
  objectiveId: string;
  state: LearningState;
  nextReviewAt: string | null;
  lastSeen: string;
};

export type ProposePathwayInput = {
  pathwayId: string;
  learnerId: string;
  objectiveIds: readonly string[];
  mastery: readonly PathwayObjectiveState[];
  createdAt: string;
  requiredCorrect?: number;
};

export const PATHWAY_RULE_VERSION = 'pathway-v1';
export const DEFAULT_REQUIRED_CORRECT = 3;

function isTimeAtOrBefore(value: string, reference: string): boolean {
  const time = Date.parse(value);
  const limit = Date.parse(reference);
  if (Number.isNaN(time) || Number.isNaN(limit)) return false;
  return time <= limit;
}

function reviewDueAt(record: PathwayObjectiveState): string {
  return record.nextReviewAt ?? record.lastSeen;
}

function stepIdFor(pathwayId: string, objectiveId: string, kind: PathwayStepKind): string {
  return `${pathwayId}:${objectiveId}:${kind}`;
}

function step(
  pathwayId: string,
  objectiveId: string,
  kind: PathwayStepKind,
  required: boolean,
  rule: PathwayEvidenceRule,
): PathwayStep {
  return { stepId: stepIdFor(pathwayId, objectiveId, kind), objectiveId, kind, required, rule };
}

function stepsForObjective(
  pathwayId: string,
  objectiveId: string,
  record: PathwayObjectiveState | undefined,
  createdAt: string,
  requiredCorrect: number,
): PathwayStep[] {
  const confirmed = record?.state === 'demonstrated_independently';
  const retentionDue =
    confirmed && record !== undefined && isTimeAtOrBefore(reviewDueAt(record), createdAt);
  if (confirmed && !retentionDue) return [];
  if (confirmed || record?.state === 'retention_check_due') {
    const dueAt = record ? reviewDueAt(record) : createdAt;
    return [step(pathwayId, objectiveId, 'revisit', true, { kind: 'retention', objectiveId, dueAt })];
  }
  return [
    step(pathwayId, objectiveId, 'practise', true, {
      kind: 'practice_volume',
      objectiveId,
      requiredCorrect,
    }),
    step(pathwayId, objectiveId, 'confirm', true, { kind: 'confirm_mastery', objectiveId }),
  ];
}

function initialProgress(steps: readonly PathwayStep[]): PathwayStepState[] {
  return steps.map((entry, index) => ({
    ...entry,
    status: index === 0 ? 'open' : 'locked',
    finishedAt: null,
    evidence: null,
  }));
}

export function proposePathway(input: ProposePathwayInput): ProposedPathway {
  const requiredCorrect = Math.max(1, Math.trunc(input.requiredCorrect ?? DEFAULT_REQUIRED_CORRECT));
  const byObjective = new Map(input.mastery.map((record) => [record.objectiveId, record]));
  const seen = new Set<string>();
  const steps: PathwayStep[] = [];
  for (const objectiveId of input.objectiveIds) {
    if (seen.has(objectiveId)) continue;
    seen.add(objectiveId);
    steps.push(
      ...stepsForObjective(
        input.pathwayId,
        objectiveId,
        byObjective.get(objectiveId),
        input.createdAt,
        requiredCorrect,
      ),
    );
  }
  return {
    pathway: {
      pathwayId: input.pathwayId,
      learnerId: input.learnerId,
      ruleVersion: PATHWAY_RULE_VERSION,
      createdAt: input.createdAt,
      steps,
    },
    progress: initialProgress(steps),
  };
}
