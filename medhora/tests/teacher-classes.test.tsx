import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { User } from 'firebase/auth';
import TeacherClasses from '../src/components/TeacherClasses';

const user = {
  uid: 'synthetic-teacher-1',
  getIdToken: vi.fn().mockResolvedValue('synthetic-token'),
} as unknown as User;

function json(data: unknown, status = 200) {
  return { ok: status < 300, status, json: async () => data } as Response;
}

describe('teacher classes and rosters', () => {
  it('lists classes, creates one and opens the roster', async () => {
    let classes = [{ id: 'class-1', name: 'Primary 4 Mathematics', joinCode: 'ABC123', createdAt: '2027-01-01 09:00:00', members: 1 }];
    const calls: { url: string; method: string }[] = [];
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      calls.push({ url, method: init?.method ?? 'GET' });
      if (url.endsWith('/api/classes/owned')) return json({ classes });
      if (url.endsWith('/api/classes/class-1/roster')) {
        return json({
          class: { id: 'class-1', name: 'Primary 4 Mathematics' },
          students: [{ displayName: 'Synthetic Learner', primaryLevel: 4, joinedAt: '2027-01-01 10:00:00' }],
        });
      }
      if (url.endsWith('/api/classes') && init?.method === 'POST') {
        classes = [...classes, { id: 'class-2', name: 'Primary 5 Mathematics', joinCode: 'XYZ789', createdAt: '2027-01-02 09:00:00', members: 0 }];
        return json({ class: { id: 'class-2', name: 'Primary 5 Mathematics', joinCode: 'XYZ789' }, created: true });
      }
      return json({});
    }));

    render(<TeacherClasses user={user} />);

    expect(await screen.findByText('ABC123')).toBeInTheDocument();
    expect(screen.getByText(/1 learner joined/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /view roster/i }));
    expect(await screen.findByText('Synthetic Learner')).toBeInTheDocument();
    expect(screen.getByText(/Primary 4 · joined/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/class name/i), { target: { value: 'Primary 5 Mathematics' } });
    fireEvent.click(screen.getByRole('button', { name: /create class/i }));

    expect(await screen.findByText(/share the join code XYZ789/i)).toBeInTheDocument();
    expect(await screen.findByText('XYZ789')).toBeInTheDocument();
    expect(calls.some((call) => call.url.endsWith('/api/classes') && call.method === 'POST')).toBe(true);
  });

  it('shows an honest error when classes cannot load', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ error: 'Teacher access required.' }, 403)));
    render(<TeacherClasses user={user} />);
    expect(await screen.findByRole('alert')).toHaveTextContent(/teacher access required/i);
  });
});
