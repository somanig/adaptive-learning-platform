import { describe, expect, it, vi } from 'vitest';
import {
  MAX_STEP_SECONDS,
  MAX_TUTORIAL_SECONDS,
  MAX_TUTORIAL_STEPS,
  MIN_TUTORIAL_STEPS,
  findTutorial,
  tutorialDurationLabel,
  tutorialLevels,
  tutorialPathway,
  tutorialSeconds,
  tutorials,
  tutorialsFor,
  type Tutorial,
} from '../src/lib/tutorials';
import { prefersLessMotion } from '../src/lib/reducedMotion';
import p1 from '../data/curriculum-p1.json';
import p2 from '../data/curriculum-p2.json';
import p3 from '../data/curriculum-p3.json';
import p4 from '../data/curriculum-p4.json';
import p5Foundation from '../data/curriculum-p5-foundation.json';
import p5Standard from '../data/curriculum-p5-standard.json';
import p6 from '../data/curriculum-p6.json';

type Row = { level: number; pathway: string; topic: string };

const curriculum: Row[] = [
  ...(p1 as Row[]), ...(p2 as Row[]), ...(p3 as Row[]), ...(p4 as Row[]),
  ...(p5Foundation as Row[]), ...(p5Standard as Row[]), ...(p6 as Row[]),
];

function topicsAt(level: number, pathway: string): string[] {
  return [...new Set(curriculum.filter((row) => row.level === level && row.pathway === pathway).map((row) => row.topic))];
}

const BANNED = /weak|slow|behind|below|struggling|rank|percentile|ability|foundational|stretch|set 1|set 2/i;
const INTERNAL = /objective|mastery|diagnostic|strand|misconception|difficulty|score/i;

