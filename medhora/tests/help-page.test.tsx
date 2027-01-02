import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { Auth } from 'firebase/auth';
import App from '../src/App';
import { getFirebaseAuth } from '../src/lib/firebase';
import { helpPageFor, type Workspace } from '../../api/shared/help';
import StudentAppShell from '../src/components/StudentAppShell';
import HelpContent from '../src/components/HelpContent';

// TASK-083. The help page is read through the app, so these tests open the real
// route and let the screen fetch its own text. Only the network is stubbed.

vi.mock('firebase/auth', () => ({ onAuthStateChanged: vi.fn() }));
vi.mock('../src/lib/firebase', () => ({
  getFirebaseAuth: vi.fn(),
  signInWithGoogle: vi.fn(),
  signOutMedhora: vi.fn(),
}));

function helpResponse(workspace: Workspace, supportEmail?: string) {
  const page = helpPageFor(workspace, { supportEmail });
  if (!page) throw new Error(`no help page for ${workspace}`);
  return { ok: true, status: 200, json: async () => page };
}

function stubHelp(workspace: Workspace = 'student', supportEmail?: string) {
  const fetchMock = vi.fn(async (_input: RequestInfo | URL) => helpResponse(workspace, supportEmail) as unknown as Response);
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function open(path: string, search = '') {
  window.history.pushState({}, '', `${path}${search}`);
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getFirebaseAuth).mockResolvedValue({} as Auth);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('the help page', () => {
  it('shows the page, the common questions and how to get support', async () => {
    stubHelp('student');
    open('/help');
    render(<App />);

    expect(screen.getByRole('heading', { level: 1, name: /help, questions and support/i })).toBeInTheDocument();
    const faq = await screen.findByRole('heading', { level: 2, name: /questions people often ask/i });
    expect(faq).toBeInTheDocument();

    const answers = screen.getByRole('heading', { level: 2, name: /questions people often ask/i }).closest('section')!;
    expect(within(answers).getByText('What if an answer is wrong?')).toBeInTheDocument();
    expect(within(answers).getByText(/one small hint and a chance to try again/i)).toBeInTheDocument();

    expect(screen.getByRole('heading', { level: 2, name: /send a message to support/i })).toBeInTheDocument();
    expect(screen.getByText(/support starts with a grown-up/i)).toBeInTheDocument();
  });

  it('reads the workspace named in the address', async () => {
    const fetchMock = stubHelp('parent');
    open('/help', '?workspace=parent');
    render(<App />);

    expect(await screen.findByText('How do I add my child?')).toBeInTheDocument();
    expect(screen.queryByText('What if an answer is wrong?')).not.toBeInTheDocument();
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain('workspace=parent');
  });

  it('keeps the shared questions when a workspace has none of its own', async () => {
    stubHelp('admin');
    open('/help', '?workspace=admin');
    render(<App />);
    expect(await screen.findByText('How do I change what someone can do?')).toBeInTheDocument();
    expect(screen.getByText('Why can I not open a topic yet?')).toBeInTheDocument();
  });

  it('falls back to the learner answers for an unknown workspace', async () => {
    const fetchMock = stubHelp('student');
    open('/help', '?workspace=nonsense');
    render(<App />);
    expect(await screen.findByText('What if an answer is wrong?')).toBeInTheDocument();
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain('workspace=student');
  });

  it('puts the reader on the section the address asked for', async () => {
    stubHelp('student');
    open('/help/faq');
    render(<App />);
    await waitFor(() => {
      expect(document.activeElement?.id).toBe('help-faq');
    });
  });

  it('says it is loading before the text arrives', async () => {
    let release: (value: unknown) => void = () => {};
    const pending = new Promise((resolve) => { release = resolve; });
    vi.stubGlobal('fetch', vi.fn((_input: RequestInfo | URL) => pending));
    open('/help');
    render(<App />);
    expect(screen.getByRole('status')).toHaveTextContent(/loading the help page/i);
    release(helpResponse('student'));
    expect(await screen.findByText('What if an answer is wrong?')).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('offers a retry when the page cannot be read', async () => {
    const fetchMock = vi.fn<(input: RequestInfo | URL) => Promise<Response>>()
      .mockRejectedValueOnce(new Error('The help page could not be loaded.'))
      .mockResolvedValueOnce(helpResponse('student') as unknown as Response);
    vi.stubGlobal('fetch', fetchMock);
    open('/help');
    render(<App />);

    expect(await screen.findByRole('alert')).toHaveTextContent(/could not be loaded/i);
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(await screen.findByText('What if an answer is wrong?')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('shows the support mailbox when the team has set one', async () => {
    stubHelp('parent', 'team@example.school');
    open('/help/support', '?workspace=parent');
    render(<App />);
    const mail = await screen.findByRole('link', { name: /email support/i });
    expect(mail).toHaveAttribute('href', 'mailto:team@example.school');
  });

  it('keeps internal words and account details off the screen', async () => {
    stubHelp('student');
    open('/help');
    const { container } = render(<App />);
    await screen.findByText('What if an answer is wrong?');
    const text = container.textContent ?? '';
    for (const blocked of [/objective_id/i, /mastery/i, /\bjson\b/i, /TASK-/, /\buid\b/i]) {
      expect(text).not.toMatch(blocked);
    }
  });

  it('links to the privacy notice and the terms, like every other page', async () => {
    stubHelp('student');
    open('/help');
    render(<App />);
    await screen.findByText('What if an answer is wrong?');
    expect(screen.getByRole('link', { name: /privacy notice/i })).toHaveAttribute('href', '/privacy');
    expect(screen.getByRole('link', { name: /terms of use/i })).toHaveAttribute('href', '/terms');
  });
});

describe('the help link in a workspace', () => {
  it('sits in the learner menu, so a practice session is kept', async () => {
    stubHelp('student');
    render(
      <StudentAppShell
        user={{ displayName: 'Sample Learner', uid: 'synthetic-student', getIdToken: vi.fn() } as never}
        profile={{ persona: 'student', fullName: 'Sample Learner', age: 11, primaryLevel: 6, mathsPathway: 'standard', practiseAsStudent: true }}
        topicRows={[]}
        curriculumId="none"
        onTopicChange={() => {}}
        summary={null}
        summaryError=""
        summaryLoading={false}
        onEditProfile={() => {}}
        onSignOut={() => {}}
        practiceContent={<p>Practice stays put.</p>}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /help/i }));
    expect(await screen.findByText('What if an answer is wrong?')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: /help and questions/i })).toBeInTheDocument();
  });

  it('renders the support steps for the workspace it is given', async () => {
    stubHelp('reviewer');
    render(<HelpContent workspace="reviewer" />);
    expect(await screen.findByText(/a topic releases only after its required checks/i)).toBeInTheDocument();
  });
});
