import type { TaskPurpose } from '../../content/types/domain';
import type { LearningMode, SessionKind } from '../ports';

const PURPOSE_MODES: Partial<Record<TaskPurpose, LearningMode>> = {
  teaching: 'guided',
  guided_practice: 'guided',
  independent_check: 'independent',
  transfer: 'transfer',
  retention_check: 'retention',
  diagnostic_broad: 'diagnostic',
  diagnostic_targeted: 'diagnostic',
};

export function learningModeForPurpose(purpose?: TaskPurpose): LearningMode | undefined {
  return purpose ? PURPOSE_MODES[purpose] : undefined;
}

export interface LearningModeInput {
  /** A caller that names the mode keeps it; otherwise the delivered item decides. */
  requestedMode?: LearningMode;
  itemPurpose?: TaskPurpose;
  sessionKind: SessionKind;
}

export function resolveLearningMode(input: LearningModeInput): LearningMode {
  if (input.requestedMode) return input.requestedMode;
  const fromPurpose = learningModeForPurpose(input.itemPurpose);
  if (fromPurpose) return fromPurpose;
  if (input.sessionKind === 'check') return 'independent';
  if (input.sessionKind === 'diagnostic') return 'diagnostic';
  return 'guided';
}
