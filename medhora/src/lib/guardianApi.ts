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
  activityDaysLast28: number;
  activityByDay: { day: string; attempts: number }[];
  weeklyActivity: {
    start: string;
    label: string;
    attempts: number;
    activeDays: number;
  }[];
  subjectBreakdown: {
    subject: string;
    attempts: number;
    correct: number;
    incorrect: number;
    topicsPractised: number;
    accuracy: number | null;
    lastAttemptAt: string;
  }[];
  topicBreakdown: {
    subject: string;
    strand: string;
    topic: string;
    attempts: number;
    correct: number;
    incorrect: number;
    accuracy: number | null;
    activeDays: number;
    lastAttemptAt: string;
  }[];
  recentActivity: {
    attemptId: string;
    subject: string;
    topic: string;
    outcome: 'correct' | 'incorrect' | 'skipped' | string;
    createdAt: string;
  }[];
  loginHistory: string[];
  topicWindowDays: number;
};

export function fetchChildLearningSummary(user: User, learnerId: string): Promise<ChildLearningSummary> {
  return medhoraRequest<ChildLearningSummary>(
    user,
    `/api/guardian/children/${encodeURIComponent(learnerId)}/summary`,
  );
}
