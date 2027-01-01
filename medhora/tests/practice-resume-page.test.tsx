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
  age: 11,
  primaryLevel: 6,
  mathsPathway: 'standard',
  practiseAsStudent: true,
};

const summaryData = {
  attempts: 0, correct: 0, incorrect: 0, topicsPractised: 0,
  activityDaysLast7: 0, activityDatesLast7: [], lastActive: null,
  recentAttempts: [], accuracyByTopic: [],
};

// Synthetic questions, not real curriculum content.
const questions = [
  { text: 'What is 2 + 3?', format: 'numeric', answer: '5', steps: ['Add 2 and 3.', 'The answer is 5.'], difficulty: 'easy', misconceptionTag: 'synthetic' },
  { text: 'What is 4 + 4?', format: 'numeric', answer: '8', steps: ['Add 4 and 4.', 'The answer is 8.'], difficulty: 'easy', misconceptionTag: 'synthetic' },
  { text: 'What is 6 + 1?', format: 'numeric', answer: '7', steps: ['Add 6 and 1.', 'The answer is 7.'], difficulty: 'easy', misconceptionTag: 'synthetic' },
];

const savedPlace = {
  curriculumId: 'mathematics-6-standard-syntheticobjective',
  topic: 'Algebra',
  method: 'guided',
  questionNumber: 2,
  attemptId: 'attempt-saved',
  guidedStep: 1,
  answerDraft: '30',
  updatedAt: '2027-01-02T09:15:00.000Z',
  question: questions[1],
};

function response(data: unknown) {
  return { ok: true, json: async () => data } as Response;
}

type MockState = { place: typeof savedPlace | null };

function createFetchMock(state: MockState) {
  let nextCount = 0;
  return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.includes('/api/me/profile')) return response({ profile: profileData });
    if (url.includes('/api/me/consent-status')) {
      return response({ active: true, linked: true, linkCode: null, scopes: ['all'] });
    }
    if (url.includes('/api/me/summary')) return response(summaryData);
    if (url.includes('/api/me/curriculum')) return response({ rows: p6 });
    if (url.includes('/api/me/practice-resume')) {
      if (init?.method === 'PUT' || init?.method === 'POST') {
        const body = JSON.parse(String(init.body)) as {
          attemptId: string; method: string; questionNumber: number; guidedStep: number; answerDraft: string;
        };
        state.place = { ...savedPlace, ...body, method: body.method as typeof savedPlace.method };
        return response({ saved: true });
      }
      if (init?.method === 'DELETE') {
        state.place = null;
        return response({ cleared: true });
      }
      return response({ place: state.place });
    }
    if (url.includes('/api/practice/next')) {
      const next = questions[nextCount % questions.length]!;
      nextCount += 1;
      return response({ attemptId: `attempt-${nextCount}`, curriculumTitle: 'Algebra', question: next });
    }
    if (url.includes('/api/practice/answer')) {
      const body = JSON.parse(String(init?.body)) as { answer: string };
      const correct = body.answer === '5';
      return response({ outcome: correct ? 'correct' : 'incorrect', correctAnswer: '5', steps: ['Add 2 and 3.'] });
    }
    return response({});
  });
}

async function flush() {
  await act(async () => {
    for (let i = 0; i < 20; i += 1) await Promise.resolve();
  });
}

async function advance(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
  await flush();
}

async function openPractice() {
  render(<PracticePage />);
  fireEvent.click(await screen.findByRole('button', { name: 'Practice' }));
  await flush();
}

function placedCalls(fetchMock: ReturnType<typeof createFetchMock>, method: string) {
  return fetchMock.mock.calls.filter(([input, init]) =>
    String(input).includes('/api/me/practice-resume') && init?.method === method);
}

