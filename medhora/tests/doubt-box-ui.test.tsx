import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { User } from 'firebase/auth';
import { medhoraRequest } from '../src/lib/api';
import DoubtBox from '../src/components/DoubtBox';
import DoubtsInbox from '../src/components/DoubtsInbox';
import { SAFE_FALLBACK_HINTS } from '../../api/tutor/hints';

vi.mock('../src/lib/api', () => ({ medhoraRequest: vi.fn() }));

// TASK-076. The two screens of the doubt box: the child's box and the reviewer
// inbox. The API is replaced, everything else (copy, states, button rules) is real.

const user = { email: 'synthetic-child', getIdToken: vi.fn() } as unknown as User;

function doubt(overrides: Record<string, unknown> = {}) {
  return {
    id: 'doubt-1',
    topic: 'fractions',
    attemptId: 'attempt-1',
    questionText: 'What is 2 + 3?',
    message: 'I do not understand the second step.',
    hint: SAFE_FALLBACK_HINTS[0],
    hintSource: 'fallback',
    safetyFlag: false,
    status: 'open',
    reply: null,
    createdAt: '2027-01-02T08:00:00.000Z',
    updatedAt: '2027-01-02T08:00:00.000Z',
    ...overrides,
  };
}

function mockApi(handlers: {
  list?: () => Promise<unknown>;
  create?: (body: Record<string, unknown>) => Promise<unknown>;
  reply?: (path: string, body: Record<string, unknown>) => Promise<unknown>;
}) {
  vi.mocked(medhoraRequest).mockImplementation(async (_user, path, init) => {
    const method = init?.method ?? 'GET';
    const body = init?.body ? JSON.parse(String(init.body)) as Record<string, unknown> : {};
    if (path === '/api/me/doubts' && method === 'GET') return (handlers.list ?? (async () => ({ doubts: [] })))();
    if (path === '/api/me/doubts' && method === 'POST') {
      return (handlers.create ?? (async () => ({ doubt: doubt(), duplicate: false })))(body);
    }
    if (String(path).startsWith('/api/review-doubts') && method === 'GET') {
      return (handlers.list ?? (async () => ({ doubts: [] })))();
    }
    if (String(path).startsWith('/api/review-doubts/') && method === 'POST') {
      return (handlers.reply ?? (async () => ({ doubt: doubt({ status: 'answered' }) })))(String(path), body);
    }
    throw new Error(`Unexpected request ${method} ${path}`);
  });
}

async function openBox() {
  fireEvent.click(screen.getByRole('button', { name: /stuck on this question/i }));
}

