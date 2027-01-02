import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { User } from 'firebase/auth';
import { GuardianDashboard } from '../src/components/GuardianDashboard';

const guardian = {
  uid: 'synthetic-guardian-1',
  getIdToken: vi.fn().mockResolvedValue('synthetic-token'),
} as unknown as User;

function json(data: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => data,
  } as Response;
}

/**
 * A stand-in for the guardian routes. It keeps the board state between calls so
 * the tests check the screen reads what the server saved, not a local guess.
 */
function guardianServer(options: { consentActive?: boolean; consentError?: string } = {}) {
  const state = {
    consentActive: options.consentActive ?? true,
    sharing: false,
    hasNickname: false,
    calls: [] as { url: string; body: Record<string, unknown> }[],
  };

  const handler = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const body = init?.body ? JSON.parse(String(init.body)) as Record<string, unknown> : {};
    if (url.endsWith('/api/guardian/children')) {
      return json({
        children: [{
          learnerId: 'synthetic-child-1',
          fullName: 'Synthetic Child',
          primaryLevel: 4,
          mathsPathway: null,
          consentActive: state.consentActive,
          scopes: state.consentActive ? ['practice'] : [],
          leaderboard: { sharing: state.sharing, hasNickname: state.hasNickname },
          linkedAt: '2027-01-01T09:00:00Z',
        }],
      });
    }
    if (url.endsWith('/api/guardian/leaderboard')) {
      state.calls.push({ url, body });
      if (!state.consentActive) return json({ error: 'A linked learner with consented access is needed for this.' }, 403);
      state.sharing = body.share === true;
      return json({ ok: true });
    }
    return json({});
  });

  return { handler, state };
}

beforeEach(() => {
  vi.restoreAllMocks();
});

describe('a parent and the class streak board', () => {
  it('switches sharing on and off for a linked child', async () => {
    const server = guardianServer();
    vi.stubGlobal('fetch', server.handler);
    render(<GuardianDashboard user={guardian} onSignOut={vi.fn()} />);

    expect(await screen.findByText('Sharing is off')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Share on the board' }));

    expect(await screen.findByRole('status')).toHaveTextContent(/sharing is on for the class streak board/i);
    expect(server.state.calls[0]!.body).toEqual({ learnerId: 'synthetic-child-1', share: true });
    expect(await screen.findByText('Sharing is on')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /stop sharing on the board/i }));
    await waitFor(() => expect(server.state.calls[1]!.body).toEqual({ learnerId: 'synthetic-child-1', share: false }));
    expect(await screen.findByText('Sharing is off')).toBeInTheDocument();
  });

  it('says the child appears once they pick a nickname, then as that nickname', async () => {
    const server = guardianServer();
    vi.stubGlobal('fetch', server.handler);
    render(<GuardianDashboard user={guardian} onSignOut={vi.fn()} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Share on the board' }));
    expect(await screen.findByText(/appears once they pick a nickname on their own screen/i)).toBeInTheDocument();

    server.state.hasNickname = true;
    fireEvent.click(screen.getByRole('button', { name: /stop sharing on the board/i }));
    expect(await screen.findByText(/your child is not on the class streak board/i)).toBeInTheDocument();
  });

  it('refuses to switch sharing on while practice is paused, and says why', async () => {
    const server = guardianServer({ consentActive: false });
    vi.stubGlobal('fetch', server.handler);
    render(<GuardianDashboard user={guardian} onSignOut={vi.fn()} />);

    const button = await screen.findByRole('button', { name: 'Share on the board' });
    expect(button).toBeDisabled();
    expect(screen.getByText(/practice is paused, so sharing cannot be turned on yet/i)).toBeInTheDocument();
    expect(server.state.calls).toHaveLength(0);
  });

  it('shows the reason from the server when sharing is refused', async () => {
    const server = guardianServer();
    vi.stubGlobal('fetch', server.handler);
    render(<GuardianDashboard user={guardian} onSignOut={vi.fn()} />);

    const button = await screen.findByRole('button', { name: 'Share on the board' });
    server.state.consentActive = false;
    fireEvent.click(button);

    expect(await screen.findByRole('alert')).toHaveTextContent(/linked learner with consented access is needed/i);
    expect(server.state.sharing).toBe(false);
  });

  it('tells a parent what the board shows and what it never shows', async () => {
    const server = guardianServer();
    vi.stubGlobal('fetch', server.handler);
    render(<GuardianDashboard user={guardian} onSignOut={vi.fn()} />);

    const button = await screen.findByRole('button', { name: 'Share on the board' });
    const panel = button.closest('.guardian-board') as HTMLElement;
    expect(panel.textContent).toMatch(/nickname and their days in a row, and only to their own class/i);
    expect(panel.textContent).toMatch(/scores, marks, answers and anything you enter here never appear on it/i);
  });
});
