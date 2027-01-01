import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { onAuthStateChanged, type Auth, type User } from 'firebase/auth';
import { getFirebaseAuth } from '../src/lib/firebase';
import PracticePage from '../src/pages/PracticePage';
import p4 from '../data/curriculum-p4.json';

vi.mock('firebase/auth', () => ({ onAuthStateChanged: vi.fn() }));
vi.mock('../src/lib/firebase', () => ({
  getFirebaseAuth: vi.fn(),
  signInWithGoogle: vi.fn(),
  signOutMedhora: vi.fn(),
}));

const user = {
  displayName: 'Sample Learner',
  email: 'synthetic-learner',
  getIdToken: vi.fn().mockResolvedValue('valid-token'),
} as unknown as User;

const profileData = {
  persona: 'student',
  fullName: 'Sample Learner',
  age: 10,
  primaryLevel: 4,
  mathsPathway: 'standard',
  practiseAsStudent: true,
};

const summaryData = {
  attempts: 0, correct: 0, incorrect: 0, topicsPractised: 0,
  activityDaysLast7: 0, activityDatesLast7: [], lastActive: null,
  recentAttempts: [], accuracyByTopic: [],
};

// Synthetic question. The diagram is sample data, not real curriculum content.
const barModelQuestion = {
  text: 'What is 8 + 5?',
  format: 'numeric' as const,
  answer: '13',
  steps: ['Add 8 and 5.', 'The answer is 13.'],
  difficulty: 'easy' as const,
  misconceptionTag: 'synthetic',
  diagram: {
    kind: 'bar_model' as const,
    caption: 'The two parts make the whole. Find the whole.',
    rows: [{
      label: null,
      braceLabel: '?',
      segments: [
        { units: 8, label: '8', tone: 'known' as const },
        { units: 5, label: '5', tone: 'known' as const },
      ],
    }],
  },
};

const plainQuestion = {
  text: 'What is 6 + 1?',
  format: 'numeric' as const,
  answer: '7',
  steps: ['Add 6 and 1.', 'The answer is 7.'],
  difficulty: 'easy' as const,
  misconceptionTag: 'synthetic',
};

function response(data: unknown) {
  return { ok: true, json: async () => data } as Response;
}

function createFetchMock(question: unknown) {
  return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.includes('/api/me/profile')) return response({ profile: profileData });
    if (url.includes('/api/me/consent-status')) {
      return response({ active: true, linked: true, linkCode: null, scopes: ['all'] });
    }
    if (url.includes('/api/me/summary')) return response(summaryData);
    if (url.includes('/api/me/curriculum')) return response({ rows: p4 });
    if (url.includes('/api/practice/next')) return response({ attemptId: 'attempt-1', curriculumTitle: 'Addition and Subtraction', question });
    if (url.includes('/api/practice/answer')) {
      const body = JSON.parse(String(init?.body)) as { question: { answer: string; steps: string[] }; answer: string };
      const correct = body.answer === body.question.answer;
      return response({ outcome: correct ? 'correct' : 'incorrect', correctAnswer: body.question.answer, steps: body.question.steps });
    }
    return response({});
  });
}

async function flush() {
  await act(async () => {
    for (let index = 0; index < 15; index += 1) await Promise.resolve();
  });
}

async function openPractice() {
  render(<PracticePage />);
  fireEvent.click(await screen.findByRole('button', { name: 'Practice' }));
  await flush();
  return screen.findByLabelText('Topic');
}

describe('MEDHORA practice questions with a drawn bar model', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getFirebaseAuth).mockResolvedValue({} as Auth);
    vi.mocked(onAuthStateChanged).mockImplementation((_auth, callback) => {
      if (typeof callback === 'function') {
        (callback as (nextUser: User | null) => void)(user);
      }
      return vi.fn();
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('draws the bar model inside the question and still marks the answer', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.stubGlobal('fetch', createFetchMock(barModelQuestion));
    await openPractice();

    fireEvent.click(screen.getByRole('button', { name: /^Independent practice/i }));

    expect(await screen.findByText('What is 8 + 5?')).toBeInTheDocument();
    const diagram = screen.getByRole('img', { name: /^Bar model: bar 1 shows 8 units and 5 units/i });
    expect(diagram).toBeInTheDocument();
    expect(screen.getByText('The two parts make the whole. Find the whole.')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: '13' } });
    fireEvent.click(screen.getByRole('button', { name: /check my answer/i }));
    await flush();

    expect(await screen.findByText('That is correct!')).toBeInTheDocument();
  });

  it('shows no picture when the question has no diagram', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.stubGlobal('fetch', createFetchMock(plainQuestion));
    await openPractice();

    fireEvent.click(screen.getByRole('button', { name: /^Independent practice/i }));

    expect(await screen.findByText('What is 6 + 1?')).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Your answer')).toBeInTheDocument();
  });
});
