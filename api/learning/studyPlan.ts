import {
  CURRICULUM_OBJECTIVES,
  getObjectiveById,
} from '../content/data/curriculum';
import type { LearningObjective } from '../content/types/domain';
import { applyRevisitDecay, isRevisitDue } from './masteryModel';
import type { MasteryRecord } from './ports';
import { assertOwnLearner } from './summary';

// TASK-105: a student picks a focus and the app builds a plan from the engine.
// The plan only chooses what to work on and in which order. It never decides
// mastery: a step is finished by the engine's own evidence rules, so nothing
// here writes a state.

export type StudyFocusKind = 'strand' | 'objective';

export interface StudyFocus {
  kind: StudyFocusKind;
  id: string;
  label: string;
}

export type StudyStepKind = 'revisit' | 'practise' | 'start';

export interface StudyPlanStep {
  stepId: string;
  objectiveId: string;
  title: string;
  kind: StudyStepKind;
  reason: string;
}

export interface StudyPlan {
  learnerId: string;
  focus: StudyFocus;
  title: string;
  builtAt: string;
  steps: StudyPlanStep[];
}

export const DEFAULT_PLAN_STEPS = 4;
export const MAX_PLAN_STEPS = 8;

const REASONS: Record<StudyStepKind, string> = {
  revisit: 'You learned this a while ago. A short check keeps it fresh.',
  practise: 'You are still building this one.',
  start: 'A good next step in this focus.',
};

function isStrand(value: string): boolean {
  return CURRICULUM_OBJECTIVES.some((objective) => objective.strand === value);
}

function objectivesForFocus(focus: StudyFocus): LearningObjective[] {
  if (focus.kind === 'objective') {
    const objective = getObjectiveById(focus.id);
    return objective ? [objective] : [];
  }
  return CURRICULUM_OBJECTIVES.filter((objective) => objective.strand === focus.id);
}

/**
 * Read a focus the student chose. A strand or an objective id is accepted; an
 * empty value, an unknown id or a wrong shape is refused rather than guessed at.
 */
export function parseStudyFocus(input: unknown): StudyFocus {
  if (typeof input !== 'object' || input === null) {
    throw new Error('A focus is required.');
  }
  const { kind, id } = input as { kind?: unknown; id?: unknown };
  if (kind !== 'strand' && kind !== 'objective') {
    throw new Error('A focus must be a strand or an objective.');
  }
  if (typeof id !== 'string' || id.trim().length === 0) {
    throw new Error('A focus id is required.');
  }
  const trimmed = id.trim();
  if (kind === 'objective') {
    const objective = getObjectiveById(trimmed);
    if (!objective) throw new Error('That objective is not in the curriculum.');
    return { kind, id: trimmed, label: objective.title };
  }
  if (!isStrand(trimmed)) throw new Error('That strand is not in the curriculum.');
  return { kind, id: trimmed, label: trimmed };
}

export interface BuildStudyPlanInput {
  requesterLearnerId: string;
  learnerId: string;
  focus: unknown;
  records: readonly MasteryRecord[];
  nowIso?: string;
  maxSteps?: number;
}

function stepKind(record: MasteryRecord | undefined, nowIso: string): StudyStepKind {
  if (!record) return 'start';
  const decayed = applyRevisitDecay(record, nowIso);
  if (isRevisitDue(decayed, nowIso)) return 'revisit';
  return 'practise';
}

/**
 * Build the plan for one focus. Order is fixed and explainable: something that
 * needs a revisit first, then what the student is already building, then what is
 * still new, all inside the focus they chose.
 */
export function buildStudyPlan(input: BuildStudyPlanInput): StudyPlan {
  assertOwnLearner(input.requesterLearnerId, input.learnerId);
  const focus = parseStudyFocus(input.focus);
  const nowIso = input.nowIso ?? new Date().toISOString();
  if (!Number.isFinite(Date.parse(nowIso))) throw new Error('nowIso must be a valid timestamp.');
  const requested = input.maxSteps ?? DEFAULT_PLAN_STEPS;
  const maxSteps = Math.min(Math.max(Math.trunc(requested) || DEFAULT_PLAN_STEPS, 1), MAX_PLAN_STEPS);

  const byObjective = new Map(input.records.map((record) => [record.objectiveId, record]));
  const candidates = objectivesForFocus(focus);
  const rank: Record<StudyStepKind, number> = { revisit: 0, practise: 1, start: 2 };

  const ordered = candidates
    .map((objective) => ({
      objective,
      kind: stepKind(byObjective.get(objective.id), nowIso),
    }))
    .sort((left, right) => rank[left.kind] - rank[right.kind])
    .slice(0, maxSteps);

  return {
    learnerId: input.learnerId,
    focus,
    title: `Your plan: ${focus.label}`,
    builtAt: nowIso,
    steps: ordered.map((entry, index) => ({
      stepId: `plan-${index + 1}`,
      objectiveId: entry.objective.id,
      title: entry.objective.title,
      kind: entry.kind,
      reason: REASONS[entry.kind],
    })),
  };
}
