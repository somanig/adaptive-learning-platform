import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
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
  email: 'learner@example.test',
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

// Synthetic questions. They are not real curriculum content.
const questions = [
  { text: 'What is 2 + 3?', format: 'numeric', answer: '5', steps: ['Add 2 and 3.', 'The answer is 5.'], difficulty: 'easy', misconceptionTag: 'synthetic' },
  { text: 'What is 4 + 4?', format: 'numeric', answer: '8', steps: ['Add 4 and 4.', 'The answer is 8.'], difficulty: 'easy', misconceptionTag: 'synthetic' },
  { text: 'What is 6 + 1?', format: 'numeric', answer: '7', steps: ['Add 6 and 1.', 'The answer is 7.'], difficulty: 'easy', misconceptionTag: 'synthetic' },
];

function response(data: unknown) {
  return { ok: true, json: async () => data } as Response;
}

function createFetchMock() {
  let nextCount = 0;
  return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.includes('/api/me/profile')) return response({ profile: profileData });
    if (url.includes('/api/me/summary')) return response(summaryData);
    if (url.includes('/api/practice/next')) {
      const next = questions[nextCount % questions.length]!;
      nextCount += 1;
      return response({ attemptId: `attempt-${nextCount}`, curriculumTitle: 'Algebra', question: next });
    }
    if (url.includes('/api/practice/answer')) {
      const body = JSON.parse(String(init?.body)) as { question: { answer: string; steps: string[] }; answer: string };
      const correct = body.answer === body.question.answer;
      return response({
        outcome: correct ? 'correct' : 'incorrect',
        correctAnswer: body.question.answer,
        steps: body.question.steps,
      });
    }
    return response({});
  });
}

