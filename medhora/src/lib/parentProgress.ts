import type { ChildLearningSummary } from './guardianApi';

export type EvidenceStatus = 'demonstrated' | 'building' | 'needs_support' | 'insufficient';

export type EvidenceTopic = {
  subject: string;
  strand: string;
  topic: string;
  attempts: number;
  correct: number;
  incorrect: number;
  accuracy: number | null;
  activeDays: number;
  lastAttemptAt: string;
  status: EvidenceStatus;
};

export type SubjectSummary = {
  subject: string;
  label: string;
  attempts: number;
  correct: number;
  incorrect: number;
  topics: number;
  demonstrated: number;
  building: number;
  needsSupport: number;
  insufficient: number;
  accuracy: number | null;
};

export type PracticeSuggestion = {
  subject: string;
  topic: string;
  status: EvidenceStatus;
  sentence: string;
};

export type WeeklyTrend = {
  direction: 'more' | 'less' | 'same' | 'starting' | 'none';
  label: string;
  detail: string;
  thisWeek: number;
  lastWeek: number;
};

const STATUS_PRIORITY: Record<EvidenceStatus, number> = {
  needs_support: 0,
  insufficient: 1,
  building: 2,
  demonstrated: 3,
};

export const EVIDENCE_LEGEND: { status: EvidenceStatus; label: string; description: string }[] = [
  {
    status: 'demonstrated',
    label: 'Clear evidence',
    description: 'At least 5 scored answers across 2 or more days, with 80% or more correct.',
  },
  {
    status: 'building',
    label: 'Building',
    description: 'At least 3 scored answers, but not yet enough for clear evidence.',
  },
  {
    status: 'needs_support',
    label: 'Needs support',
    description: 'At least 2 incorrect answers, and more incorrect than correct answers.',
  },
  {
    status: 'insufficient',
    label: 'More evidence needed',
    description: 'Fewer than 3 scored answers in the last 30 days.',
  },
];

function accuracyOf(correct: number, incorrect: number): number | null {
  const scored = correct + incorrect;
  return scored ? Math.round((correct / scored) * 100) : null;
}

export function subjectLabel(subject: string | null | undefined): string {
  const cleaned = (subject ?? '').trim().replace(/[_-]+/g, ' ');
  if (!cleaned) return 'Mathematics';
  return cleaned
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

export function evidenceStatus(topic: {
  attempts: number;
  correct: number;
  incorrect: number;
  activeDays: number;
}): EvidenceStatus {
  if (topic.attempts < 3) return 'insufficient';
  if (topic.incorrect >= 2 && topic.incorrect > topic.correct) return 'needs_support';
  const accuracy = accuracyOf(topic.correct, topic.incorrect);
  if (topic.attempts >= 5 && accuracy !== null && accuracy >= 80 && topic.activeDays >= 2) {
    return 'demonstrated';
  }
  return 'building';
}

export function statusLabel(status: EvidenceStatus): string {
  return EVIDENCE_LEGEND.find((item) => item.status === status)?.label ?? 'More evidence needed';
}

export function statusDescription(status: EvidenceStatus): string {
  return EVIDENCE_LEGEND.find((item) => item.status === status)?.description ?? '';
}

export function toEvidenceTopics(summary: ChildLearningSummary): EvidenceTopic[] {
  return (summary.topicBreakdown ?? []).map((topic) => {
    const attempts = Number(topic.attempts ?? 0);
    const correct = Number(topic.correct ?? 0);
    const incorrect = Number(topic.incorrect ?? 0);
    const activeDays = Number(topic.activeDays ?? 0);
    const accuracy = topic.accuracy ?? accuracyOf(correct, incorrect);
    return {
      subject: topic.subject || 'mathematics',
      strand: topic.strand || 'Other',
      topic: topic.topic,
      attempts,
      correct,
      incorrect,
      accuracy,
      activeDays,
      lastAttemptAt: topic.lastAttemptAt,
      status: evidenceStatus({ attempts, correct, incorrect, activeDays }),
    };
  }).filter((topic) => Boolean(topic.topic));
}

export function subjectSummaries(topics: EvidenceTopic[]): SubjectSummary[] {
  const grouped = new Map<string, SubjectSummary>();
  for (const topic of topics) {
    const current = grouped.get(topic.subject) ?? {
      subject: topic.subject,
      label: subjectLabel(topic.subject),
      attempts: 0,
      correct: 0,
      incorrect: 0,
      topics: 0,
      demonstrated: 0,
      building: 0,
      needsSupport: 0,
      insufficient: 0,
      accuracy: null,
    };
    current.attempts += topic.attempts;
    current.correct += topic.correct;
    current.incorrect += topic.incorrect;
    current.topics += 1;
    if (topic.status === 'demonstrated') current.demonstrated += 1;
    if (topic.status === 'building') current.building += 1;
    if (topic.status === 'needs_support') current.needsSupport += 1;
    if (topic.status === 'insufficient') current.insufficient += 1;
    current.accuracy = accuracyOf(current.correct, current.incorrect);
    grouped.set(topic.subject, current);
  }
  return [...grouped.values()].sort((a, b) => b.attempts - a.attempts || a.label.localeCompare(b.label));
}

export function subjectCards(summary: ChildLearningSummary, topics: EvidenceTopic[]): SubjectSummary[] {
  const evidence = subjectSummaries(topics);
  const evidenceBySubject = new Map(evidence.map((subject) => [subject.subject, subject] as const));
  const cards = (summary.subjectBreakdown ?? []).map((subject) => {
    const found = evidenceBySubject.get(subject.subject);
    return {
      subject: subject.subject,
      label: subjectLabel(subject.subject),
      attempts: Number(subject.attempts ?? 0),
      correct: Number(subject.correct ?? 0),
      incorrect: Number(subject.incorrect ?? 0),
      topics: Number(subject.topicsPractised ?? found?.topics ?? 0),
      demonstrated: found?.demonstrated ?? 0,
      building: found?.building ?? 0,
      needsSupport: found?.needsSupport ?? 0,
      insufficient: found?.insufficient ?? 0,
      accuracy: subject.accuracy ?? found?.accuracy ?? null,
    };
  });
  const seen = new Set(cards.map((subject) => subject.subject));
  for (const subject of evidence) {
    if (!seen.has(subject.subject)) cards.push(subject);
  }
  return cards.sort((a, b) => b.attempts - a.attempts || a.label.localeCompare(b.label));
}

export function strengths(topics: EvidenceTopic[]): EvidenceTopic[] {
  return topics.filter((topic) => topic.status === 'demonstrated');
}

export function supportTopics(topics: EvidenceTopic[]): EvidenceTopic[] {
  return topics.filter((topic) => topic.status === 'needs_support');
}

export function nextPractice(topics: EvidenceTopic[]): PracticeSuggestion[] {
  return [...topics]
    .sort((a, b) => STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status]
      || b.lastAttemptAt.localeCompare(a.lastAttemptAt)
      || a.topic.localeCompare(b.topic))
    .slice(0, 3)
    .map((topic) => ({
      subject: topic.subject,
      topic: topic.topic,
      status: topic.status,
      sentence: nextPracticeSentence(topic),
    }));
}

