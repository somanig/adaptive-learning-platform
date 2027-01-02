import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
  attempts: 0, correct: 0, incorrect: 0, topicsPractised: 0,
  activityDaysLast7: 0, activityDatesLast7: [], lastActive: null,
  recentAttempts: [], accuracyByTopic: [],
};

const question = {
  text: 'What is 2 + 3?', format: 'numeric', answer: '5',
  steps: ['Add 2 and 3.', 'The answer is 5.'], difficulty: 'easy', misconceptionTag: 'synthetic',
};

const workedExample = {
  topic: 'Algebra',
  problem: 'What is 4 + 5?',
  steps: ['Count on from 4 by 5.', '4 + 5 = 9.'],
  finalAnswer: '9',
};

function response(data: unknown, ok = true, status = 200) {
  return { ok, status, json: async () => data } as Response;
}

function createFetchMock(exampleStatus = 200) {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes('/api/me/profile')) return response({ profile: profileData });
    if (url.includes('/api/me/consent-status')) {
      return response({ active: true, linked: true, linkCode: null, scopes: ['all'] });
    }
    if (url.includes('/api/me/summary')) return response(summaryData);
    if (url.includes('/api/me/curriculum')) return response({ rows: p6 });
    if (url.includes('/api/me/worked-example')) {
      return exampleStatus === 200
        ? response(workedExample)
        : response({ error: 'No worked example for this topic yet.' }, false, exampleStatus);
    }
    if (url.includes('/api/practice/next')) return response({ attemptId: 'attempt-1', curriculumTitle: 'Algebra', question });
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
  const picker = await screen.findByLabelText('Topic');
  fireEvent.change(picker, { target: { value: 'Algebra' } });
  return picker;
}

describe('worked example before practice', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getFirebaseAuth).mockResolvedValue({} as Auth);
    vi.mocked(onAuthStateChanged).mockImplementation((_auth, callback) => {
      if (typeof callback === 'function') (callback as (nextUser: User | null) => void)(user);
      return vi.fn();
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the stored example before the first question, and starts practice only after the child is ready', async () => {
    const fetchMock = createFetchMock();
    vi.stubGlobal('fetch', fetchMock);
    await openPractice();

    fireEvent.click(screen.getByRole('button', { name: /^Visual models/i }));
    await flush();

    const panel = await screen.findByRole('region', { name: /worked example before practice/i });
    expect(panel).toHaveTextContent('What is 4 + 5?');
    expect(panel).toHaveTextContent('Count on from 4 by 5.');
    expect(panel).toHaveTextContent('9');
    // No question is asked before the example is shown.
    expect(fetchMock.mock.calls.map((call) => String(call[0])).some((url) => url.includes('/api/practice/next'))).toBe(false);
    expect(screen.queryByText('What is 2 + 3?')).not.toBeInTheDocument();
    // The example is read for the chosen topic only.
    const exampleUrl = fetchMock.mock.calls.map((call) => String(call[0])).find((url) => url.includes('/api/me/worked-example'));
    expect(new URL(exampleUrl!, 'https://example.test').searchParams.get('topic')).toBe('Algebra');

    fireEvent.click(screen.getByRole('button', { name: /i'm ready to practise/i }));
    await flush();

    expect(await screen.findByText('What is 2 + 3?')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: /worked example before practice/i })).not.toBeInTheDocument();
  });

  it('starts practice straight away when the topic has no stored example', async () => {
    const fetchMock = createFetchMock(404);
    vi.stubGlobal('fetch', fetchMock);
    await openPractice();

    fireEvent.click(screen.getByRole('button', { name: /^Visual models/i }));

    expect(await screen.findByText('What is 2 + 3?')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: /worked example before practice/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('never uses a weak, slow or ranking word in the example', async () => {
    vi.stubGlobal('fetch', createFetchMock());
    await openPractice();

    fireEvent.click(screen.getByRole('button', { name: /^Visual models/i }));
    const panel = await screen.findByRole('region', { name: /worked example before practice/i });

    const text = panel.textContent?.toLowerCase() ?? '';
    for (const banned of ['weak', 'slow', 'behind', 'below', 'struggling', 'rank']) {
      expect(text).not.toContain(banned);
    }
  });
});
