import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import TutorialLibrary from '../src/components/TutorialLibrary';
import { findTutorial } from '../src/lib/tutorials';

async function flush() {
  await act(async () => {
    for (let i = 0; i < 10; i += 1) await Promise.resolve();
  });
}

async function advance(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
  await flush();
}

function watch(title: string) {
  const card = screen.getByRole('heading', { name: title }).closest('li')!;
  fireEvent.click(within(card).getByRole('button', { name: 'Watch tutorial' }));
  return card;
}

describe('short tutorial library', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('starts on the child level and lists that level tutorials only', () => {
    render(<TutorialLibrary level={2} pathway={null} />);

    expect(screen.getByRole('heading', { name: 'Short tutorials' })).toBeInTheDocument();
    expect(screen.getByLabelText('Show tutorials for')).toHaveValue('2');
    expect(screen.getByRole('heading', { name: 'Hundreds, tens and ones' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Parts of one whole' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Ratio in simplest form' })).not.toBeInTheDocument();
    expect(screen.getByText('Numbers up to 1000 · 29 seconds')).toBeInTheDocument();
  });

  it('changes level in the picker and shows the tutorials for that level', () => {
    render(<TutorialLibrary level={2} pathway={null} />);

    fireEvent.change(screen.getByLabelText('Show tutorials for'), { target: { value: '6' } });

    expect(screen.getByRole('heading', { name: 'Ratio in simplest form' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Percentage of an amount' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Writing an expression' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Hundreds, tens and ones' })).not.toBeInTheDocument();
    expect(screen.getByText('Primary 6 · standard')).toBeInTheDocument();
  });

  it('opens a player that shows the first step, its picture and the whole transcript', () => {
    render(<TutorialLibrary level={6} pathway="standard" />);
    const card = watch('Ratio in simplest form');

    expect(within(card).getByRole('heading', { name: 'Ratio in simplest form', level: 3 })).toBeInTheDocument();
    expect(within(card).getByText('There are 6 red beads and 9 blue beads.', { selector: '.tutorial-caption' })).toBeInTheDocument();
    const progress = within(card).getByRole('progressbar', { name: 'Tutorial progress' });
    expect(progress).toHaveAttribute('aria-valuenow', '1');
    expect(progress).toHaveAttribute('aria-valuemax', '4');
    expect(within(card).getByRole('img', { name: '6 red beads and 9 blue beads' })).toBeInTheDocument();
    expect(within(card).getByText('Step 1 of 4 · 23 seconds')).toBeInTheDocument();

    const transcript = within(card).getByText('Read the whole tutorial').closest('details')!;
    expect(within(transcript).getAllByRole('listitem')).toHaveLength(4);
    expect(within(transcript).getByText('The simplest form keeps the same comparison.')).toBeInTheDocument();
  });

  it('plays the steps in order and stops at the last one', async () => {
    render(<TutorialLibrary level={6} pathway="standard" />);
    const card = watch('Ratio in simplest form');

    fireEvent.click(within(card).getByRole('button', { name: 'Play' }));
    await advance(5000);
    expect(within(card).getByText('The ratio of red to blue is 6 to 9.', { selector: '.tutorial-caption' })).toBeInTheDocument();
    expect(within(card).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '2');

    await advance(5000);
    expect(within(card).getByText('Both parts divide by 3, so the ratio becomes 2 to 3.', { selector: '.tutorial-caption' })).toBeInTheDocument();
    await advance(7000);
    expect(within(card).getByText('The simplest form keeps the same comparison.', { selector: '.tutorial-caption' })).toBeInTheDocument();

    await advance(10000);
    expect(within(card).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '4');
    expect(within(card).getByRole('button', { name: 'Play again' })).toBeInTheDocument();
  });

  it('pauses where it is and starts again from the first step', async () => {
    render(<TutorialLibrary level={2} pathway={null} />);
    const card = watch('Hundreds, tens and ones');

    fireEvent.click(within(card).getByRole('button', { name: 'Play' }));
    await advance(5000);
    fireEvent.click(within(card).getByRole('button', { name: 'Pause' }));
    await advance(20000);
    expect(within(card).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '2');

    fireEvent.click(within(card).getByRole('button', { name: 'Previous step' }));
    expect(within(card).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
    expect(within(card).getByRole('button', { name: 'Previous step' })).toBeDisabled();
  });

  it('steps forward by hand without waiting for the timer', () => {
    render(<TutorialLibrary level={4} pathway={null} />);
    const card = watch('Angles on a straight line');

    fireEvent.click(within(card).getByRole('button', { name: 'Next step' }));
    expect(within(card).getByText('Two right angles make a straight line.', { selector: '.tutorial-caption' })).toBeInTheDocument();
    fireEvent.click(within(card).getByRole('button', { name: 'Next step' }));
    fireEvent.click(within(card).getByRole('button', { name: 'Next step' }));
    expect(within(card).getByText('Take 35 from 180 and the other angle is 145 degrees.', { selector: '.tutorial-caption' })).toBeInTheDocument();
    expect(within(card).getByText('the other angle is 145°', { selector: '.tutorial-equation p' })).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Next step' })).toBeDisabled();
    expect(within(card).getByRole('img', { name: '180 − 35 = 145, the other angle is 145°' })).toBeInTheDocument();
  });

  it('closes the player again from the same button', () => {
    render(<TutorialLibrary level={2} pathway={null} />);
    const card = watch('Hundreds, tens and ones');

    fireEvent.click(within(card).getByRole('button', { name: 'Hide tutorial' }));
    expect(within(card).queryByRole('progressbar')).not.toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Watch tutorial' })).toHaveAttribute('aria-expanded', 'false');
  });

  it('says plainly when a level has no tutorial yet', () => {
    render(<TutorialLibrary level={6} pathway="foundation" />);
    expect(screen.getByText(/no short tutorial for this level yet/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Watch tutorial' })).not.toBeInTheDocument();
  });

  it('plays nothing from outside the app and says where longer videos live', () => {
    const { container } = render(<TutorialLibrary level={6} pathway="standard" />);
    watch('Percentage of an amount');

    expect(container.querySelector('iframe')).toBeNull();
    expect(container.querySelector('video')).toBeNull();
    expect(screen.getByText(/drawn by Medhora itself, so no video file is stored in the app/i)).toBeInTheDocument();
    expect(screen.getByText(/Longer lesson videos from other teachers are listed under each topic on the Practice page/i)).toBeInTheDocument();
  });

  it('shows that every listed tutorial has a picture to draw', () => {
    render(<TutorialLibrary level={6} pathway="standard" />);
    for (const title of ['Ratio in simplest form', 'Percentage of an amount', 'Writing an expression']) {
      const card = watch(title);
      expect(within(card).getByRole('img')).toBeInTheDocument();
      fireEvent.click(within(card).getByRole('button', { name: 'Hide tutorial' }));
    }
  });

  it('keeps the tutorial it was asked to draw honest about its own id', () => {
    const tutorial = findTutorial('algebra-expression')!;
    render(<TutorialLibrary level={6} pathway="standard" />);
    const card = watch(tutorial.title);
    expect(within(card).getByText(tutorial.goal, { selector: '.tutorial-goal' })).toBeInTheDocument();
  });
});
