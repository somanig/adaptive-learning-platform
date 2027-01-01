import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { onAuthStateChanged, type Auth, type User } from 'firebase/auth';
import { getFirebaseAuth } from '../src/lib/firebase';
import NextStepsPage from '../src/pages/NextStepsPage';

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

function response(data: unknown, ok = true, status = 200) {
  return { ok, status, json: async () => data } as Response;
}

const nextStepsData = {
  steps: [
    {
      kind: 'try-again',
      topic: 'Number bonds',
      sentence: 'Have another go at Number bonds. You have 1 right out of 5 so far.',
      correct: 1,
      total: 5,
    },
    {
      kind: 'new-topic',
      topic: 'Time',
      sentence: 'Start Time. You have not tried it yet.',
      correct: 0,
      total: 0,
    },
  ],
};

function signIn(next: User | null) {
  vi.mocked(getFirebaseAuth).mockResolvedValue({} as Auth);
  vi.mocked(onAuthStateChanged).mockImplementation((_auth, callback) => {
    (callback as (nextUser: User | null) => void)(next);
    return vi.fn();
  });
}

function stubFetch(payload: unknown, ok = true) {
  const fetchMock = vi.fn(async () => response(payload, ok, ok ? 200 : 403));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('NextStepsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows each step in plain words with a link that starts that topic', async () => {
    signIn(user);
    stubFetch(nextStepsData);

    render(<NextStepsPage />);

    expect(await screen.findByRole('heading', { name: /what to do next/i })).toBeInTheDocument();
    const list = await screen.findByRole('list', { name: /what to do next/i });
    const tryAgain = within(list).getByText(/have another go at number bonds/i).closest('li')!;
    expect(within(tryAgain).getByRole('link', { name: /try again/i }))
      .toHaveAttribute('href', '/practice?topic=Number%20bonds');
    const newTopic = within(list).getByText(/start time/i).closest('li')!;
    expect(within(newTopic).getByRole('link', { name: /start/i }))
      .toHaveAttribute('href', '/practice?topic=Time');
  });

  it('gives an honest empty state when there is nothing to show', async () => {
    signIn(user);
    stubFetch({ steps: [] });

    render(<NextStepsPage />);

    expect(await screen.findByRole('heading', { name: /nothing to show yet/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /go to practice/i })).toHaveAttribute('href', '/practice');
    expect(screen.queryByRole('list', { name: /what to do next/i })).not.toBeInTheDocument();
  });

  it('asks a signed-out visitor to sign in and reads nothing', async () => {
    signIn(null);
    const fetchMock = stubFetch(nextStepsData);

    render(<NextStepsPage />);

    expect(await screen.findByRole('heading', { name: /sign in to see what to do next/i })).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('explains a refused account without leaking internals', async () => {
    signIn(user);
    stubFetch({ error: 'A student profile is required to see what to do next.' }, false);

    render(<NextStepsPage />);

    expect(await screen.findByText(/a student profile is required to see what to do next/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /go to practice/i })).toHaveAttribute('href', '/practice');
  });

  it('never shows an ability label, internal word or code', async () => {
    signIn(user);
    stubFetch(nextStepsData);

    render(<NextStepsPage />);
    await screen.findByRole('list', { name: /what to do next/i });

    const text = document.body.textContent?.toLowerCase() ?? '';
    for (const banned of [
      'weak', 'slow', 'behind', 'below', 'struggling', 'rank', 'percentile', 'top of the class',
      'objective', 'mastery', 'curriculum', 'accuracy', 'next_review_at',
    ]) {
      expect(text).not.toContain(banned);
    }
  });
});
