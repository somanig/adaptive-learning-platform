import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { User } from 'firebase/auth';
import TeacherStudyCircles from '../src/components/TeacherStudyCircles';

const user = {
  uid: 'synthetic-teacher-1',
  getIdToken: vi.fn().mockResolvedValue('synthetic-token'),
} as unknown as User;

function json(data: unknown, status = 200) {
  return { ok: status < 300, status, json: async () => data } as Response;
}

describe('teacher class study circles', () => {
  it('lists circles with their join codes and creates a new one', async () => {
    let circles = [{ id: 'c1', name: 'Primary 4 Focus', joinCode: 'ABC123', createdAt: '2027-01-01 09:00:00', members: 3 }];
    const calls: { url: string; method: string }[] = [];
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      calls.push({ url, method: init?.method ?? 'GET' });
      if (url.endsWith('/api/world/study-circle/owned')) return json({ circles });
      if (url.endsWith('/api/world/study-circle/create')) {
        circles = [...circles, { id: 'c2', name: 'Primary 5 Standard', joinCode: 'XYZ789', createdAt: '2027-01-02 09:00:00', members: 0 }];
        return json({ circle: { id: 'c2', name: 'Primary 5 Standard', joinCode: 'XYZ789' }, created: true });
      }
      return json({});
    }));

    render(<TeacherStudyCircles user={user} />);
    expect(await screen.findByText('ABC123')).toBeInTheDocument();
    expect(screen.getByText(/3 learners joined/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/circle name/i), { target: { value: 'Primary 5 Standard' } });
    fireEvent.click(screen.getByRole('button', { name: /create circle/i }));

    expect(await screen.findByText(/share the join code XYZ789/i)).toBeInTheDocument();
    expect(await screen.findByText('XYZ789')).toBeInTheDocument();
    expect(calls.some((call) => call.url.endsWith('/api/world/study-circle/create') && call.method === 'POST')).toBe(true);
  });

  it('shows an honest empty state and an error message', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ error: 'Teacher access required.' }, 403)));
    render(<TeacherStudyCircles user={user} />);
    expect(await screen.findByRole('alert')).toHaveTextContent(/teacher access required/i);
  });
});
