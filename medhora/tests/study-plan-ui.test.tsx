import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { User } from 'firebase/auth';
import StudyPlanBuilder from '../src/components/StudyPlanBuilder';

// TASK-105. The screen a student uses: pick a focus, get the engine's plan, and
// see honest loading, empty and error states.

const user = { getIdToken: vi.fn().mockResolvedValue('student-token') } as unknown as User;

const offer = {
  focuses: [
    { kind: 'subject', id: 'maths', label: 'maths — everything', objectives: 4 },
    { kind: 'topic', id: 'maths:fractions', label: 'maths — fractions', objectives: 2 },
  ],
  plan: null,
};

const plan = {
  id: 'plan-1',
  focus: { kind: 'subject', id: 'maths' },
  createdAt: '2027-01-06T09:00:00.000Z',
  steps: [
    { order: 1, curriculumId: 'c1', subject: 'maths', topic: 'fractions', code: 'F1', title: 'Add fractions', ruleId: 'needs_work', reason: 'You have had a few goes at this one.', minutes: 10 },
    { order: 2, curriculumId: 'c3', subject: 'maths', topic: 'decimals', code: 'D1', title: 'Add decimals', ruleId: 'new_objective', reason: 'Something new to try.', minutes: 12 },
    { order: 3, curriculumId: 'c2', subject: 'maths', topic: 'fractions', code: 'F2', title: 'Subtract fractions', ruleId: 'keep_strong', reason: 'Keep this one fresh.', minutes: 6 },
  ],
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

describe('the study plan builder', () => {
  it('offers the focuses the server sent', async () => {
    fetchMock.mockResolvedValue(jsonResponse(offer));
    render(<StudyPlanBuilder user={user} />);
    await waitFor(() => expect(screen.getByLabelText('Focus')).toBeTruthy());
    const select = screen.getByLabelText('Focus') as HTMLSelectElement;
    expect(select.options.length).toBe(2);
    expect(select.value).toBe('maths');
  });

  it('posts the chosen focus and shows the plan the server built', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(offer)).mockResolvedValueOnce(jsonResponse({ plan }));
    render(<StudyPlanBuilder user={user} />);
    await waitFor(() => expect(screen.getByLabelText('Focus')).toBeTruthy());
    fireEvent.change(screen.getByLabelText('Focus'), { target: { value: 'maths:fractions' } });
    fireEvent.change(screen.getByLabelText('Plan length'), { target: { value: '5' } });
    fireEvent.click(screen.getByRole('button', { name: /build my plan/i }));
    await waitFor(() => expect(screen.getByTestId('plan-step-1')).toBeTruthy());
    expect(screen.getByTestId('plan-step-1').textContent).toContain('Add fractions');
    expect(screen.getByTestId('plan-step-1').textContent).toContain('You have had a few goes at this one.');
    expect(screen.getByText(/3 steps, about 28 minutes/)).toBeTruthy();
    const [url, init] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(url).toContain('/api/study-plan');
    expect(init.method).toBe('POST');
    expect(JSON.parse(String(init.body))).toEqual({ kind: 'topic', id: 'maths:fractions', length: 5 });
  });

  it('shows the plan already saved, without asking again', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ...offer, plan }));
    render(<StudyPlanBuilder user={user} />);
    await waitFor(() => expect(screen.getByTestId('plan-step-2')).toBeTruthy());
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('tells the student when the plan could not be built', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(offer))
      .mockResolvedValueOnce(jsonResponse({ error: 'That focus is not available at this level.' }, 400));
    render(<StudyPlanBuilder user={user} />);
    await waitFor(() => expect(screen.getByLabelText('Focus')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: /build my plan/i }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('not available at this level'));
  });

  it('offers a retry when the page cannot be loaded at all', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: 'A student profile is required to build a study plan.' }, 403));
    render(<StudyPlanBuilder user={user} />);
    await waitFor(() => expect(screen.getByText(/study plan is not available/i)).toBeTruthy());
    expect(screen.getByRole('button', { name: /try again/i })).toBeTruthy();
  });

  it('says so when there is nothing to plan yet', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ focuses: [], plan: null }));
    render(<StudyPlanBuilder user={user} />);
    await waitFor(() => expect(screen.getByText(/nothing to plan yet/i)).toBeTruthy());
  });

  it('sends the plan step to practice with its topic', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ...offer, plan }));
    render(<StudyPlanBuilder user={user} />);
    await waitFor(() => expect(screen.getByTestId('plan-step-1')).toBeTruthy());
    const link = screen.getByTestId('plan-step-1').querySelector('a');
    expect(link?.getAttribute('href')).toBe('/practice?topic=fractions');
  });
});