describe('short animated tutorials', () => {
  it('has one tutorial per id, with plain slugs', () => {
    const ids = tutorials.map((tutorial) => tutorial.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it('covers a real curriculum topic at its own level and pathway', () => {
    for (const tutorial of tutorials) {
      const topics = topicsAt(tutorial.level, tutorial.pathway);
      expect(topics, `${tutorial.id} topic`).toContain(tutorial.topic);
      expect(tutorialPathway(tutorial.level, tutorial.pathway === 'common' ? null : tutorial.pathway))
        .toBe(tutorial.pathway);
    }
  });

  it('stays short: three to eight steps, each step under twelve seconds, all under a minute', () => {
    for (const tutorial of tutorials) {
      expect(tutorial.steps.length, `${tutorial.id} steps`).toBeGreaterThanOrEqual(MIN_TUTORIAL_STEPS);
      expect(tutorial.steps.length).toBeLessThanOrEqual(MAX_TUTORIAL_STEPS);
      for (const step of tutorial.steps) {
        expect(step.seconds).toBeGreaterThan(0);
        expect(step.seconds).toBeLessThanOrEqual(MAX_STEP_SECONDS);
      }
      expect(tutorialSeconds(tutorial), `${tutorial.id} length`).toBeLessThanOrEqual(MAX_TUTORIAL_SECONDS);
    }
  });

  it('writes every caption as a full sentence in plain words', () => {
    for (const tutorial of tutorials) {
      expect(tutorial.title.length).toBeGreaterThan(3);
      expect(tutorial.goal.endsWith('.')).toBe(true);
      for (const step of tutorial.steps) {
        expect(step.caption.length).toBeGreaterThan(8);
        expect(step.caption.trim().endsWith('.')).toBe(true);
        expect(step.caption).not.toMatch(BANNED);
        expect(step.caption).not.toMatch(INTERNAL);
      }
      expect(tutorial.title).not.toMatch(BANNED);
      expect(tutorial.goal).not.toMatch(INTERNAL);
    }
  });

  it('only asks the player to draw pictures it can draw', () => {
    for (const tutorial of tutorials) {
      for (const step of tutorial.steps) {
        const visual = step.visual;
        switch (visual.kind) {
          case 'place-value':
            expect(visual.digits).toMatch(/^\d{3}$/);
            expect(visual.highlight).toBeGreaterThanOrEqual(0);
            expect(visual.highlight).toBeLessThanOrEqual(2);
            expect(visual.label.length).toBeGreaterThan(0);
            break;
          case 'bar':
            expect(visual.parts).toBeGreaterThan(0);
            expect(visual.filled).toBeGreaterThanOrEqual(0);
            expect(visual.filled).toBeLessThanOrEqual(visual.parts);
            break;
          case 'angle':
            expect(visual.degrees).toBeGreaterThan(0);
            expect(visual.degrees).toBeLessThanOrEqual(180);
            break;
          case 'tiles':
            expect(visual.groups.length).toBeGreaterThan(0);
            for (const group of visual.groups) {
              expect(group.count).toBeGreaterThan(0);
              expect(group.label.length).toBeGreaterThan(0);
            }
            break;
          case 'equation':
            expect(visual.lines.length).toBeGreaterThan(0);
            for (const line of visual.lines) expect(line.length).toBeGreaterThan(0);
            break;
          default:
            throw new Error(`unknown visual in ${tutorial.id}`);
        }
      }
    }
  });

  it('adds up the length and labels it in plain words', () => {
    const placeValue = findTutorial('place-value-1000')!;
    expect(tutorialSeconds(placeValue)).toBe(29);
    expect(tutorialDurationLabel(placeValue)).toBe('29 seconds');

    const long = { ...placeValue, steps: [{ ...placeValue.steps[0]!, seconds: 12 }, { ...placeValue.steps[0]!, seconds: 60 }] };
    expect(tutorialDurationLabel(long)).toBe('1 min 12 s');
    const whole = { ...long, steps: [{ ...placeValue.steps[0]!, seconds: 60 }] };
    expect(tutorialDurationLabel(whole)).toBe('1 minute');
    const two = { ...long, steps: [{ ...placeValue.steps[0]!, seconds: 120 }] };
    expect(tutorialDurationLabel(two)).toBe('2 minutes');
  });

  it('gives a child only the tutorials for their own level and pathway', () => {
    expect(tutorialsFor(2, null).map((tutorial) => tutorial.topic)).toEqual(['Numbers up to 1000', 'Fraction of a Whole']);
    expect(tutorialsFor(4, null).map((tutorial) => tutorial.topic)).toEqual(['Angles']);
    expect(tutorialsFor(5, 'standard').map((tutorial) => tutorial.topic)).toEqual(['Fraction and Division']);
    expect(tutorialsFor(6, 'standard').map((tutorial) => tutorial.topic)).toEqual(['Ratio', 'Percentage', 'Algebra']);
    expect(tutorialsFor(6, null).map((tutorial) => tutorial.topic)).toEqual(['Ratio', 'Percentage', 'Algebra']);
    expect(tutorialsFor(6, 'foundation')).toEqual([]);
    expect(tutorialsFor(3, null)).toEqual([]);
  });

  it('lists the levels that have a tutorial, lowest first', () => {
    expect(tutorialLevels()).toEqual([2, 4, 5, 6]);
  });

  it('finds a tutorial by id and returns nothing for an unknown one', () => {
    expect(findTutorial('ratio-simplest-form')?.topic).toBe('Ratio');
    expect(findTutorial('no-such-tutorial')).toBeNull();
  });

  it('keeps the pathway rule the rest of the app uses', () => {
    expect(tutorialPathway(2, null)).toBe('common');
    expect(tutorialPathway(4, 'foundation')).toBe('common');
    expect(tutorialPathway(5, null)).toBe('standard');
    expect(tutorialPathway(6, 'foundation')).toBe('foundation');
  });

  it('reports less motion only when the visitor asks for it', () => {
    const matchMedia = vi.fn().mockReturnValue({ matches: true });
    vi.stubGlobal('matchMedia', matchMedia);
    expect(prefersLessMotion()).toBe(true);
    expect(matchMedia).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)');

    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: false }));
    expect(prefersLessMotion()).toBe(false);

    vi.stubGlobal('matchMedia', undefined);
    expect(prefersLessMotion()).toBe(false);
    vi.unstubAllGlobals();
  });

  it('never leaves a tutorial with the same caption twice', () => {
    for (const tutorial of tutorials as Tutorial[]) {
      const captions = tutorial.steps.map((step) => step.caption);
      expect(new Set(captions).size, `${tutorial.id} captions`).toBe(captions.length);
    }
  });
});
