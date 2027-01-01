import { describe, expect, it } from 'vitest';
import p1 from '../data/curriculum-p1.json';
import p2 from '../data/curriculum-p2.json';
import p3 from '../data/curriculum-p3.json';
import p4 from '../data/curriculum-p4.json';
import p5Standard from '../data/curriculum-p5-standard.json';
import p5Foundation from '../data/curriculum-p5-foundation.json';
import p6 from '../data/curriculum-p6.json';
import { getTopicVideo, getTopicVideoState } from '../src/components/TopicVideo';

type CurriculumRow = { level: number; pathway: string; topic: string };

const curriculumGroups: Array<{ rows: CurriculumRow[]; level: number; pathway: 'standard' | 'foundation' | null }> = [
  { rows: p1 as CurriculumRow[], level: 1, pathway: null },
  { rows: p2 as CurriculumRow[], level: 2, pathway: null },
  { rows: p3 as CurriculumRow[], level: 3, pathway: null },
  { rows: p4 as CurriculumRow[], level: 4, pathway: null },
  { rows: p5Standard as CurriculumRow[], level: 5, pathway: 'standard' },
  { rows: p5Foundation as CurriculumRow[], level: 5, pathway: 'foundation' },
  { rows: (p6 as CurriculumRow[]).filter((row) => row.pathway === 'standard'), level: 6, pathway: 'standard' },
  { rows: (p6 as CurriculumRow[]).filter((row) => row.pathway === 'foundation'), level: 6, pathway: 'foundation' },
];

