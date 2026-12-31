export type SessionKind = 'practice' | 'check' | 'diagnostic';

export type SessionRecord = {
  id: string;
  learnerId: string;
  kind: SessionKind;
  objectiveId: string;
  startedAt: string;
  endedAt: string | null;
};

export type AttemptOutcome = 'correct' | 'incorrect' | 'skipped';

export type AttemptRecord = {
  id: string;
  sessionId: string;
  learnerId: string;
  itemId: string;
  response: string;
  correct: boolean;
  outcome: AttemptOutcome;
  timeMs: number;
  hintsUsed: number;
  misconceptionCode: string | null;
  at: string;
};

export type MisconceptionEventRecord = {
  id: string;
  learnerId: string;
  objectiveId: string;
  code: string;
  attemptId: string;
  at: string;
};

export type CheckableQuestion = {
  text: string;
  answer: string;
  format?: string;
  steps?: string[];
};

export interface AnswerChecker {
  check(question: CheckableQuestion, input: string): boolean;
}

export interface PracticeStore {
  createSession(session: SessionRecord): Promise<void>;
  getSession(sessionId: string): Promise<SessionRecord | null>;
  endSession(sessionId: string, endedAt: string): Promise<SessionRecord | null>;
  listSessionsByLearner(learnerId: string): Promise<SessionRecord[]>;

  getAttempt(attemptId: string): Promise<AttemptRecord | null>;
  saveAttempt(attempt: AttemptRecord): Promise<void>;
  listAttemptsByLearner(learnerId: string): Promise<AttemptRecord[]>;

  saveMisconceptionEvent(event: MisconceptionEventRecord): Promise<void>;
  listMisconceptionEventsByLearner(learnerId: string): Promise<MisconceptionEventRecord[]>;
}
