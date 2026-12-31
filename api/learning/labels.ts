import type { EvidenceConfidence, LearningState } from '../content/types/domain';
export function internalStateLabel(state: LearningState): string {
  switch (state) {
    case 'not_assessed':
      return 'Not assessed';
    case 'evidence_gathering':
      return 'Evidence gathering';
    case 'in_progress':
      return 'Introduced / in progress';
    case 'developing_with_support':
      return 'Developing with support';
    case 'approaching_independent':
      return 'Approaching independent';
    case 'demonstrated_independently':
      return 'Demonstrated independently';
    case 'retention_check_due':
      return 'Retention check due / uncertain';
    case 'refresh_needed':
      return 'Refresh / relearning needed';
  }
}
export const statusLabel = internalStateLabel;
export function studentFacingStateLabel(state: LearningState): string {
  switch (state) {
    case 'not_assessed':
      return 'Not explored yet';
    case 'evidence_gathering':
    case 'in_progress':
      return 'Getting started';
    case 'developing_with_support':
      return 'Practising';
    case 'approaching_independent':
      return 'Building confidence';
    case 'demonstrated_independently':
      return 'Great progress';
    case 'retention_check_due':
    case 'refresh_needed':
      return 'Ready to revisit';
  }
}
export function confidenceLabel(confidence: EvidenceConfidence): string {
  switch (confidence) {
    case 'low':
      return 'Limited observations';
    case 'moderate':
      return 'Developing picture';
    case 'strong':
      return 'Well-supported picture';
  }
}
