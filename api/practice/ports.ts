import type { EvaluatorSpec } from './evaluatorTypes';
import type { MathEvaluationOutcome } from './mathEvaluator';
import type { PracticeMethod } from '../content/types/domain';

export type SessionKind = 'practice' | 'check' | 'diagnostic';

export interface PracticeSession {
  id: string; learnerId: string; kind: SessionKind; objectiveId: string;
  startedAt: string; endedAt: string | null;
}
export type AttemptOutcome = 'correct' | 'incorrect' | 'skipped';
export interface PracticeAttempt {
  id: string; sessionId: string; learnerId: string;
  itemId: string | null; generatedItemId: string | null;
  response: string; correct: boolean; outcome: AttemptOutcome;
  timeMs: number; hintsUsed: number; misconceptionCode: string | null; practiceMethod?: PracticeMethod; at: string;
}
export interface MisconceptionEvent {
  id: string; learnerId: string; objectiveId: string; code: string; attemptId: string; at: string;
}
export type CheckableQuestion = {
  text: string; answer: string; format: 'numeric' | 'multiple_choice'; steps?: readonly string[]; evaluator?: EvaluatorSpec;
};
export interface AnswerChecker {
  check(question: CheckableQuestion, response: string): boolean;
  evaluate?(question: CheckableQuestion, response: string, skipped?: boolean): MathEvaluationOutcome;
}
export interface PracticeStore {
  createSession(session: PracticeSession): Promise<void>;
  getSession(sessionId: string): Promise<PracticeSession | null>;
  finishSession(sessionId: string, endedAt: string): Promise<PracticeSession | null>;
  listSessionsByLearner(learnerId: string): Promise<PracticeSession[]>;
  getAttempt(attemptId: string): Promise<PracticeAttempt | null>;
  createAttemptIfAbsent(attempt: PracticeAttempt): Promise<boolean>;
  listAttemptsByLearner(learnerId: string): Promise<PracticeAttempt[]>;
  saveMisconceptionEvent(event: MisconceptionEvent): Promise<void>;
  listMisconceptionEventsByLearner(learnerId: string): Promise<MisconceptionEvent[]>;
}
