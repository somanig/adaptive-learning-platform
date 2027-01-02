import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { onAuthStateChanged, type Auth, type User } from 'firebase/auth';
import { getFirebaseAuth } from '../src/lib/firebase';
import { medhoraRequest } from '../src/lib/api';
import ReviewerPage from '../src/pages/ReviewerPage';

vi.mock('firebase/auth', () => ({ onAuthStateChanged: vi.fn() }));
vi.mock('../src/lib/firebase', () => ({
  getFirebaseAuth: vi.fn(),
  signInWithGoogle: vi.fn(),
  signOutMedhora: vi.fn(),
}));
vi.mock('../src/lib/api', () => ({ medhoraRequest: vi.fn() }));

const reviewer = { email: 'synthetic-reviewer' } as User;
const topics = [{
  id: 'topic-a', title: 'Synthetic Topic', pathway: 'P6 Standard', questionCount: 1, released: false,
  gate: { topicId: 'topic-a', canRelease: false, reasons: ['Question "q-1" has no sign-off.'], questionCount: 1, approvedCount: 0, released: false },
}];
const queue = {
  topic: { id: 'topic-a', title: 'Synthetic Topic', digest: 'v1', released: false },
  gate: { topicId: 'topic-a', canRelease: false, reasons: ['Question "q-1" has no sign-off.'], questionCount: 1, approvedCount: 0, released: false },
  summary: { total: 1, approved: 0, rejected: 0, missing: 1 },
  questions: [{
    id: 'q-1', ordinal: 0, purpose: 'guided_practice', text: 'Synthetic prompt?', answer: '42',
    dimensions: ['curriculum', 'mathematics', 'hintSafety'],
    checks: [{ code: 'valid_answer', label: 'Answer is valid', passed: true, message: 'Passes.' }],
    contentHash: 'synthetic-hash', reviewPass: 1, signoff: null, flags: [], flagReasons: [],
  }],
};
const reviewPage = {
  question: { questionId: 'q-1', prompt: 'Synthetic prompt?', answer: '42', workedSolution: 'Synthetic solution.', hintLadder: { L0: 'Hint' }, options: [] },
  objective: { title: 'Synthetic Topic' },
  digest: 'v1', total: 1, released: false, decisions: [],
};
const reports = {
  reports: [{
    itemId: 'gen-report-1', objectiveId: 'objective-1', templateId: 'number-algebra',
    templateVersion: '1.0.0', parameters: { a: 2, b: 3, operation: 'multiply' }, servedCount: 4, flagged: true,
  }],
};
const reviewDoubts = {
  doubts: [{
    id: 'doubt-1', topic: 'topic-a', attemptId: 'attempt-1', questionText: 'Synthetic prompt?',
    message: 'Synthetic doubt from a child.', hint: 'Synthetic hint.', hintSource: 'fallback',
    safetyFlag: false, status: 'open', reply: null, actorRef: 'AB12CD34',
    createdAt: '2027-01-02T08:00:00.000Z', updatedAt: '2027-01-02T08:00:00.000Z',
  }],
};
const samples = {
  samples: [{
    itemId: 'gen-sample-1', objectiveId: 'objective-1', templateId: 'number-algebra',
    templateVersion: '1.0.0', parameters: { a: 5, b: 6, operation: 'divide' }, servedCount: 7, flagged: false,
  }],
};

describe('MEDHORA reviewer workspace screen', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getFirebaseAuth).mockResolvedValue({} as Auth);
    vi.mocked(onAuthStateChanged).mockImplementation((_auth, callback) => {
      if (typeof callback === 'function') (callback as (user: User | null) => void)(reviewer);
      return vi.fn();
    });
    vi.mocked(medhoraRequest).mockImplementation(async (_user, path) => {
      if (path === '/api/me') return { uid: 'reviewer-1', role: 'reviewer' } as never;
      if (path === '/api/release-gates') return { topics } as never;
      if (path === '/api/signoff-queue/topic-a') return queue as never;
      if (path === '/api/review/topic-a?ordinal=0') return reviewPage as never;
      if (path === '/api/review-reports?limit=20') return reports as never;
      if (path === '/api/review-samples?limit=10') return samples as never;
      if (path === '/api/review-doubts') return reviewDoubts as never;
      return {} as never;
    });
  });

  it('links the reviewer to the help page for their workspace', async () => {
    render(<ReviewerPage />);
    expect(await screen.findByRole('link', { name: 'Help' })).toHaveAttribute('href', '/help?workspace=reviewer');
  });

  it('shows the gate list, per-question pass/fail and reviewer queue', async () => {
    render(<ReviewerPage />);
    expect(await screen.findByRole('heading', { name: 'Review and release workspace' })).toBeInTheDocument();
    expect(await screen.findByText('Content sign-off and release gate')).toBeInTheDocument();
    expect(await screen.findByText('Reviewer queue and review decisions')).toBeInTheDocument();
    expect(await screen.findByText('Reported questions')).toBeInTheDocument();
    expect(await screen.findByText('Sample served generated questions')).toBeInTheDocument();
    expect(await screen.findByText('Synthetic doubt from a child.')).toBeInTheDocument();
    expect(await screen.findByText('Child ref AB12CD34')).toBeInTheDocument();
    expect(await screen.findByText('gen-report-1')).toBeInTheDocument();
    expect(await screen.findByText('gen-sample-1')).toBeInTheDocument();
    expect(await screen.findByText(/PASS · Answer is valid/i)).toBeInTheDocument();
    expect(await screen.findByText('42')).toBeInTheDocument();
  });

  it('shows the likely problem for a flagged question at the top of the queue', async () => {
    vi.mocked(medhoraRequest).mockImplementation(async (_user, path) => {
      if (path === '/api/me') return { uid: 'reviewer-1', role: 'reviewer' } as never;
      if (path === '/api/release-gates') return { topics } as never;
      if (path === '/api/signoff-queue/topic-a') {
        return {
          ...queue,
          questions: [{
            ...queue.questions[0],
            flags: ['hint_leak'],
            flagReasons: ['Hint L1 gives the answer away ("42").'],
          }],
        } as never;
      }
      if (path === '/api/review/topic-a?ordinal=0') return reviewPage as never;
      return {} as never;
    });

    render(<ReviewerPage />);

    expect(await screen.findByRole('button', { name: /1\. Needs sign-off · flagged/ })).toBeInTheDocument();
    expect(await screen.findByText('Likely problems')).toBeInTheDocument();
    expect(await screen.findByText(/Hint L1 gives the answer away/)).toBeInTheDocument();
  });

  it('shows what is signed off and what is still remaining for the selected topic', async () => {
    render(<ReviewerPage />);
    expect(await screen.findByText('Not ready yet')).toBeInTheDocument();
    expect(await screen.findByText('Signed off: 0 of 1')).toBeInTheDocument();
    expect(await screen.findByText('Still to sign off: 1 · Rejected: 0')).toBeInTheDocument();
    expect(await screen.findByText(/Synthetic Topic · Not ready · 0 of 1 signed off/)).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: '1. Needs sign-off' })).toBeInTheDocument();
  });
});
