// Shared types for the tutor module. No vendor or database types here.

export type HintLevel = 0 | 1 | 2 | 3 | 4;

export type TutorIntent = 'hint' | 'explain';

export type TutorStatus =
  | 'delivered'
  | 'fallback'
  | 'blocked_safety'
  | 'blocked_answer_leak'
  | 'rate_limited'
  | 'refused_flag_off'
  | 'refused_provider_missing'
  | 'refused_invalid'
  | 'refused_storage';

export interface TutorQuestion {
  questionId: string;
  prompt: string;
  canonicalAnswer: string;
  stemAllowedNumbers?: readonly string[];
  hintLadder?: Partial<Record<'L0' | 'L1' | 'L2' | 'L3' | 'L4', string>>;
}

export interface TutorAskContext {
  requestId: string;
  // Pseudonymous rate-limit key. It is never written to the exchange log.
  callerKey: string;
  intent: TutorIntent;
  hintLevel: HintLevel;
  question: TutorQuestion;
  learnerMessage?: string;
  curriculumVersion?: string;
  recommendationId?: string;
  recommendationRuleId?: string;
}

export interface TutorResponse {
  status: TutorStatus;
  text: string;
  intent: TutorIntent;
  hintLevel: HintLevel;
  wasBlocked: boolean;
  wasFallback: boolean;
  piiRedacted: boolean;
  distressDetected: boolean;
  refusalReason?: string;
}

// One log line per exchange. This shape carries no child data: no name, email,
// age, learner id, learner message or answer.
export interface TutorExchangeLog {
  id: string;
  at: string;
  requestId: string;
  intent: TutorIntent;
  hintLevel: HintLevel;
  status: TutorStatus;
  providerId: string;
  modelVersion: string;
  wasBlocked: boolean;
  wasFallback: boolean;
  piiRedacted: boolean;
  distressDetected: boolean;
}
