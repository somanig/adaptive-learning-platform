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
  const tries = new Map<string, number>();
  return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.includes('/api/me/profile')) return response({ profile: profileData });
    if (url.includes('/api/me/consent-status')) {
      return response({ active: true, linked: true, linkCode: null, scopes: ['all'] });
    }
    if (url.includes('/api/me/summary')) return response(summaryData);
    if (url.includes('/api/me/curriculum')) return response({ rows: p6 });
    if (url.includes('/api/practice/next')) {
      const next = questions[nextCount % questions.length]!;
      nextCount += 1;
      return response({ attemptId: `attempt-${nextCount}`, curriculumTitle: 'Algebra', question: next });
    }
    if (url.includes('/api/practice/answer')) {
      const body = JSON.parse(String(init?.body)) as {
        attemptId?: string;
        question: { answer: string; steps: string[] };
        answer: string;
      };
      const key = String(body.attemptId ?? 'attempt');
      const used = (tries.get(key) ?? 0) + 1;
      tries.set(key, used);
      if (body.answer === body.question.answer) {
        return response({
          outcome: 'correct',
          correctAnswer: body.question.answer,
          steps: body.question.steps,
          duplicate: false,
          retry: false,
          tries: used,
          pointsAwarded: 1,
          pointsBalance: 1,
        });
      }
      // The first wrong answer names the step and the hint, and withholds the
      // answer until the child has tried again.
      if (used === 1) {
        return response({
          outcome: 'incorrect',
          duplicate: false,
          retry: true,
          tries: 1,
          stepFeedback: {
            stepIndex: 1,
            stepCount: body.question.steps.length,
            stepText: 'Add 2 and 3',
            hint: 'Line up the digits by place value, ones under ones, before you add.',
            stoppedAtStep: null,
          },
          hint: 'Line up the digits by place value, ones under ones, before you add.',
          hintSource: 'stored',
          pointsAwarded: 0,
          pointsBalance: 0,
        });
      }
      return response({
        outcome: 'incorrect',
        correctAnswer: body.question.answer,
        steps: body.question.steps,
        duplicate: false,
        retry: false,
        tries: used,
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
  await flush();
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


  it('routes a parent persona to the parent dashboard even when an old profile has student-practice enabled', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/api/me/profile')) {
        return response({ profile: { ...profileData, persona: 'parent', practiseAsStudent: true } });
      }
      if (url.includes('/api/guardian/children')) return response({ children: [] });
      return response({});
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<PracticePage />);

    expect(await screen.findByRole('heading', { name: 'Parent Dashboard' })).toBeInTheDocument();
    expect(screen.queryByText(/I also want to practise maths as a student/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Maths practice' })).not.toBeInTheDocument();
  });

  it('keeps a student without consent on the blocked screen and shows no questions', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/api/me/profile')) return response({ profile: profileData });
      if (url.includes('/api/me/consent-status')) {
        return response({ active: false, linked: false, linkCode: 'A3K9P2', scopes: [] });
      }
      return response({});
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<PracticePage />);

    expect(await screen.findByRole('heading', { name: /ask a parent or guardian to link your account/i })).toBeInTheDocument();
    expect((await screen.findByTestId('student-link-code')).textContent).toBe('A3K9P2');
    expect(screen.queryByLabelText('Topic')).toBeNull();
    expect(screen.queryByText(/what is 2 \+ 3/i)).toBeNull();
    expect(fetchMock.mock.calls.some(([input]) => String(input).includes('/api/practice/next'))).toBe(false);
  });

  it('fails closed when the consent check cannot be read', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/api/me/profile')) return response({ profile: profileData });
      if (url.includes('/api/me/consent-status')) throw new Error('consent service unavailable');
      return response({});
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<PracticePage />);

    expect(await screen.findByRole('heading', { name: /ask a parent or guardian to link your account/i })).toBeInTheDocument();
    expect((await screen.findByTestId('consent-problem')).textContent).toMatch(/could not check the consent setting/i);
    expect(screen.queryByLabelText('Topic')).toBeNull();
    expect(fetchMock.mock.calls.some(([input]) => String(input).includes('/api/practice/next'))).toBe(false);
  });

  it('shows eight distinct practice method cards below the topic dropdown and no start or next button', async () => {
    vi.stubGlobal('fetch', createFetchMock());
    const topicPicker = await openPractice();
    expect(topicPicker).toBeInTheDocument();

    const optionNames = ['Visual models', 'Guided learning', 'Independent practice', 'Find the mistake', 'Puzzle challenge', 'Real-world problems', 'Solve it two ways', 'Mastery quiz'];
    for (const name of optionNames) {
      const card = screen.getByRole('button', { name: new RegExp(`^${name}`, 'i') });
      expect(card).toBeInTheDocument();
    }
    expect(screen.getByText(/build a picture of the quantities/i)).toBeInTheDocument();
    expect(screen.getByText(/longer set across the selected topic/i)).toBeInTheDocument();
    expect(screen.getByText(/sequence of small prompts/i)).toBeInTheDocument();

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
    fireEvent.click(screen.getByRole('button', { name: /^Visual models/i }));

    expect(await screen.findByText('What is 2 + 3?')).toBeInTheDocument();
    const sentUrl = fetchMock.mock.calls
      .map((call) => String(call[0]))
      .find((url) => url.includes('/api/practice/next'));
    expect(sentUrl).toBeTruthy();
    const sentId = new URL(sentUrl!, 'https://example.test').searchParams.get('curriculumId');
    expect(new URL(sentUrl!, 'https://example.test').searchParams.get('method')).toBe('visual');
    expect(screen.getByText('Addition jump')).toBeInTheDocument();
    expect(sentId).not.toBeNull();
    expect(exactCurriculumIds).toContain(sentId);
    expect(screen.getByText('Question 1 of 3')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /start/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /next question/i })).not.toBeInTheDocument();
  });


  it('shows the second strategy before the answer in Solve it two ways', async () => {
    vi.stubGlobal('fetch', createFetchMock());
    await openPractice();
    fireEvent.click(screen.getByRole('button', { name: /^Solve it two ways/i }));

    expect(await screen.findByText('What is 2 + 3?')).toBeInTheDocument();
    expect(screen.getByText(/another way to solve it/i)).toBeInTheDocument();
    expect(screen.getByText(/use compensation/i)).toBeInTheDocument();
    expect(screen.queryByText('That is correct!')).not.toBeInTheDocument();
  });

  it('names the step and gives one small hint on a wrong answer without giving the answer away', async () => {
    vi.stubGlobal('fetch', createFetchMock());
    await openPractice();
    fireEvent.click(screen.getByRole('button', { name: /^Visual models/i }));
    expect(await screen.findByText('What is 2 + 3?')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: '4' } });
    fireEvent.click(screen.getByRole('button', { name: 'Check my answer' }));

    expect(await screen.findByText('Not quite.')).toBeInTheDocument();
    expect(screen.getByText(/Look at step 1 of 2/)).toBeInTheDocument();
    expect(screen.getByText('Add 2 and 3')).toBeInTheDocument();
    expect(screen.getByText(/Line up the digits by place value/)).toBeInTheDocument();
    // The answer and the worked steps stay hidden until the child tries again.
    expect(screen.queryByText('Correct answer: 5')).not.toBeInTheDocument();
    expect(screen.queryByText('The answer is 5.')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('shows the answer after the second try and then loads the next question by itself', async () => {
    vi.stubGlobal('fetch', createFetchMock());
    await openPractice();
    fireEvent.click(screen.getByRole('button', { name: /^Visual models/i }));
    expect(await screen.findByText('What is 2 + 3?')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: '4' } });
    fireEvent.click(screen.getByRole('button', { name: 'Check my answer' }));
    expect(await screen.findByText('Not quite.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(screen.getByText(/Step 1 of 2 is the one to check/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: '6' } });
    fireEvent.click(screen.getByRole('button', { name: 'Check my second try' }));

    expect(await screen.findByText('Correct answer: 5')).toBeInTheDocument();
    expect(screen.getAllByText('Add 2 and 3.').length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: /next question/i })).not.toBeInTheDocument();

    expect(await screen.findByText('What is 4 + 4?', {}, { timeout: 7000 })).toBeInTheDocument();
    expect(screen.getByText('Question 2 of 3')).toBeInTheDocument();
  }, 12000);

  it('holds the next question while the doubt box is open', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', createFetchMock());
    render(<PracticePage />);
    await flush();
    fireEvent.click(screen.getByRole('button', { name: 'Practice' }));
    await flush();
    fireEvent.click(screen.getByRole('button', { name: /^Visual models/i }));
    await flush();
    expect(screen.getByText('What is 2 + 3?')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: '5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Check my answer' }));
    await flush();
    expect(screen.getByText('That is correct!')).toBeInTheDocument();

    // A question being written must not be swapped away by the automatic next question.
    fireEvent.click(screen.getByRole('button', { name: /stuck on this question/i }));
    await flush();
    await advance(8000);
    expect(screen.getByText('What is 2 + 3?')).toBeInTheDocument();
    expect(screen.queryByText('What is 4 + 4?')).not.toBeInTheDocument();

    // Closing the box lets the next question load again.
    fireEvent.click(screen.getByRole('button', { name: /^cancel$/i }));
    await advance(5000);
    expect(screen.getByText('What is 4 + 4?')).toBeInTheDocument();
  });

  it('ends a session with a summary, then allows practise again and choosing another option', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', createFetchMock());
    render(<PracticePage />);
    await flush();
    fireEvent.click(screen.getByRole('button', { name: 'Practice' }));
    await flush();
    fireEvent.click(screen.getByRole('button', { name: /^Visual models/i }));
    await flush();
    expect(screen.getByText('What is 2 + 3?')).toBeInTheDocument();

    // Question 1: correct.
    fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: '5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Check my answer' }));
    await flush();
    expect(screen.getByText('That is correct!')).toBeInTheDocument();
    await advance(5000);

    // Question 2: wrong, then wrong again on the second try. The first answer
    // decides the score, so the summary still counts one wrong answer.
    expect(screen.getByText('What is 4 + 4?')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: '9' } });
    fireEvent.click(screen.getByRole('button', { name: 'Check my answer' }));
    await flush();
    expect(screen.getByText('Not quite.')).toBeInTheDocument();
    expect(screen.queryByText('Correct answer: 8')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: '10' } });
    fireEvent.click(screen.getByRole('button', { name: 'Check my second try' }));
    await flush();
    expect(screen.getByText('Correct answer: 8')).toBeInTheDocument();
    await advance(5000);

    // Question 3: correct.
    expect(screen.getByText('What is 6 + 1?')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: '7' } });
    fireEvent.click(screen.getByRole('button', { name: 'Check my answer' }));
    await flush();
    await advance(5000);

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
    expect(screen.getByRole('button', { name: /^Visual models/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Mastery quiz/i })).toBeInTheDocument();
  });

  it('keeps answer feedback visible long enough to read and exposes question progress accessibly', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', createFetchMock());
    render(<PracticePage />);
    await flush();
    fireEvent.click(screen.getByRole('button', { name: 'Practice' }));
    await flush();
    fireEvent.click(screen.getByRole('button', { name: /^Visual models/i }));
    await flush();

    const progress = screen.getByRole('progressbar', { name: 'Practice progress' });
    expect(progress).toHaveAttribute('aria-valuenow', '1');
    expect(progress).toHaveAttribute('aria-valuetext', 'Question 1 of 3');

    fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: '4' } });
    fireEvent.click(screen.getByRole('button', { name: 'Check my answer' }));
    await flush();

    expect(screen.getByRole('status')).toHaveTextContent('Not quite.');
    // A wrong first answer waits for the child: no timer moves the page on.
    await advance(60000);
    expect(screen.getByText('Not quite.')).toBeInTheDocument();
    expect(screen.getByText('What is 2 + 3?')).toBeInTheDocument();

    // After the second try the answer shows, and the next question follows.
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: '4' } });
    fireEvent.click(screen.getByRole('button', { name: 'Check my second try' }));
    await flush();
    expect(screen.getByText('Correct answer: 5')).toBeInTheDocument();
    await advance(5000);
    expect(screen.getByText('What is 4 + 4?')).toBeInTheDocument();
  });

  it('reveals guided working one step at a time before the learner answers', async () => {
    vi.stubGlobal('fetch', createFetchMock());
    await openPractice();
    fireEvent.click(screen.getByRole('button', { name: /^Guided learning/i }));

    expect(await screen.findByText('What is 2 + 3?')).toBeInTheDocument();
    expect(screen.getByText('Add 2 and 3.')).toBeInTheDocument();
    expect(screen.queryByText('The answer is 5.')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Show next step (2 of 2)' }));
    expect(screen.getByText('The answer is 5.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /show next step/i })).not.toBeInTheDocument();
    expect(screen.queryByText('That is correct!')).not.toBeInTheDocument();
  });

  it('shows the working after every answer in Guided learning', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', createFetchMock());
    render(<PracticePage />);
    await flush();
    fireEvent.click(screen.getByRole('button', { name: 'Practice' }));
    await flush();
    fireEvent.click(screen.getByRole('button', { name: /^Guided learning/i }));
    await flush();

    fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: '5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Check my answer' }));
    await flush();
    expect(screen.getByText('That is correct!')).toBeInTheDocument();
    expect(screen.getAllByText('Add 2 and 3.').length).toBeGreaterThan(0);
  });

  it('renders the eight student workspaces and opens the real student areas', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/api/me/profile')) return response({ profile: profileData });
      if (url.includes('/api/me/consent-status')) {
        return response({ active: true, linked: true, linkCode: null, scopes: ['all'] });
      }
      if (url.includes('/api/me/summary')) return response(summaryData);
      if (url.includes('/api/me/curriculum')) return response({ rows: p6 });
      if (url.includes('/api/world/wallet')) {
        return response({ balance: 0, lifetimeEarned: 0, lifetimeSpent: 0, history: [] });
      }
      if (url.includes('/api/world/stories')) {
        return response({ chapters: [], wallet: { balance: 0, lifetimeEarned: 0, lifetimeSpent: 0 }, completedCount: 0, totalChapters: 0 });
      }
      return response({});
    });
    vi.stubGlobal('fetch', fetchMock);
    render(<PracticePage />);
    const navigation = await screen.findByRole('complementary', { name: 'Main navigation' });
    for (const name of ['Home', 'Levels & topics', 'Practice', 'Videos', 'Chill corner', 'Stories', 'Pet shop', 'Study circle']) {
      expect(within(navigation).getByRole('button', { name })).toBeInTheDocument();
    }
    fireEvent.click(within(navigation).getByRole('button', { name: 'Stories' }));
    expect(screen.getByRole('heading', { name: 'Stories' })).toBeInTheDocument();
    expect(screen.getByText(/chapter rewards and pet treats use the same wallet/i)).toBeInTheDocument();
    expect(screen.queryByText(/not connected yet/i)).not.toBeInTheDocument();
  });
});
