import { evaluateStepRule, type PathwayEvidence } from './pathwayEvidence';
import type { StudentPathway, PathwayStepState } from './pathwayPlan';

// Step state for one student pathway. A required step finishes only when its
// evidence rule is met, so no caller can mark it done by asking nicely.

export type StepDecision =
  | { ok: true; progress: PathwayStepState[] }
  | { ok: false; reason: string };

export type PathwayCompletion = {
  completed: boolean;
  finishedRequired: number;
  totalRequired: number;
  remaining: PathwayStepState[];
};

function blockingRequiredStep(
  progress: readonly PathwayStepState[],
  index: number,
): PathwayStepState | null {
  for (let earlier = 0; earlier < index; earlier += 1) {
    const entry = progress[earlier];
    if (!entry) continue;
    if (entry.required && entry.status !== 'finished') return entry;
  }
  return null;
}

function openSteps(
  pathway: StudentPathway,
  progress: readonly PathwayStepState[],
): PathwayStepState[] {
  const steps = pathway.steps;
  return steps.map((step, index) => {
    const current = progress.find((entry) => entry.stepId === step.stepId);
    if (current && (current.status === 'finished' || current.status === 'skipped')) return current;
    const blocked = blockingRequiredStep(progress, index) !== null;
    const status: PathwayStepState['status'] = blocked ? 'locked' : 'open';
    return current ? { ...current, status } : { ...step, status, finishedAt: null, evidence: null };
  });
}

export function applyPathwayEvidence(
  pathway: StudentPathway,
  progress: readonly PathwayStepState[],
  evidence: PathwayEvidence,
): PathwayStepState[] {
  const opened = openSteps(pathway, progress);
  const applied = opened.map((entry): PathwayStepState => {
    if (entry.status !== 'open') return entry;
    const verdict = evaluateStepRule(entry.rule, evidence);
    if (!verdict.met) return { ...entry, evidence: verdict.reason };
    return {
      ...entry,
      status: 'finished',
      finishedAt: evidence.nowIso,
      evidence: verdict.reason,
    };
  });
  return openSteps(pathway, applied);
}

export function finishStep(
  pathway: StudentPathway,
  progress: readonly PathwayStepState[],
  stepId: string,
  evidence: PathwayEvidence,
): StepDecision {
  const index = progress.findIndex((entry) => entry.stepId === stepId);
  if (index === -1) return { ok: false, reason: 'Unknown pathway step.' };
  const current = progress[index];
  if (!current) return { ok: false, reason: 'Unknown pathway step.' };
  if (current.status === 'finished') return { ok: true, progress: [...progress] };
  if (current.status === 'skipped') return { ok: false, reason: 'This step was skipped.' };
  const blocker = blockingRequiredStep(progress, index);
  if (blocker) return { ok: false, reason: 'Finish the required step before this one.' };
  const verdict = evaluateStepRule(current.rule, evidence);
  if (!verdict.met) return { ok: false, reason: verdict.reason };
  const updated: PathwayStepState[] = progress.map((entry, position) =>
    position === index
      ? { ...entry, status: 'finished', finishedAt: evidence.nowIso, evidence: verdict.reason }
      : entry,
  );
  return { ok: true, progress: openSteps(pathway, updated) };
}

export function skipStep(
  pathway: StudentPathway,
  progress: readonly PathwayStepState[],
  stepId: string,
  nowIso: string,
): StepDecision {
  const index = progress.findIndex((entry) => entry.stepId === stepId);
  if (index === -1) return { ok: false, reason: 'Unknown pathway step.' };
  const current = progress[index];
  if (!current) return { ok: false, reason: 'Unknown pathway step.' };
  if (current.required) return { ok: false, reason: 'A required step cannot be skipped.' };
  if (current.status === 'finished') return { ok: false, reason: 'This step is already finished.' };
  if (current.status === 'skipped') return { ok: true, progress: [...progress] };
  const updated: PathwayStepState[] = progress.map((entry, position) =>
    position === index
      ? { ...entry, status: 'skipped', finishedAt: nowIso, evidence: 'Skipped by the student.' }
      : entry,
  );
  return { ok: true, progress: openSteps(pathway, updated) };
}

export function nextStep(progress: readonly PathwayStepState[]): PathwayStepState | null {
  return progress.find((entry) => entry.status !== 'finished' && entry.status !== 'skipped') ?? null;
}

export function pathwayCompletion(progress: readonly PathwayStepState[]): PathwayCompletion {
  const required = progress.filter((entry) => entry.required);
  const finishedRequired = required.filter((entry) => entry.status === 'finished').length;
  return {
    completed: required.every((entry) => entry.status === 'finished'),
    finishedRequired,
    totalRequired: required.length,
    remaining: required.filter((entry) => entry.status !== 'finished'),
  };
}