describe('PracticePage pause and resume', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getFirebaseAuth).mockResolvedValue({} as Auth);
    vi.mocked(onAuthStateChanged).mockImplementation((_auth, callback) => {
      (callback as (nextUser: User | null) => void)(user);
      return vi.fn();
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the saved place with the draft and continues at the same task, hint place and answer', async () => {
    const fetchMock = createFetchMock({ place: { ...savedPlace } });
    vi.stubGlobal('fetch', fetchMock);
    await openPractice();

    expect(await screen.findByRole('heading', { name: 'Pick up where you left off' })).toBeInTheDocument();
    expect(screen.getByText('Algebra · Question 2')).toBeInTheDocument();
    expect(screen.getByText('Your hint steps are saved.')).toBeInTheDocument();
    expect(screen.getByText('Your answer so far:')).toBeInTheDocument();
    expect(screen.getByText('30', { selector: 'strong' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Continue lesson' }));
    await flush();

    expect(screen.getByText(/What is 4 \+ 4\?/)).toBeInTheDocument();
    expect(screen.getByText('Question 2 of 3')).toBeInTheDocument();
    expect(screen.getByLabelText('Your answer')).toHaveValue('30');
    expect(screen.getByText('Add 4 and 4.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Show next step \(2 of 2\)/ })).toBeInTheDocument();
    expect(screen.queryByText('The answer is 8.')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Pick up where you left off' })).not.toBeInTheDocument();
  });

  it('saves the draft while the child types', async () => {
    vi.useFakeTimers();
    const fetchMock = createFetchMock({ place: null });
    vi.stubGlobal('fetch', fetchMock);
    render(<PracticePage />);
    await flush();
    fireEvent.click(screen.getByRole('button', { name: 'Practice' }));
    await flush();

    fireEvent.click(screen.getByRole('button', { name: /^Visual models/i }));
    await flush();
    expect(screen.getByText(/What is 2 \+ 3\?/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: '7' } });
    expect(placedCalls(fetchMock, 'PUT')).toHaveLength(0);
    await advance(900);

    const saves = placedCalls(fetchMock, 'PUT');
    expect(saves).toHaveLength(1);
    expect(JSON.parse(String(saves[0]?.[1]?.body))).toMatchObject({
      attemptId: 'attempt-1',
      method: 'visual',
      questionNumber: 1,
      guidedStep: 0,
      answerDraft: '7',
    });
  });

  it('pauses a lesson and offers the same place to continue', async () => {
    const state: MockState = { place: null };
    const fetchMock = createFetchMock(state);
    vi.stubGlobal('fetch', fetchMock);
    await openPractice();

    fireEvent.click(screen.getByRole('button', { name: /^Guided learning/i }));
    await flush();
    expect(screen.getByText(/What is 2 \+ 3\?/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: '30' } });
    fireEvent.click(screen.getByRole('button', { name: 'Pause lesson' }));
    await flush();

    expect(screen.getByText('Lesson paused. Your place is saved for later.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Pick up where you left off' })).toBeInTheDocument();
    expect(screen.getByText('Your answer so far:')).toBeInTheDocument();

    const saves = placedCalls(fetchMock, 'PUT');
    expect(saves).toHaveLength(1);
    expect(JSON.parse(String(saves[0]?.[1]?.body))).toMatchObject({ attemptId: 'attempt-1', method: 'guided', answerDraft: '30' });

    fireEvent.click(screen.getByRole('button', { name: 'Continue lesson' }));
    await flush();
    expect(screen.getByLabelText('Your answer')).toHaveValue('30');
    expect(screen.getByText(/What is 4 \+ 4\?/)).toBeInTheDocument();
  });

  it('keeps the lesson going when the place cannot be saved', async () => {
    const fetchMock = createFetchMock({ place: null });
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).includes('/api/me/practice-resume') && (init?.method === 'PUT' || init?.method === 'POST')) {
        return { ok: true, json: async () => ({ saved: false }) } as Response;
      }
      return fetchMock(input, init);
    }));
    await openPractice();

    fireEvent.click(screen.getByRole('button', { name: /^Visual models/i }));
    await flush();
    fireEvent.click(screen.getByRole('button', { name: 'Pause lesson' }));
    await flush();

    expect(screen.getByText('We could not save your place yet. You can keep going here.')).toBeInTheDocument();
    expect(screen.getByText(/What is 2 \+ 3\?/)).toBeInTheDocument();
  });

  it('lets the child start something else instead of the saved place', async () => {
    const state: MockState = { place: { ...savedPlace } };
    const fetchMock = createFetchMock(state);
    vi.stubGlobal('fetch', fetchMock);
    await openPractice();

    await screen.findByRole('heading', { name: 'Pick up where you left off' });
    fireEvent.click(screen.getByRole('button', { name: 'Start something else' }));
    await flush();

    expect(screen.queryByRole('heading', { name: 'Pick up where you left off' })).not.toBeInTheDocument();
    expect(placedCalls(fetchMock, 'DELETE')).toHaveLength(1);
    expect(state.place).toBeNull();
  });

  it('clears the place when the lesson is finished', async () => {
    vi.useFakeTimers();
    const state: MockState = { place: { ...savedPlace } };
    const fetchMock = createFetchMock(state);
    vi.stubGlobal('fetch', fetchMock);
    render(<PracticePage />);
    await flush();
    fireEvent.click(screen.getByRole('button', { name: 'Practice' }));
    await flush();
    fireEvent.click(screen.getByRole('button', { name: /^Visual models/i }));
    await flush();

    for (let question = 1; question <= 3; question += 1) {
      fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: '5' } });
      fireEvent.click(screen.getByRole('button', { name: 'Check my answer' }));
      await flush();
      await advance(5000);
    }

    expect(screen.getByRole('heading', { name: 'Session complete' })).toBeInTheDocument();
    expect(placedCalls(fetchMock, 'DELETE')).toHaveLength(1);
    expect(state.place).toBeNull();
  });
});
