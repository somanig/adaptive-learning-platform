import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import type { User } from 'firebase/auth';
import DoubtBox from '../src/components/DoubtBox';
import ReviewerDoubtsPanel from '../src/components/ReviewerDoubtsPanel';

const { medhoraRequest } = vi.hoisted(() => ({ medhoraRequest: vi.fn() }));
vi.mock('../src/lib/api', () => ({ medhoraRequest }));

const user = { uid: 'e2e-student', getIdToken: vi.fn().mockResolvedValue('token') } as unknown as User;

beforeEach(() => {
  medhoraRequest.mockReset();
});

describe('DoubtBox', () => {
  it('sends the doubt and shows the safe hint that comes back', async () => {
    medhoraRequest.mockResolvedValue({ hint: 'Think about the visual model we explored in this lesson.', distress: false, piiRedacted: false });
    render(<DoubtBox user={user} attemptId="attempt-1" />);

    fireEvent.click(screen.getByRole('button', { name: /stuck\? ask a question/i }));
    fireEvent.change(screen.getByLabelText(/what is confusing you/i), { target: { value: 'I do not know which operation to use' } });
    fireEvent.click(screen.getByRole('button', { name: /ask for a hint/i }));

    await waitFor(() => expect(screen.getByText(/think about the visual model/i)).toBeTruthy());
    expect(medhoraRequest).toHaveBeenCalledWith(user, '/api/doubts', expect.objectContaining({ method: 'POST' }));
    const body = JSON.parse(medhoraRequest.mock.calls[0]![2].body as string);
    expect(body).toEqual({ message: 'I do not know which operation to use', attemptId: 'attempt-1' });
    expect(screen.getByText(/teacher or reviewer can see this question/i)).toBeTruthy();
  });

  it('asks for words instead of sending an empty doubt', async () => {
    render(<DoubtBox user={user} />);

    fireEvent.click(screen.getByRole('button', { name: /stuck\? ask a question/i }));
    fireEvent.click(screen.getByRole('button', { name: /ask for a hint/i }));

    expect(await screen.findByRole('alert')).toHaveProperty('textContent', 'Write a few words about what is confusing you, then ask again.');
    expect(medhoraRequest).not.toHaveBeenCalled();
  });

  it('says so plainly when the doubt could not be sent', async () => {
    medhoraRequest.mockRejectedValue(new Error('You have asked a lot of doubts today. Try again tomorrow.'));
    render(<DoubtBox user={user} />);

    fireEvent.click(screen.getByRole('button', { name: /stuck\? ask a question/i }));
    fireEvent.change(screen.getByLabelText(/what is confusing you/i), { target: { value: 'Why flip the fraction?' } });
    fireEvent.click(screen.getByRole('button', { name: /ask for a hint/i }));

    expect((await screen.findByRole('alert')).textContent).toBe('You have asked a lot of doubts today. Try again tomorrow.');
  });

  it('tells the child that personal details were removed', async () => {
    medhoraRequest.mockResolvedValue({ hint: 'Start by naming the quantity you know.', distress: false, piiRedacted: true });
    render(<DoubtBox user={user} />);

    fireEvent.click(screen.getByRole('button', { name: /stuck\? ask a question/i }));
    fireEvent.change(screen.getByLabelText(/what is confusing you/i), { target: { value: 'my email is a.b@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: /ask for a hint/i }));

    expect(await screen.findByText(/we removed personal details/i)).toBeTruthy();
  });
});

describe('ReviewerDoubtsPanel', () => {
  it('lists the doubts a student asked, with the hint they were given', async () => {
    medhoraRequest.mockResolvedValue({
      doubts: [
        { id: 'd1', uid: 'e2e-student', message: 'Why do we flip the second fraction?', hint: 'Think about equal parts.', hintSource: 'tutor', status: 'open', distress: false, createdAt: '2027-01-02T09:00:00.000Z' },
      ],
    });
    render(<ReviewerDoubtsPanel user={user} />);

    expect(await screen.findByText('Why do we flip the second fraction?')).toBeTruthy();
    expect(screen.getByText(/think about equal parts/i)).toBeTruthy();
    expect(screen.getByText(/hint from the tutor/i)).toBeTruthy();
  });

  it('shows an honest empty state and flags a doubt that needs a person', async () => {
    medhoraRequest.mockResolvedValueOnce({ doubts: [] });
    const { unmount } = render(<ReviewerDoubtsPanel user={user} />);
    expect(await screen.findByText(/no student has asked a question yet/i)).toBeTruthy();
    unmount();

    medhoraRequest.mockResolvedValueOnce({
      doubts: [{ id: 'd2', uid: 'e2e-student', message: 'I am scared at home', hint: 'Please talk to a trusted adult.', hintSource: 'stored', status: 'open', distress: true, createdAt: '2027-01-02T09:00:00.000Z' }],
    });
    render(<ReviewerDoubtsPanel user={user} />);
    expect(await screen.findByText(/needs a trusted adult/i)).toBeTruthy();
  });
});