function nextPracticeSentence(topic: EvidenceTopic): string {
  if (topic.status === 'needs_support') {
    return `Try ${topic.topic} again with a worked example, then a few short questions.`;
  }
  if (topic.status === 'insufficient') {
    return `A few more questions in ${topic.topic} will show what your child understands.`;
  }
  if (topic.status === 'building') {
    return `Keep building ${topic.topic} with a little practice this week.`;
  }
  return `Keep ${topic.topic} fresh with a short review.`;
}

export function weeklyTrend(weeks: ChildLearningSummary['weeklyActivity'] | undefined): WeeklyTrend {
  if (!weeks || weeks.length === 0) {
    return { direction: 'none', label: 'No weekly activity yet', detail: 'Weekly activity appears after the first saved practice.', thisWeek: 0, lastWeek: 0 };
  }
  const thisWeek = weeks[weeks.length - 1]?.attempts ?? 0;
  const lastWeek = weeks[weeks.length - 2]?.attempts ?? 0;
  if (thisWeek === 0 && lastWeek === 0) {
    return { direction: 'none', label: 'No practice this week', detail: 'No saved practice in the last two weeks.', thisWeek, lastWeek };
  }
  if (lastWeek === 0) {
    return { direction: 'starting', label: 'Practice started this week', detail: `${thisWeek} saved ${thisWeek === 1 ? 'attempt' : 'attempts'} this week.`, thisWeek, lastWeek };
  }
  if (thisWeek > lastWeek) {
    return { direction: 'more', label: 'More practice than last week', detail: `${thisWeek} saved ${thisWeek === 1 ? 'attempt' : 'attempts'} this week, up from ${lastWeek} last week.`, thisWeek, lastWeek };
  }
  if (thisWeek < lastWeek) {
    return { direction: 'less', label: 'Fewer attempts than last week', detail: `${thisWeek} saved ${thisWeek === 1 ? 'attempt' : 'attempts'} this week, down from ${lastWeek} last week.`, thisWeek, lastWeek };
  }
  return { direction: 'same', label: 'Same as last week', detail: `${thisWeek} saved ${thisWeek === 1 ? 'attempt' : 'attempts'} this week and last week.`, thisWeek, lastWeek };
}

export function summaryNarrative(summary: ChildLearningSummary, topics: EvidenceTopic[]): string {
  if (summary.attempts === 0) {
    return 'No saved practice yet. When your child practises, this page will show what they have learned and what to try next.';
  }
  const demonstrated = topics.filter((topic) => topic.status === 'demonstrated').length;
  const support = topics.filter((topic) => topic.status === 'needs_support').length;
  const insufficient = topics.filter((topic) => topic.status === 'insufficient').length;
  const window = summary.topicWindowDays ?? 30;
  const parts = [
    `Based on ${summary.attempts} saved ${summary.attempts === 1 ? 'attempt' : 'attempts'}.`,
    `In the last ${window} days, ${demonstrated} ${demonstrated === 1 ? 'topic shows' : 'topics show'} clear evidence.`,
  ];
  if (support > 0) parts.push(`${support} ${support === 1 ? 'topic needs' : 'topics need'} support.`);
  if (insufficient > 0) parts.push(`${insufficient} ${insufficient === 1 ? 'topic needs' : 'topics need'} more evidence.`);
  return parts.join(' ');
}

export function formatPercent(value: number | null): string {
  return value === null ? 'Not enough evidence yet' : `${Math.round(value)}% correct`;
}

export function formatActivityDate(value: string): string {
  const date = new Date(value.includes('T') ? value : value.replace(' ', 'T') + 'Z');
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

export function formatActivityDateTime(value: string): string {
  const date = new Date(value.includes('T') ? value : value.replace(' ', 'T') + 'Z');
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

export function outcomeLabel(outcome: string): string {
  if (outcome === 'correct') return 'Correct';
  if (outcome === 'incorrect') return 'Try again';
  if (outcome === 'skipped') return 'Skipped';
  return 'Practised';
}