describe('MEDHORA student doubt box', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('starts closed, offers the choice and sends nothing', async () => {
    mockApi({});
    render(<DoubtBox user={user} topic="fractions" attemptId="attempt-1" questionText="What is 2 + 3?" />);
    expect(screen.getByRole('button', { name: /stuck on this question/i })).toBeInTheDocument();
    expect(screen.getByText(/asking is up to you/i)).toBeInTheDocument();
    expect(medhoraRequest).not.toHaveBeenCalled();
    expect(screen.queryByLabelText(/what is confusing/i)).not.toBeInTheDocument();
  });

  it('sends the doubt and shows the safe hint without leaving the screen', async () => {
    const created = doubt();
    mockApi({ create: async () => ({ doubt: created, duplicate: false }) });
    render(<DoubtBox user={user} topic="fractions" attemptId="attempt-1" questionText="What is 2 + 3?" />);

    await openBox();
    fireEvent.change(screen.getByLabelText(/what is confusing/i), { target: { value: 'I do not understand the second step.' } });
    fireEvent.click(screen.getByRole('button', { name: /send my question/i }));

    const result = await screen.findByText(/here is a hint while you wait/i);
    expect(result).toBeInTheDocument();
    expect(screen.getByText(SAFE_FALLBACK_HINTS[0])).toBeInTheDocument();
    expect(screen.getByText(/your question is with a teacher/i)).toBeInTheDocument();

    const createCall = vi.mocked(medhoraRequest).mock.calls.find(([, path, init]) => path === '/api/me/doubts' && init?.method === 'POST');
    const sent = JSON.parse(String(createCall?.[2]?.body)) as Record<string, unknown>;
    expect(sent).toMatchObject({
      topic: 'fractions',
      attemptId: 'attempt-1',
      questionText: 'What is 2 + 3?',
      message: 'I do not understand the second step.',
    });
    expect(typeof sent.requestId).toBe('string');
    expect(String(sent.requestId)).not.toBe('');
  });

  it('keeps the send button off until the child has written something', async () => {
    mockApi({});
    render(<DoubtBox user={user} topic="fractions" attemptId="attempt-1" questionText="What is 2 + 3?" />);
    await openBox();
    const send = screen.getByRole('button', { name: /send my question/i });
    expect(send).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/what is confusing/i), { target: { value: 'why' } });
    expect(send).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/what is confusing/i), { target: { value: 'why this step?' } });
    expect(send).toBeEnabled();
  });

  it('cancels without sending anything', async () => {
    mockApi({});
    const onOpenChange = vi.fn();
    render(
      <DoubtBox user={user} topic="fractions" attemptId="attempt-1" questionText="What is 2 + 3?" onOpenChange={onOpenChange} />,
    );
    await openBox();
    fireEvent.change(screen.getByLabelText(/what is confusing/i), { target: { value: 'Something I typed.' } });
    fireEvent.click(screen.getByRole('button', { name: /^cancel$/i }));

    expect(screen.queryByLabelText(/what is confusing/i)).not.toBeInTheDocument();
    const posts = vi.mocked(medhoraRequest).mock.calls.filter(([, , init]) => init?.method === 'POST');
    expect(posts).toHaveLength(0);
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('shows the calm trusted-adult message for a safety doubt', async () => {
    mockApi({
      create: async () => ({
        doubt: doubt({
          safetyFlag: true,
          hintSource: 'safety',
          hint: 'It sounds like you might be going through a hard time. Please talk to a trusted adult.',
        }),
      }),
    });
    render(<DoubtBox user={user} topic="fractions" attemptId="attempt-1" questionText="What is 2 + 3?" />);
    await openBox();
    fireEvent.change(screen.getByLabelText(/what is confusing/i), { target: { value: 'I am scared at home' } });
    fireEvent.click(screen.getByRole('button', { name: /send my question/i }));

    expect(await screen.findByText(/talk to a grown-up you trust/i)).toBeInTheDocument();
    expect(screen.getByText(/please talk to a trusted adult/i)).toBeInTheDocument();
    expect(screen.queryByText(/with a teacher/i)).not.toBeInTheDocument();
  });

  it('shows the error and lets the child try again', async () => {
    let attempt = 0;
    mockApi({
      create: async () => {
        attempt += 1;
        if (attempt === 1) throw new Error('Your question could not be sent.');
        return { doubt: doubt(), duplicate: false };
      },
    });
    render(<DoubtBox user={user} topic="fractions" attemptId="attempt-1" questionText="What is 2 + 3?" />);
    await openBox();
    fireEvent.change(screen.getByLabelText(/what is confusing/i), { target: { value: 'I do not understand the second step.' } });
    fireEvent.click(screen.getByRole('button', { name: /send my question/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Your question could not be sent.');
    expect(screen.getByLabelText(/what is confusing/i)).toHaveValue('I do not understand the second step.');

    fireEvent.click(screen.getByRole('button', { name: /send my question/i }));
    expect(await screen.findByText(/here is a hint while you wait/i)).toBeInTheDocument();
    expect(attempt).toBe(2);
  });

  it('sends one request while the first one is in flight', async () => {
    let resolve: (value: unknown) => void = () => {};
    mockApi({ create: () => new Promise((done) => { resolve = done; }) });
    render(<DoubtBox user={user} topic="fractions" attemptId="attempt-1" questionText="What is 2 + 3?" />);
    await openBox();
    fireEvent.change(screen.getByLabelText(/what is confusing/i), { target: { value: 'I do not understand the second step.' } });
    fireEvent.click(screen.getByRole('button', { name: /send my question/i }));

    const busy = await screen.findByRole('button', { name: /sending/i });
    expect(busy).toBeDisabled();
    fireEvent.click(busy);
    resolve({ doubt: doubt(), duplicate: false });
    await screen.findByText(/here is a hint while you wait/i);

    const posts = vi.mocked(medhoraRequest).mock.calls.filter(([, path, init]) => path === '/api/me/doubts' && init?.method === 'POST');
    expect(posts).toHaveLength(1);
  });

  it('lists the child’s own questions with a teacher reply', async () => {
    mockApi({
      list: async () => ({
        doubts: [
          doubt({ id: 'doubt-2', status: 'answered', reply: 'Look at the first step again.' }),
          doubt({ id: 'doubt-1' }),
        ],
      }),
    });
    render(<DoubtBox user={user} topic="fractions" attemptId="attempt-1" questionText="What is 2 + 3?" />);
    await openBox();

    expect(await screen.findByText('Look at the first step again.')).toBeInTheDocument();
    expect(screen.getByText(/a teacher replied/i)).toBeInTheDocument();
    expect(screen.getByText(/waiting for a teacher/i)).toBeInTheDocument();
  });

  it('says so when the child has not asked anything yet', async () => {
    mockApi({ list: async () => ({ doubts: [] }) });
    render(<DoubtBox user={user} topic="fractions" attemptId="attempt-1" questionText="What is 2 + 3?" />);
    await openBox();
    expect(await screen.findByText(/you have not asked anything yet/i)).toBeInTheDocument();
  });
});

describe('MEDHORA reviewer doubt inbox', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('lists open doubts with the child reference and the safety flag', async () => {
    mockApi({
      list: async () => ({
        doubts: [
          doubt({ id: 'doubt-safety', actorRef: 'AAAA1111', safetyFlag: true, message: 'I am scared at home' }),
          doubt({ id: 'doubt-plain', actorRef: 'BBBB2222' }),
        ],
      }),
    });
    render(<DoubtsInbox user={user} />);

    expect(await screen.findByText('I am scared at home')).toBeInTheDocument();
    expect(screen.getByText('Child ref AAAA1111')).toBeInTheDocument();
    expect(screen.getByText('Child ref BBBB2222')).toBeInTheDocument();
    expect(screen.getByText(/safety — check this first/i)).toBeInTheDocument();
    expect(screen.getAllByText(/hint already given/i)).toHaveLength(2);
  });

  it('shows an empty state when nothing is waiting', async () => {
    mockApi({ list: async () => ({ doubts: [] }) });
    render(<DoubtsInbox user={user} />);
    expect(await screen.findByText(/no open questions/i)).toBeInTheDocument();
  });

  it('sends a reply and removes the doubt from the queue', async () => {
    mockApi({
      list: async () => ({ doubts: [doubt({ id: 'doubt-1', actorRef: 'AAAA1111' })] }),
      reply: async () => ({ doubt: doubt({ status: 'answered' }) }),
    });
    render(<DoubtsInbox user={user} />);

    fireEvent.change(await screen.findByLabelText(/your reply/i), { target: { value: 'Start with the first step.' } });
    fireEvent.click(screen.getByRole('button', { name: /send reply/i }));

    expect(await screen.findByText(/reply sent to the child/i)).toBeInTheDocument();
    expect(screen.queryByText('Child ref AAAA1111')).not.toBeInTheDocument();
    const replyCall = vi.mocked(medhoraRequest).mock.calls.find(([, path]) => path === '/api/review-doubts/doubt-1');
    expect(JSON.parse(String(replyCall?.[2]?.body))).toEqual({ reply: 'Start with the first step.' });
  });

  it('asks for a reply before it saves nothing', async () => {
    mockApi({ list: async () => ({ doubts: [doubt({ actorRef: 'AAAA1111' })] }) });
    render(<DoubtsInbox user={user} />);

    fireEvent.click(await screen.findByRole('button', { name: /send reply/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/write a reply/i);
    const posts = vi.mocked(medhoraRequest).mock.calls.filter(([, , init]) => init?.method === 'POST');
    expect(posts).toHaveLength(0);
  });

  it('closes a doubt without a reply', async () => {
    mockApi({
      list: async () => ({ doubts: [doubt({ actorRef: 'AAAA1111' })] }),
      reply: async () => ({ doubt: doubt({ status: 'closed' }) }),
    });
    render(<DoubtsInbox user={user} />);

    fireEvent.click(await screen.findByRole('button', { name: /close without a reply/i }));
    expect(await screen.findByText(/question closed for the child/i)).toBeInTheDocument();
    const replyCall = vi.mocked(medhoraRequest).mock.calls.find(([, path]) => path === '/api/review-doubts/doubt-1');
    expect(JSON.parse(String(replyCall?.[2]?.body))).toEqual({ close: true });
  });

  it('keeps the doubt in the list when the reply is refused', async () => {
    mockApi({
      list: async () => ({ doubts: [doubt({ id: 'doubt-1', actorRef: 'AAAA1111' })] }),
      reply: async () => { throw new Error('This question has already been answered.'); },
    });
    render(<DoubtsInbox user={user} />);

    fireEvent.change(await screen.findByLabelText(/your reply/i), { target: { value: 'Start with the first step.' } });
    fireEvent.click(screen.getByRole('button', { name: /send reply/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('This question has already been answered.');
    expect(screen.getByText('Child ref AAAA1111')).toBeInTheDocument();
  });

  it('shows an error when the queue cannot be loaded', async () => {
    mockApi({ list: async () => { throw new Error('Reviewer access required.'); } });
    render(<DoubtsInbox user={user} />);
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Reviewer access required.'));
  });
});
