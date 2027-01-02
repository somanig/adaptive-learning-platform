import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { User } from 'firebase/auth';
import FriendsPanel from '../src/components/FriendsPanel';

// TASK-092. The screen a student uses to ask a classmate, answer an ask, and see
// who they are friends with. No chat box exists, and the panel says so.

const user = { getIdToken: vi.fn().mockResolvedValue('student-token') } as unknown as User;

const view = {
  classId: 'class-1',
  friends: [{ uid: 'peer-1', label: 'Comet' }],
  incoming: [{ id: 'req-in', label: 'Meteor' }],
  outgoing: [{ id: 'req-out', label: 'Nova' }],
  classmates: [{ uid: 'peer-2', label: 'A classmate' }],
  message: 'You can ask a classmate to be friends. They have to agree before it counts.',
};

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function jsonResponse(body: unknown, status = 200) {
  return { ok: status < 400, status, json: async () => body } as unknown as Response;
}

describe('the class friends panel', () => {
  it('shows friends, incoming asks, waiting asks and classmates', async () => {
    fetchMock.mockResolvedValue(jsonResponse(view));
    render(<FriendsPanel user={user} />);
    await waitFor(() => expect(screen.getByTestId('friend-peer-1')).toBeTruthy());
    expect(screen.getByTestId('friend-peer-1').textContent).toContain('Comet');
    expect(screen.getByTestId('friend-request-req-in').textContent).toContain('Meteor');
    expect(screen.getByTestId('friend-waiting-req-out').textContent).toContain('Nova');
    expect(screen.getByTestId('classmate-peer-2')).toBeTruthy();
  });

  it('asks a classmate and shows the new list from the server', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(view))
      .mockResolvedValueOnce(jsonResponse({ ok: true, status: 'pending', view: { ...view, classmates: [], outgoing: [...view.outgoing, { id: 'req-new', label: 'A classmate' }] } }));
    render(<FriendsPanel user={user} />);
    await waitFor(() => expect(screen.getByTestId('classmate-peer-2')).toBeTruthy());
    fireEvent.click(screen.getByTestId('classmate-peer-2').querySelector('button')!);
    await waitFor(() => expect(screen.getByTestId('friend-waiting-req-new')).toBeTruthy());
    const [url, init] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(url).toContain('/api/friends/request');
    expect(JSON.parse(String(init.body))).toEqual({ toUid: 'peer-2' });
    expect(screen.getByRole('status').textContent).toContain('Asked A classmate to be friends.');
  });

  it('accepts an ask', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(view))
      .mockResolvedValueOnce(jsonResponse({ ok: true, view: { ...view, incoming: [], friends: [...view.friends, { uid: 'peer-3', label: 'Meteor' }] } }));
    render(<FriendsPanel user={user} />);
    await waitFor(() => expect(screen.getByTestId('friend-request-req-in')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: /^accept$/i }));
    await waitFor(() => expect(screen.getByTestId('friend-peer-3')).toBeTruthy());
    const [, init] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toEqual({ requestId: 'req-in', accept: true });
  });

  it('declines an ask', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(view))
      .mockResolvedValueOnce(jsonResponse({ ok: true, view: { ...view, incoming: [] } }));
    render(<FriendsPanel user={user} />);
    await waitFor(() => expect(screen.getByTestId('friend-request-req-in')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: /not now/i }));
    await waitFor(() => expect(screen.queryByTestId('friend-request-req-in')).toBeNull());
    const [, init] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toEqual({ requestId: 'req-in', accept: false });
  });

  it('cancels a waiting ask', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(view))
      .mockResolvedValueOnce(jsonResponse({ ok: true, view: { ...view, outgoing: [] } }));
    render(<FriendsPanel user={user} />);
    await waitFor(() => expect(screen.getByTestId('friend-waiting-req-out')).toBeTruthy());
    fireEvent.click(screen.getByTestId('friend-waiting-req-out').querySelector('button')!);
    await waitFor(() => expect(screen.queryByTestId('friend-waiting-req-out')).toBeNull());
    const [url] = fetchMock.mock.calls[1] as [string];
    expect(url).toContain('/api/friends/cancel');
  });

  it('tells a student with no class to use a join code', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ classId: null, friends: [], incoming: [], outgoing: [], classmates: [], message: 'Friends are made inside a class. Join a class with a join code first.' }));
    render(<FriendsPanel user={user} />);
    await waitFor(() => expect(screen.getByText(/join a class with a join code/i)).toBeTruthy());
    expect(screen.getByText(/join a join code|teacher gives you/i)).toBeTruthy();
  });

  it('shows why an ask failed', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(view))
      .mockResolvedValueOnce(jsonResponse({ error: 'That student is not in your class.' }, 400));
    render(<FriendsPanel user={user} />);
    await waitFor(() => expect(screen.getByTestId('classmate-peer-2')).toBeTruthy());
    fireEvent.click(screen.getByTestId('classmate-peer-2').querySelector('button')!);
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('not in your class'));
  });

  it('promises that there is no chat and that both must agree', async () => {
    fetchMock.mockResolvedValue(jsonResponse(view));
    render(<FriendsPanel user={user} />);
    await waitFor(() => expect(screen.getByTestId('friend-peer-1')).toBeTruthy());
    expect(screen.getByText(/friendship starts when you both agree/i)).toBeTruthy();
    expect(screen.getByText(/no chat here/i)).toBeTruthy();
  });
});
