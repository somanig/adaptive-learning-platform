import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { User } from 'firebase/auth';
import { TutorHint } from '../src/components/TutorHint';

// TASK-050. The tutor entry on the practice screen. The real client module runs and
// only `fetch` is replaced, so the parsing of the reply and the refusal texts are
// exercised too.

const user = {
  uid: 'synthetic-student',
  displayName: 'Sample Learner',
  getIdToken: vi.fn().mockResolvedValue('synthetic-token'),
} as unknown as User;

function jsonResponse(data: unknown, ok = true) {
  return { ok, json: async () => data } as Response;
}

type Call = { url: string; body: unknown };

function stubFetch(handlers: { status?: () => Response; ask?: () => Response }): Call[] {
  const calls: Call[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      calls.push({ url, body: init?.body ? JSON.parse(String(init.body)) : null });
      if (url.includes('/api/tutor/status')) {
        return (handlers.status ?? (() => jsonResponse({ enabled: true, consent: true, available: true, reason: 'ready' })))();
      }
      if (url.includes('/api/tutor/ask')) {
        return (handlers.ask ?? (() => jsonResponse({ status: 'delivered', text: 'Look at the first step again.', intent: 'hint', hintLevel: 1 })))();
      }
      return jsonResponse({ error: 'Not found.' }, false);
    }),
  );
  return calls;
}

describe('tutor entry on the practice screen', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows nothing while the tutor status is unknown', async () => {
    stubFetch({ status: () => jsonResponse({ error: 'Not found.' }, false) });
    const { container } = render(<TutorHint user={user} attemptId="attempt-1" />);
    await waitFor(() => expect(container.textContent).toBe(''));
    expect(screen.queryByRole('button', { name: /ask the tutor/i })).not.toBeInTheDocument();
  });

  it('says the tutor is off when the flag is off', async () => {
    stubFetch({ status: () => jsonResponse({ enabled: false, consent: true, available: false, reason: 'off' }) });
    render(<TutorHint user={user} attemptId="attempt-1" />);
    expect(await screen.findByText(/not switched on yet/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /ask the tutor/i })).not.toBeInTheDocument();
  });

  it('says a parent is needed when the tutor scope is not granted', async () => {
    stubFetch({ status: () => jsonResponse({ enabled: true, consent: false, available: false, reason: 'no_consent' }) });
    render(<TutorHint user={user} attemptId="attempt-1" />);
    expect(await screen.findByText(/a parent needs to allow tutor hints/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /ask the tutor/i })).not.toBeInTheDocument();
  });

  it('asks the tutor for one hint and shows it in a live region', async () => {
    const calls = stubFetch({});
    render(<TutorHint user={user} attemptId="attempt-1" />);

    const button = await screen.findByRole('button', { name: /ask the tutor/i });
    fireEvent.change(screen.getByLabelText(/ask the tutor for one more hint/i), {
      target: { value: 'I do not understand the first step' },
    });
    fireEvent.click(button);

    expect(await screen.findByText('Look at the first step again.')).toBeInTheDocument();
    const ask = calls.find((call) => call.url.includes('/api/tutor/ask'));
    expect(ask?.body).toEqual({
      attemptId: 'attempt-1',
      intent: 'hint',
      hintLevel: 1,
      learnerMessage: 'I do not understand the first step',
    });
    // The child's name and email are not part of what the browser sends.
    const sent = JSON.stringify(ask?.body ?? {});
    expect(sent).not.toMatch(/@/);
    expect(sent).not.toMatch(/Sample Learner/);
  });

  it('shows the safe refusal when the tutor refuses the call', async () => {
    stubFetch({
      ask: () => jsonResponse({ status: 'refused_flag_off', text: 'The tutor is not switched on right now.', intent: 'hint', hintLevel: 1 }),
    });
    render(<TutorHint user={user} attemptId="attempt-1" />);
    fireEvent.click(await screen.findByRole('button', { name: /ask the tutor/i }));
    expect(await screen.findByText('The tutor is not switched on right now.')).toBeInTheDocument();
  });

  it('shows the parent note when consent was withdrawn before the call', async () => {
    stubFetch({
      ask: () => jsonResponse({ error: 'A parent needs to allow tutor hints before they can be used.', code: 'TUTOR_CONSENT_REQUIRED' }, false),
    });
    render(<TutorHint user={user} attemptId="attempt-1" />);
    fireEvent.click(await screen.findByRole('button', { name: /ask the tutor/i }));
    expect(await screen.findByText(/a parent needs to allow tutor hints/i)).toBeInTheDocument();
  });

  it('keeps the hint above when the tutor cannot be reached', async () => {
    stubFetch({ ask: () => jsonResponse({ error: 'Server error.' }, false) });
    render(<TutorHint user={user} attemptId="attempt-1" />);
    fireEvent.click(await screen.findByRole('button', { name: /ask the tutor/i }));
    expect(await screen.findByText('Server error.')).toBeInTheDocument();
  });
});
