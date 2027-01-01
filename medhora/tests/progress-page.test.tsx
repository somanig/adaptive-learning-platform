import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { onAuthStateChanged, type Auth, type User } from 'firebase/auth';
import { getFirebaseAuth } from '../src/lib/firebase';
import ProgressPage from '../src/pages/ProgressPage';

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

const progressData = {
  objectives: [
    {
      objectiveId: 'p1_number_bonds_10',
      code: 'P1-WN-01',
      title: 'Number bonds to 10',
      topic: 'Addition & Subtraction Within 10',
      attempts: 4,
      correct: 3,
      mastery: 'Great progress',
      revisitDue: true,
      nextReviewAt: '2026-01-11T00:00:00.000Z',
    },
    {
      objectiveId: 'p1_add_sub_20',
      code: 'P1-WN-02',
      title: 'Making 10 to add within 20',
      topic: 'Addition & Subtraction Within 20',
      attempts: 2,
      correct: 2,
      mastery: 'Building confidence',
      revisitDue: false,
      nextReviewAt: null,
    },
  ],
  revisitPrompts: [
    { objectiveId: 'p1_number_bonds_10', title: 'Number bonds to 10', nextReviewAt: '2026-01-11T00:00:00.000Z' },
  ],
};

function signIn(next: User | null) {
  vi.mocked(getFirebaseAuth).mockResolvedValue({} as Auth);
  vi.mocked(onAuthStateChanged).mockImplementation((_auth, callback) => {
    (callback as (nextUser: User | null) => void)(next);
    return vi.fn();
  });
}

function stubProgressFetch(payload: unknown, ok = true) {
  const fetchMock = vi.fn(async () => response(payload, ok, ok ? 200 : 403));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('ProgressPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows each objective with mastery, tries and correct answers', async () => {
    signIn(user);
    stubProgressFetch(progressData);

    render(<ProgressPage />);

    expect(await screen.findByRole('heading', { name: /my progress/i })).toBeInTheDocument();
    const list = await screen.findByRole('list', { name: /objectives you have practised/i });
    const bonds = within(list).getByText('Number bonds to 10').closest('li')!;
    expect(within(bonds).getByText('Great progress')).toBeInTheDocument();
    expect(within(bonds).getByText('3 right out of 4 tries')).toBeInTheDocument();
    expect(within(bonds).getByText(/P1-WN-01/)).toBeInTheDocument();
    const addSub = within(list).getByText('Making 10 to add within 20').closest('li')!;
    expect(within(addSub).getByText('Building confidence')).toBeInTheDocument();
    expect(within(addSub).getByText('2 right out of 2 tries')).toBeInTheDocument();
  });

  it('shows the come-back prompt only for the objective whose review is due', async () => {
    signIn(user);
    stubProgressFetch(progressData);

    render(<ProgressPage />);

    const revisits = await screen.findByRole('region', { name: /come back to these/i });
    expect(within(revisits).getByText(/come back to this: number bonds to 10/i)).toBeInTheDocument();
    expect(within(revisits).queryByText(/making 10 to add/i)).not.toBeInTheDocument();
  });

  it('gives a new student a short empty message and a link to practice', async () => {
    signIn(user);
    stubProgressFetch({ objectives: [], revisitPrompts: [] });

    render(<ProgressPage />);

    expect(await screen.findByRole('heading', { name: /nothing saved yet/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /start practising/i })).toHaveAttribute('href', '/practice');
    expect(screen.queryByRole('list', { name: /objectives you have practised/i })).not.toBeInTheDocument();
  });

  it('never shows a weak, slow, behind or ranking word', async () => {
    signIn(user);
    stubProgressFetch(progressData);

    render(<ProgressPage />);
    await screen.findByRole('list', { name: /objectives you have practised/i });

    const text = document.body.textContent?.toLowerCase() ?? '';
    for (const banned of ['weak', 'slow', 'behind', 'below', 'struggling', 'rank', 'percentile', 'top of the class']) {
      expect(text).not.toContain(banned);
    }
  });

  it('asks a signed-out visitor to sign in', async () => {
    signIn(null);
    const fetchMock = stubProgressFetch(progressData);

    render(<ProgressPage />);

    expect(await screen.findByRole('heading', { name: /sign in to see your progress/i })).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('explains a 403 without leaking internals', async () => {
    signIn(user);
    stubProgressFetch({ error: 'A student profile is required to view progress.' }, false);

    render(<ProgressPage />);

    expect(await screen.findByText(/a student profile is required to view progress/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /go to practice/i })).toHaveAttribute('href', '/practice');
  });
});