describe('topic video catalogue', () => {
  it('returns the matching P1 numbers and P2 time lessons', () => {
    expect(getTopicVideo(1, null, 'Numbers up to 100')).toMatchObject({
      provider: 'Singapore Spontaneous Math',
      url: 'https://www.youtube.com/watch?v=dw60qbCbc7U',
    });
    expect(getTopicVideo(1, null, 'Money')).toMatchObject({
      provider: 'Singapore Spontaneous Math',
      url: 'https://www.youtube.com/watch?v=FDavAug1mZA',
    });
    expect(getTopicVideo(2, null, 'Money')).toMatchObject({
      provider: 'Singapore Spontaneous Math',
      url: 'https://www.youtube.com/watch?v=geLtuQFeYU4',
    });
    expect(getTopicVideo(2, null, 'Time')).toMatchObject({
      provider: 'Singapore Spontaneous Math',
      url: 'https://www.youtube.com/watch?v=i40MS4Vysiw',
    });
  });
  it('returns the matching P1 addition and subtraction lesson', () => {
    expect(getTopicVideo(1, null, 'Addition and Subtraction')).toMatchObject({
      provider: 'Practicle Math',
      url: 'https://www.youtube.com/watch?v=uWjFOu5HJ5s',
    });
  });

  it('returns the matching P2 animated fraction and 3D shape lessons', () => {
    expect(getTopicVideo(2, null, 'Fraction of a Whole')).toMatchObject({
      provider: 'NUMBEROCK',
      url: 'https://www.youtube.com/watch?v=lTce7f6KGE0',
    });
    expect(getTopicVideo(2, null, '3D Shapes')).toMatchObject({
      provider: 'NUMBEROCK',
      url: 'https://www.youtube.com/watch?v=ZnZYK83utu0',
    });
  });

  it('returns the matching P3 numbers and area/perimeter lessons', () => {
    expect(getTopicVideo(3, null, 'Numbers up to 10 000')).toMatchObject({
      provider: 'Maths Made Easy',
      url: 'https://www.youtube.com/watch?v=hkpiNB4jwKM',
    });
    expect(getTopicVideo(3, null, 'Area and Perimeter')).toMatchObject({
      provider: 'Maths Made Easy',
      url: 'https://www.youtube.com/watch?v=44qCJDrmjLU',
    });
  });

  it('returns the matching P4 factors and multiples lesson', () => {
    expect(getTopicVideo(4, null, 'Factors and Multiples')).toMatchObject({
      provider: 'Practicle Math',
      url: 'https://www.youtube.com/watch?v=v4Yq_11Chwo',
    });
  });

  it('returns the matching P5 Standard rate, triangle area, triangle properties and volume lessons', () => {
    expect(getTopicVideo(5, 'standard', 'Rate')).toMatchObject({
      provider: 'Practicle Math',
      url: 'https://www.youtube.com/watch?v=R-u5Kzof3hM',
    });
    expect(getTopicVideo(5, 'standard', 'Area of Triangle')).toMatchObject({
      provider: 'Practicle Math',
      url: 'https://www.youtube.com/watch?v=T68s40H-xig',
    });
    expect(getTopicVideo(5, 'standard', 'Triangle')).toMatchObject({
      provider: 'Home Campus',
      url: 'https://www.youtube.com/watch?v=iFyFfdd1ZWE',
    });
    expect(getTopicVideo(5, 'standard', 'Volume of Cube and Cuboid')).toMatchObject({
      provider: 'Home Campus',
      url: 'https://www.youtube.com/watch?v=kWkKGYWWGqQ',
    });
    expect(getTopicVideo(5, 'foundation', 'Volume of Cube and Cuboid')).toMatchObject({
      provider: 'Home Campus',
      url: 'https://www.youtube.com/watch?v=kWkKGYWWGqQ',
    });
  });

  it('returns the matching P6 Standard algebra, ratio, percentage and average lessons', () => {
    expect(getTopicVideo(6, 'standard', 'Algebra')).toMatchObject({
      provider: 'Home Campus',
      url: 'https://www.youtube.com/watch?v=BzOICjzvvJk',
    });
    expect(getTopicVideo(6, 'standard', 'Special Quadrilaterals')).toMatchObject({
      provider: 'Home Campus',
      url: 'https://www.youtube.com/watch?v=vgvIoZ-Up-0',
    });
    expect(getTopicVideo(6, 'standard', 'Ratio')).toMatchObject({
      provider: 'NUMBEROCK',
      url: 'https://www.youtube.com/watch?v=zTiw-uP8q5w',
    });
    expect(getTopicVideo(6, 'standard', 'Percentage')).toMatchObject({
      provider: 'Home Campus',
      url: 'https://www.youtube.com/watch?v=rO4Fv51qOX0',
    });
    expect(getTopicVideo(6, 'standard', 'Average of a Set of Data')).toMatchObject({
      provider: 'Home Campus',
      url: 'https://www.youtube.com/watch?v=-UWN1jGeprk',
    });
  });

  it('provides exact P6 Foundation fraction and average lessons', () => {
    expect(getTopicVideo(6, 'foundation', 'Fraction and Division')).toMatchObject({
      provider: 'Home Campus',
      url: 'https://www.youtube.com/watch?v=_gA_58BVrlk',
    });
    expect(getTopicVideo(6, 'foundation', 'Average of a Set of Data')).toMatchObject({
      provider: 'Home Campus',
      url: 'https://www.youtube.com/watch?v=-UWN1jGeprk',
    });
  });

  it('shares only lessons verified for the same concept and keeps other pathways separate', () => {
    expect(getTopicVideo(5, 'foundation', 'Rate')).toBeNull();
    expect(getTopicVideo(5, 'foundation', 'Area of Triangle')).toBeNull();
    expect(getTopicVideo(6, 'foundation', 'Algebra')).toBeNull();
    expect(getTopicVideo(6, 'foundation', 'Ratio')).toBeNull();
    expect(getTopicVideo(6, 'foundation', 'Percentage')).toBeNull();
    expect(getTopicVideo(6, 'standard', 'Fraction and Division')).toBeNull();
    expect(getTopicVideo(5, 'standard', 'Concepts of Fractions')).toBeNull();
  });

  it('classifies every curriculum topic in P1–P6 and both P5/P6 pathways', () => {
    let topicCount = 0;
    let availableCount = 0;
    for (const group of curriculumGroups) {
      const topics = new Set(group.rows.map((row) => row.topic));
      for (const topic of topics) {
        topicCount += 1;
        const state = getTopicVideoState(group.level, group.pathway, topic);
        if (state.status === 'available') {
          availableCount += 1;
          expect(state.video.url).toMatch(/^https:\/\/www\.youtube\.com\/watch\?v=/);
          expect(state.video.title.length).toBeGreaterThan(0);
          expect(state.video.provider.length).toBeGreaterThan(0);
        } else {
          expect(state.status).toBe('coming-soon');
        }
      }
    }
    expect(topicCount).toBe(85);
    expect(availableCount).toBe(22);
  });
});