async function flush() {
  await act(async () => {
    for (let i = 0; i < 15; i += 1) await Promise.resolve();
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
  return screen.findByLabelText('Topic');
}

describe('MEDHORA onboarding and topic picker', () => {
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

  it('shows the setup form for a signed-in user with no saved profile', async () => {
    const fetchMock = vi.fn().mockResolvedValue(response({ profile: null }));
    vi.stubGlobal('fetch', fetchMock);

    render(<PracticePage />);

    expect(await screen.findByText('A few details first')).toBeInTheDocument();
    expect(screen.getByLabelText(/i am a/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/full name/i)).toHaveValue('Sample Learner');
    expect(screen.getByLabelText(/^age$/i)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Maths practice' })).not.toBeInTheDocument();
  });

  it('shows five practice option cards below the topic dropdown and no start or next button', async () => {
    vi.stubGlobal('fetch', createFetchMock());
    const topicPicker = await openPractice();
    expect(topicPicker).toBeInTheDocument();

    const optionNames = ['Quick practice', 'Quiz', 'Step by step', 'Challenge', 'Timed drill'];
    for (const name of optionNames) {
      const card = screen.getByRole('button', { name: new RegExp(`^${name}`, 'i') });
      expect(card).toBeInTheDocument();
    }
    expect(screen.getByText(/short mixed set/i)).toBeInTheDocument();
    expect(screen.getByText(/your score shows at the end/i)).toBeInTheDocument();
    expect(screen.getByText(/see the working in steps/i)).toBeInTheDocument();
    expect(screen.getByText(/working stays hidden until the end/i)).toBeInTheDocument();
    expect(screen.getByText(/60-second time limit/i)).toBeInTheDocument();

    expect(screen.queryByRole('button', { name: /start/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /next question/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getAllByRole('heading', { name: /choose how to practise/i })).toHaveLength(1);
  });

  it('starts a session from an option card and sends the exact curriculum row ID', async () => {
    const fetchMock = createFetchMock();
    vi.stubGlobal('fetch', fetchMock);
    const topicPicker = await openPractice();

    const algebraRows = (p6 as { subject: string; level: number; pathway: string; topic: string; objective_code: string }[])
      .filter((row) => row.level === 6 && row.pathway === 'standard' && row.topic === 'Algebra');
    expect(algebraRows.length).toBeGreaterThan(0);
    const exactCurriculumIds = algebraRows.map((row) => `${row.subject}-${row.level}-${row.pathway}-${row.objective_code}`);

    fireEvent.change(topicPicker, { target: { value: 'Algebra' } });
    fireEvent.click(screen.getByRole('button', { name: /^Quick practice/i }));

    expect(await screen.findByText('What is 2 + 3?')).toBeInTheDocument();
    const sentUrl = fetchMock.mock.calls
      .map((call) => String(call[0]))
      .find((url) => url.includes('/api/practice/next'));
    expect(sentUrl).toBeTruthy();
    const sentId = new URL(sentUrl!, 'https://example.test').searchParams.get('curriculumId');
    expect(sentId).not.toBeNull();
    expect(exactCurriculumIds).toContain(sentId);
    expect(screen.getByText('Question 1 of 3')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /start/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /next question/i })).not.toBeInTheDocument();
  });

  it('marks the answer, shows the correct answer, and loads the next question by itself', async () => {
    vi.stubGlobal('fetch', createFetchMock());
    await openPractice();
    fireEvent.click(screen.getByRole('button', { name: /^Quick practice/i }));
    expect(await screen.findByText('What is 2 + 3?')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: '4' } });
    fireEvent.click(screen.getByRole('button', { name: 'Check my answer' }));

    expect(await screen.findByText('Not quite.')).toBeInTheDocument();
    expect(screen.getByText('Correct answer: 5')).toBeInTheDocument();
    expect(screen.getByText('Add 2 and 3.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /next question/i })).not.toBeInTheDocument();

    expect(await screen.findByText('What is 4 + 4?', {}, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.getByText('Question 2 of 3')).toBeInTheDocument();
  }, 10000);

  it('ends a session with a summary, then allows practise again and choosing another option', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', createFetchMock());
    render(<PracticePage />);
    await flush();
    fireEvent.click(screen.getByRole('button', { name: 'Practice' }));
    await flush();
    fireEvent.click(screen.getByRole('button', { name: /^Quick practice/i }));
    await flush();
    expect(screen.getByText('What is 2 + 3?')).toBeInTheDocument();

    // Question 1: correct.
    fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: '5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Check my answer' }));
    await flush();
    expect(screen.getByText('That is correct!')).toBeInTheDocument();
    await advance(1500);

    // Question 2: wrong.
    expect(screen.getByText('What is 4 + 4?')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: '9' } });
    fireEvent.click(screen.getByRole('button', { name: 'Check my answer' }));
    await flush();
    expect(screen.getByText('Correct answer: 8')).toBeInTheDocument();
    await advance(1500);

    // Question 3: correct.
    expect(screen.getByText('What is 6 + 1?')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: '7' } });
    fireEvent.click(screen.getByRole('button', { name: 'Check my answer' }));
    await flush();
    await advance(1500);

    expect(screen.getByRole('heading', { name: 'Session complete' })).toBeInTheDocument();
    expect(screen.getByText('Right: 2 · Wrong: 1')).toBeInTheDocument();
    expect(screen.getByText(/practise again/i, { selector: 'p' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Practise again' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Choose another option' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /start/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /next question/i })).not.toBeInTheDocument();

    // Practise again starts a new session at question 1.
    fireEvent.click(screen.getByRole('button', { name: 'Practise again' }));
    await flush();
    expect(screen.getByText('What is 2 + 3?')).toBeInTheDocument();
    expect(screen.getByText('Question 1 of 3')).toBeInTheDocument();

    // Choose another option returns to the option cards.
    fireEvent.click(screen.getByRole('button', { name: 'Choose another option' }));
    await flush();
    expect(screen.getByRole('button', { name: /^Quick practice/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Quiz/i })).toBeInTheDocument();
  });

  it('shows the working after every answer in Step by step', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', createFetchMock());
    render(<PracticePage />);
    await flush();
    fireEvent.click(screen.getByRole('button', { name: 'Practice' }));
    await flush();
    fireEvent.click(screen.getByRole('button', { name: /^Step by step/i }));
    await flush();

    fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: '5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Check my answer' }));
    await flush();
    expect(screen.getByText('That is correct!')).toBeInTheDocument();
    expect(screen.getByText('Add 2 and 3.')).toBeInTheDocument();
  });

  it('keeps the working hidden in Challenge until the end summary', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', createFetchMock());
    render(<PracticePage />);
    await flush();
    fireEvent.click(screen.getByRole('button', { name: 'Practice' }));
    await flush();
    fireEvent.click(screen.getByRole('button', { name: /^Challenge/i }));
    await flush();

    for (let index = 0; index < 3; index += 1) {
      fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: '0' } });
      fireEvent.click(screen.getByRole('button', { name: 'Check my answer' }));
      await flush();
      expect(screen.queryByText('Add 2 and 3.')).not.toBeInTheDocument();
      await advance(1500);
    }

    expect(screen.getByRole('heading', { name: 'Session complete' })).toBeInTheDocument();
    expect(screen.getByText('Right: 0 · Wrong: 3')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Working for each question' })).toBeInTheDocument();
    expect(screen.getAllByText('Add 2 and 3.').length).toBeGreaterThan(0);
  });

  it('shows a time limit for Timed drill and ends the session when time runs out', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', createFetchMock());
    render(<PracticePage />);
    await flush();
    fireEvent.click(screen.getByRole('button', { name: 'Practice' }));
    await flush();
    fireEvent.click(screen.getByRole('button', { name: /^Timed drill/i }));
    await flush();

    expect(screen.getByRole('timer')).toHaveTextContent('Time left: 1:00');
    await advance(1000);
    expect(screen.getByRole('timer')).toHaveTextContent('Time left: 0:59');
    await advance(59000);
    expect(screen.getByRole('heading', { name: 'Session complete' })).toBeInTheDocument();
    expect(screen.getByText('Right: 0 · Wrong: 0')).toBeInTheDocument();
    expect(screen.getByText(/no answers were checked this time/i)).toBeInTheDocument();
  });

  it('renders the eight student workspaces and honest coming-soon views', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(response({ profile: profileData }))
      .mockResolvedValueOnce(response(summaryData));
    vi.stubGlobal('fetch', fetchMock);
    render(<PracticePage />);
    const navigation = await screen.findByRole('complementary', { name: 'Main navigation' });
    for (const name of ['Home', 'Levels & topics', 'Practice', 'Videos', 'Chill corner', 'Stories', 'Pet shop', 'Study circle']) {
      expect(within(navigation).getByRole('button', { name })).toBeInTheDocument();
    }
    fireEvent.click(within(navigation).getByRole('button', { name: 'Stories' }));
    expect(screen.getByRole('heading', { name: 'Stories' })).toBeInTheDocument();
    expect(screen.getByText(/not connected yet/i)).toBeInTheDocument();
  });
});
