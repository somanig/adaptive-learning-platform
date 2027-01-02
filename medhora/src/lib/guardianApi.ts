import type { User } from 'firebase/auth';
import { medhoraRequest } from './api';

export type ConsentStatus = {
  active: boolean;
  linked: boolean;
  linkCode: string | null;
  scopes: string[];
};

export type LinkedChild = {
  learnerId: string;
  fullName: string | null;
  primaryLevel: number | null;
  mathsPathway: string | null;
  consentActive: boolean;
  scopes: string[];
  leaderboard?: { optedIn: boolean; displayName: string | null };
  linkedAt: string;
};

export type GuardianExportResult = {
  requestId: string;
  status: string;
  exportedAt: string;
  profile: Record<string, unknown> | null;
  attempts: Record<string, unknown>[];
  links: Record<string, unknown>[];
  consents: Record<string, unknown>[];
  loginHistory: Record<string, unknown>[];
  mastery: Record<string, unknown>[];
  startingLevels: Record<string, unknown>[];
  points: Record<string, unknown> | null;
};

export function fetchConsentStatus(user: User): Promise<ConsentStatus> {
  return medhoraRequest<ConsentStatus>(user, '/api/me/consent-status');
}

export function linkChildByCode(user: User, code: string): Promise<{ linked: boolean; learnerId: string }> {
  return medhoraRequest(user, '/api/guardian/link', {
    method: 'POST',
    body: JSON.stringify({ code }),
  });
}

export function fetchLinkedChildren(user: User): Promise<{ children: LinkedChild[] }> {
  return medhoraRequest<{ children: LinkedChild[] }>(user, '/api/guardian/children');
}

export function setChildConsent(
  user: User,
  learnerId: string,
  scope: 'practice' | 'analytics' | 'all',
  granted: boolean,
): Promise<{ ok: boolean; learnerId: string; scope: string; granted: boolean }> {
  return medhoraRequest(user, '/api/guardian/consent', {
    method: 'POST',
    body: JSON.stringify({ learnerId, scope, granted }),
  });
}

export function setLeaderboardOptIn(
  user: User,
  learnerId: string,
  optedIn: boolean,
  displayName?: string,
): Promise<{ ok: boolean; learnerId: string; optedIn: boolean; displayName: string | null }> {
  return medhoraRequest(user, '/api/guardian/leaderboard', {
    method: 'POST',
    body: JSON.stringify({ learnerId, optedIn, ...(optedIn ? { displayName } : {}) }),
  });
}

export function exportChildData(user: User, learnerId: string): Promise<GuardianExportResult> {
  return medhoraRequest<GuardianExportResult>(user, '/api/guardian/export', {
    method: 'POST',
    body: JSON.stringify({ learnerId }),
  });
}

export function deleteChildData(user: User, learnerId: string): Promise<{ requestId: string; status: string; deleted: boolean }> {
  return medhoraRequest(user, '/api/guardian/delete', {
    method: 'POST',
    body: JSON.stringify({ learnerId }),
  });
}

export type ChildLearningSummary = {
  attempts: number;
  correct: number;
  incorrect: number;
  topicsPractised: number;
  lastActive: string | null;
  activityDaysLast7: number;
  activityByDay: { day: string; attempts: number }[];
  topicBreakdown: {
    topic: string;
    attempts: number;
    correct: number;
    incorrect: number;
    accuracy: number | null;
    lastAttemptAt: string;
  }[];
  recentActivity: {
    attemptId: string;
    topic: string;
    outcome: 'correct' | 'incorrect' | 'skipped' | string;
    createdAt: string;
  }[];
  loginHistory: string[];
  topicWindowDays: number;
};

export type ChildPick = {
  curriculumId: string;
  topic: string;
  code: string;
  ruleId: string;
  reason: string;
  parentReason: string;
  createdAt: string;
};

export function fetchChildPicks(user: User, learnerId: string): Promise<{ picks: ChildPick[] }> {
  return medhoraRequest<{ picks: ChildPick[] }>(
    user,
    `/api/guardian/children/${encodeURIComponent(learnerId)}/picks`,
  );
}

export function fetchChildLearningSummary(user: User, learnerId: string): Promise<ChildLearningSummary> {
  return medhoraRequest<ChildLearningSummary>(
    user,
    `/api/guardian/children/${encodeURIComponent(learnerId)}/summary`,
  );
}
