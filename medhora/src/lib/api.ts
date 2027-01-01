import type { User } from 'firebase/auth';

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '';

export type StudentSummary = {
  attempts: number;
  correct: number;
  incorrect: number;
  topicsPractised: number;
  activityDaysLast7: number;
  activityDatesLast7: string[];
  lastActive: string | null;
  points?: number;
  streakDays?: number;
  recentAttempts: { attemptId: string; curriculumId: string; topic: string; outcome: string; practiceMethod: string | null; createdAt: string }[];
  accuracyByTopic: { topic: string; correct: number; incorrect: number; accuracy: number | null }[];
};

export type StudentProgressObjective = {
  objectiveId: string;
  code: string | null;
  title: string;
  topic: string;
  attempts: number;
  correct: number;
  mastery: string | null;
  revisitDue: boolean;
  nextReviewAt: string | null;
};

export type StudentProgressRevisit = {
  objectiveId: string;
  title: string;
  nextReviewAt: string;
};

// Saved practice and mastery for the signed-in child (GET /api/me/progress).
export type StudentProgress = {
  objectives: StudentProgressObjective[];
  revisitPrompts: StudentProgressRevisit[];
};

export type AdminOverview = {
  students: number;
  attempts: number;
  correct: number;
  incorrect: number;
  activeDaysLast7: number;
  objectivesPractised: number;
  curriculumObjectives: number;
};

export type AdminStudent = {
  uid: string;
  displayName: string;
  level: number | null;
  pathway: string | null;
  attempts: number;
  lastActive: string | null;
};

export type AdminAccount = {
  uid: string;
  displayName: string | null;
  role: string;
  enabled: number;
  primaryLevel: number | null;
  pathway: string | null;
};

// One generated question log row for reviewer reports and sampling. It carries
// template parameters only, never a child id or a learner response.
export type GeneratedReviewItem = {
  itemId: string;
  objectiveId: string;
  templateId: string;
  templateVersion: string;
  parameters: Record<string, string | number | boolean | null>;
  servedCount: number;
  flagged: boolean;
};

export type ReviewReports = { reports: GeneratedReviewItem[] };
export type ReviewSamples = { samples: GeneratedReviewItem[] };

// Plain-word steps for the signed-in child (GET /api/me/next-steps).
export type NextStep = {
  kind: 'try-again' | 'keep-going' | 'new-topic';
  topic: string;
  sentence: string;
  correct: number;
  total: number;
};

export type NextSteps = {
  steps: NextStep[];
};

export async function medhoraRequest<T>(user: User, path: string, init: RequestInit = {}): Promise<T> {
  const token = await user.getIdToken();
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  const response = await fetch(`${API_BASE}${path}`, { ...init, headers, cache: 'no-store' });
  const data = await response.json() as T & { error?: string };
  if (!response.ok) throw new Error(data.error || `Request failed (${response.status}).`);
  return data;
}
