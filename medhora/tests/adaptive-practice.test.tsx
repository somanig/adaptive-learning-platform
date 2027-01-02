import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { onAuthStateChanged, type Auth, type User } from 'firebase/auth';
import { getFirebaseAuth } from '../src/lib/firebase';
import PracticePage from '../src/pages/PracticePage';
import p6 from '../data/curriculum-p6.json';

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
  age: 12,
  primaryLevel: 6,
  mathsPathway: 'standard',
  practiseAsStudent: true,
};

const summaryData = {
  attempts: 3, correct: 2, incorrect: 1, topicsPractised: 1,
  activityDaysLast7: 1, activityDatesLast7: [], lastActive: null,
  recentAttempts: [], accuracyByTopic: [],
};

const question = {
  text: 'What is 7 + 8?', format: 'numeric', answer: '15',
  steps: ['Add 7 and 8.', 'The answer is 15.'], difficulty: 'easy', misconceptionTag: 'synthetic',
};

const adaptiveBody = {
  attemptId: 'attempt-1',
  curriculumTitle: 'Algebra',
  curriculumId: 'mathematics-6-standard-P6-ALG-01',
  question,
  adaptive: {
    ruleId: 'needs_work',
    reason: "Let's try Algebra again. You got 1 of 3 right last time.",
    objective: {
      curriculumId: 'mathematics-6-standard-P6-ALG-01',
      code: 'P6-ALG-01',
      title: 'solve simple equations',
      topic: 'Algebra',
      masteryLabel: null,
    },
  },
};

function response(data: unknown, ok = true, status = 200) {
  return { ok, status, json: async () => data } as Response;
}

function createFetchMock(adaptiveOk = true) {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes('/api/me/profile')) return response({ profile: profileData });
    if (url.includes('/api/me/consent-status')) {
      return response({ active: true, linked: true, linkCode: null, scopes: ['all'] });
    }
    if (url.includes('/api/me/summary')) return response(summaryData);
    if (url.includes('/api/me/curriculum')) return response({ rows: p6 });
    if (url.includes('/api/practice/next') && url.includes('adaptive=1')) {
      return adaptiveOk
        ? response(adaptiveBody)
        : response({ error: 'No curriculum is loaded for your level yet.' }, false, 404);
    }
    if (url.includes('/api/practice/next')) {
      return response({ attemptId: 'attempt-2', curriculumTitle: 'Algebra', question });
    }
    return response({});
  });
}

async function flush() {
  await act(async () => {
    for (let i = 0; i < 15; i += 1) await Promise.resolve();
  });
}

async function openPractice() {
  render(<PracticePage />);
  fireEvent.click(await screen.findByRole('button', { name: 'Practice' }));
  await flush();
  return screen.findByLabelText('Topic');
}

describe('adaptive next practice', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getFirebaseAuth).mockResolvedValue({} as Auth);
    vi.mocked(onAuthStateChanged).mockImplementation((_auth, callback) => {
      if (typeof callback === 'function') (callback as (nextUser: User | null) => void)(user);
      return vi.fn();
    });
  });

  it('offers a next-for-me start that asks the server to choose, and shows the stored reason', async () => {
    const fetchMock = createFetchMock();
    vi.stubGlobal('fetch', fetchMock);
    await openPractice();

    const adaptiveCard = screen.getByRole('button', { name: /next for me/i });
    expect(adaptiveCard).toBeInTheDocument();
    fireEvent.click(adaptiveCard);
    await flush();

    const sentUrl = fetchMock.mock.calls.map((call) => String(call[0])).find((url) => url.includes('adaptive=1'));
    expect(sentUrl).toBeTruthy();
    expect(new URL(sentUrl!, 'https://example.test').searchParams.get('adaptive')).toBe('1');
    // The client sends no curriculum id, so the engine alone chooses the objective.
    expect(new URL(sentUrl!, 'https://example.test').searchParams.get('curriculumId')).toBeNull();

    expect(await screen.findByText('What is 7 + 8?')).toBeInTheDocument();
    const reason = await screen.findByText(/you got 1 of 3 right last time/i);
    expect(reason).toBeInTheDocument();
    expect(screen.getByText(/why this work/i)).toBeInTheDocument();
  });

  it('shows an honest message when no plan can be made yet', async () => {
    vi.stubGlobal('fetch', createFetchMock(false));
    await openPractice();

    fireEvent.click(screen.getByRole('button', { name: /next for me/i }));
    await flush();

    expect(await screen.findByRole('alert')).toHaveTextContent(/no curriculum is loaded/i);
    expect(screen.queryByText('What is 7 + 8?')).not.toBeInTheDocument();
  });

  it('keeps the manual method cards working without an adaptive reason', async () => {
    vi.stubGlobal('fetch', createFetchMock());
    await openPractice();

    fireEvent.click(screen.getByRole('button', { name: /^Independent practice/i }));
    await flush();

    expect(await screen.findByText('What is 7 + 8?')).toBeInTheDocument();
    expect(screen.queryByText(/why this work/i)).not.toBeInTheDocument();
  });
});
