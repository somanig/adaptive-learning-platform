import type { LearnerMasteryRecord, LearnerSession, PracticeAttemptRecord } from './ports';

// Read model for the parent's monthly progress summary. The guardian module
// reaches the child's work through this port, which the practice and learning
// modules fill, so guardian code never reads their tables.

export interface MonthlyWorkSource {
  listPracticeAttempts(learnerId: string): Promise<PracticeAttemptRecord[]>;
  listMastery(learnerId: string): Promise<LearnerMasteryRecord[]>;
  listSessions(learnerId: string): Promise<LearnerSession[]>;
  /** Plain title for an objective id, or null when the curriculum has none. */
  objectiveTitle(objectiveId: string): Promise<string | null>;
}

export interface MonthlyTopic {
  objectiveId: string;
  title: string;
  questions: number;
  correct: number;
  accuracyPercent: number | null;
  /** Parent-facing words: Great progress, Practising, Needs another look. */
  word: string;
}

export interface MonthlyGoal {
  objectiveId: string;
  title: string;
  goal: string;
}

export interface MonthlyActivity {
  questions: number;
  correct: number;
  days: number;
  sessions: number;
}

export interface MonthlySummary {
  learnerId: string;
  monthKey: string;
  monthLabel: string;
  fromIso: string;
  untilIso: string;
  isEmpty: boolean;
  activity: MonthlyActivity;
  strengths: MonthlyTopic[];
  gaps: MonthlyTopic[];
  nextGoals: MonthlyGoal[];
  summaryLine: string;
}
