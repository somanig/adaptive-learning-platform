import type { User } from 'firebase/auth';

export const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '';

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

// One stored worked example for a topic, read before practice starts.
export type WorkedExample = {
  topic: string;
  problem: string;
  steps: string[];
  finalAnswer: string;
};

export type DailyBadge = {
  id: string;
  title: string;
  detail: string;
  earned: boolean;
  earnedOn: string | null;
};

export type DailyTask = {
  date: string;
  targetQuestions: number;
  focuses: { objectiveId: string; title: string; reason: string }[];
  answeredToday: number;
  completedToday: boolean;
  streakDays: number;
  badges: DailyBadge[];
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

export type StudyPlanStep = {
  order: number;
  curriculumId: string;
  subject: string;
  topic: string;
  code: string;
  title: string;
  ruleId: string;
  reason: string;
  minutes: number;
};

export type StudyPlan = {
  id: string;
  focus: { kind: 'subject' | 'topic'; id: string };
  createdAt: string;
  steps: StudyPlanStep[];
};

export type StudyPlanOffer = {
  focuses: { kind: 'subject' | 'topic'; id: string; label: string; objectives: number }[];
  plan: StudyPlan | null;
};

export type AdminUsageLine = {
  counter: string;
  label: string;
  used: number | null;
  limit: number | null;
  percent: number | null;
  note?: string;
};

export type AdminUsageReport = {
  weekStart: string;
  weekEnd: string;
  generatedAt: string;
  lines: AdminUsageLine[];
  providerQuotas: { name: string; quota: string; where: string }[];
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

// Starting check for a new student (GET and POST /api/me/starting-check).
export type StartingCheckAim = {
  topic: string;
  method: 'guided' | 'independent';
  sentence: string;
};

export type StartingCheckTask = {
  attemptId: string;
  curriculumId: string;
  topic: string;
  objectiveText: string;
  question: {
    text: string;
    format: 'numeric' | 'multiple_choice';
    choices?: string[];
    difficulty: string;
  };
};

export type StartingCheckReply = {
  needed: boolean;
  tasks?: StartingCheckTask[];
  aims?: StartingCheckAim[];
  startHere?: { topic: string; sentence: string } | null;
  practiceHref?: string | null;
  saved?: boolean;
};

export type PracticeAnswerReply = {
  outcome: 'correct' | 'incorrect' | 'skipped';
  correctAnswer: string;
  steps: string[];
};

export type StudentDoubt = {
  id: string;
  topic: string;
  attemptId: string | null;
  questionText: string;
  message: string;
  hint: string;
  hintSource: 'tutor' | 'fallback' | 'safety';
  safetyFlag: boolean;
  status: 'open' | 'answered' | 'closed';
  reply: string | null;
  createdAt: string;
  updatedAt: string;
};

/** A reviewer sees the child only as a stable reference, never by name or account. */
export type ReviewerDoubt = StudentDoubt & { actorRef: string };

export type DoubtsPayload = { doubts: StudentDoubt[] };
export type ReviewDoubtsPayload = { doubts: ReviewerDoubt[] };
export type DoubtPayload = { doubt: StudentDoubt; duplicate?: boolean };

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
