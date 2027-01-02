import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { onAuthStateChanged, type Auth, type User } from 'firebase/auth';
import { getFirebaseAuth } from '../src/lib/firebase';
import StartingCheckPage from '../src/pages/StartingCheckPage';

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

const tasks = [
  {
    attemptId: 'attempt-1',
    curriculumId: 'obj-numbers',
    topic: 'Numbers up to 100000',
    objectiveText: 'Read and write whole numbers',
    question: { text: 'What is 240 + 60?', format: 'numeric' as const, difficulty: 'easy' },
  },
  {
    attemptId: 'attempt-2',
    curriculumId: 'obj-time',
    topic: 'Time',
    objectiveText: 'Tell time',
    question: {
      text: 'How many minutes in 2 hours?',
      format: 'multiple_choice' as const,
      choices: ['60', '120'],
      difficulty: 'easy',
    },
  },
];

const result = {
  needed: false,
  aims: [
    { topic: 'Numbers up to 100000', method: 'independent', sentence: 'You can start Numbers up to 100000 on your own.' },
    { topic: 'Time', method: 'guided', sentence: 'We will start Time with a little help.' },
  ],
  startHere: { topic: 'Time', sentence: 'We will start Time with a little help.' },
  practiceHref: '/practice?topic=Time&method=guided',
  saved: true,
};

function response(data: unknown, ok = true, status = 200) {
  return { ok, status, json: async () => data } as Response;
}

function signIn(next: User | null) {
  vi.mocked(getFirebaseAuth).mockResolvedValue({} as Auth);
  vi.mocked(onAuthStateChanged).mockImplementation((_auth, callback) => {
    (callback as (nextUser: User | null) => void)(next);
    return vi.fn();
  });
}

function stubFetch(handler: (url: string, init?: RequestInit) => Response) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) =>
    handler(String(input), init));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('StartingCheckPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('asks the child to sign in and sends no request', async () => {
    signIn(null);
    const fetchMock = stubFetch(() => response({ needed: false }));
    render(<StartingCheckPage />);
    expect(await screen.findByRole('heading', { name: 'Sign in to start' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('walks a new student through the questions and shows where they start', async () => {
    signIn(user);
    const fetchMock = stubFetch((url, init) => {
      if (url.includes('/api/me/starting-check') && init?.method === 'POST') return response(result);
      if (url.includes('/api/me/starting-check')) return response({ needed: true, tasks });
      if (url.includes('/api/practice/answer')) return response({ outcome: 'correct', correctAnswer: '300', steps: [] });
      return response({});
    });

    render(<StartingCheckPage />);

    expect(await screen.findByText('Question 1 of 2')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Numbers up to 100000' })).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: '300' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send answer' }));
    expect(await screen.findByText('That is right.')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Next question' }));
    expect(await screen.findByText('Question 2 of 2')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: '120' }));
    expect(await screen.findByText('That is right.')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'See where I start' }));

    expect(await screen.findByText('You can start Numbers up to 100000 on your own.')).toBeTruthy();
    expect(screen.getByText('We will start Time with a little help.')).toBeTruthy();
    const start = screen.getByRole('link', { name: 'Start with Time' });
    expect(start.getAttribute('href')).toBe('/practice?topic=Time&method=guided');

    const post = fetchMock.mock.calls.find(([input, init]) =>
      String(input).includes('/api/me/starting-check') && init?.method === 'POST');
    expect(post).toBeTruthy();
    expect(JSON.parse(String(post?.[1]?.body))).toEqual({ attemptIds: ['attempt-1', 'attempt-2'] });
  });

  it('shows the saved starting level when the check was already done', async () => {
    signIn(user);
    stubFetch(() => response(result));
    render(<StartingCheckPage />);
    expect(await screen.findByText('You can pick up where you left off.')).toBeTruthy();
    expect(screen.getByText('We will start Time with a little help.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Start with Time' }).getAttribute('href'))
      .toBe('/practice?topic=Time&method=guided');
  });

  it('offers an honest empty state when no topic is ready', async () => {
    signIn(user);
    stubFetch(() => response({ needed: true, tasks: [] }));
    render(<StartingCheckPage />);
    expect(await screen.findByRole('heading', { name: 'No questions ready yet' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Go to practice' }).getAttribute('href')).toBe('/practice');
  });

  it('shows a clear message when the request fails', async () => {
    signIn(user);
    stubFetch(() => response({ error: 'Guardian consent is required before the starting check.' }, false, 403));
    render(<StartingCheckPage />);
    expect(await screen.findByRole('heading', { name: 'We could not start the check' })).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain('Guardian consent');
  });

  it('never shows an internal or ability word to the child', async () => {
    signIn(user);
    stubFetch(() => response(result));
    const { container } = render(<StartingCheckPage />);
    await screen.findByText('You can pick up where you left off.');
    await waitFor(() => expect(container.textContent?.length).toBeGreaterThan(0));
    expect(container.textContent).not.toMatch(/objective|mastery|band|foundational|standard|stretch|diagnostic/i);
    expect(container.textContent).not.toMatch(/weak|slow|behind|below|struggling|rank|percentile/i);
  });
});
