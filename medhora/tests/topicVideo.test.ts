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
  it('returns P1 numbers, money, length, time, picture graphs, shapes and operations lessons', () => {
    expect(getTopicVideo(1, null, 'Numbers up to 100')).toMatchObject({
      provider: 'Singapore Spontaneous Math',
      url: 'https://www.youtube.com/watch?v=dw60qbCbc7U',
    });
    expect(getTopicVideo(1, null, 'Length')).toMatchObject({
      provider: 'Matholia',
      url: 'https://www.youtube.com/watch?v=tuBLuIW1U70',
    });
    const p1Time = getTopicVideoState(1, null, 'Time');
    expect(p1Time.status).toBe('available');
    if (p1Time.status === 'available') expect(p1Time.videos).toHaveLength(2);
    expect(getTopicVideo(1, null, 'Picture Graphs')).toMatchObject({
      provider: 'Matholia',
      url: 'https://www.youtube.com/watch?v=RQDmO1IcTdE',
    });
    expect(getTopicVideo(1, null, '2D Shapes')).toMatchObject({
      provider: 'NUMBEROCK',
      url: 'https://www.youtube.com/watch?v=nFvBPFf9ZK0',
    });
    const p1Operations = getTopicVideoState(1, null, 'Multiplication and Division');
    expect(p1Operations.status).toBe('available');
    if (p1Operations.status === 'available') {
      expect(p1Operations.videos).toHaveLength(2);
      expect(p1Operations.videos.map((video) => video.url)).toEqual([
        'https://www.youtube.com/watch?v=k5LBo2-5DPg',
        'https://www.youtube.com/watch?v=n3h5zlHP5mQ',
      ]);
    }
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

  it('returns the matching P2 numbers, addition, picture graphs, fractions, measurement and shape lessons', () => {
    expect(getTopicVideo(2, null, 'Length, Mass and Volume')).toMatchObject({
      provider: 'Singapore Spontaneous Math',
      url: 'https://www.youtube.com/watch?v=oGWUssbs-HI',
    });
    expect(getTopicVideo(2, null, 'Numbers up to 1000')).toMatchObject({
      provider: 'Singapore Spontaneous Math',
      url: 'https://www.youtube.com/watch?v=uT46qzNzqdA',
    });
    expect(getTopicVideo(2, null, 'Addition and Subtraction')).toMatchObject({
      provider: 'Maths Made Easy',
      url: 'https://www.youtube.com/watch?v=VWk8ygxRm54',
    });
    expect(getTopicVideo(2, null, 'Picture Graphs with Scales')).toMatchObject({
      provider: 'Singapore Spontaneous Math',
      url: 'https://www.youtube.com/watch?v=Z6IDJzxvrys',
    });
    const p2Graphs = getTopicVideoState(2, null, 'Picture Graphs with Scales');
    expect(p2Graphs.status).toBe('available');
    if (p2Graphs.status === 'available') expect(p2Graphs.videos).toHaveLength(2);
    expect(getTopicVideo(2, null, 'Fraction of a Whole')).toMatchObject({
      provider: 'NUMBEROCK',
      url: 'https://www.youtube.com/watch?v=lTce7f6KGE0',
    });
    expect(getTopicVideo(2, null, '2D Shapes')).toMatchObject({
      provider: 'NUMBEROCK',
      url: 'https://www.youtube.com/watch?v=nFvBPFf9ZK0',
    });
    expect(getTopicVideo(2, null, 'Multiplication and Division')).toMatchObject({
      provider: 'Practicle Math',
      url: 'https://www.youtube.com/watch?v=BOS5VGZzucM',
    });
    expect(getTopicVideo(2, null, '3D Shapes')).toMatchObject({
      provider: 'NUMBEROCK',
      url: 'https://www.youtube.com/watch?v=ZnZYK83utu0',
    });
  });

  it('returns the matching P3 numbers, addition, angles, equivalent fractions, multiplication/division and area/perimeter lessons', () => {
    expect(getTopicVideo(3, null, 'Addition and Subtraction')).toMatchObject({
      provider: 'Practicle Math',
      url: 'https://www.youtube.com/watch?v=WX3qOkMspjs',
    });
    expect(getTopicVideo(3, null, 'Bar Graphs')).toMatchObject({
      provider: 'NUMBEROCK',
      url: 'https://www.youtube.com/watch?v=yZJR2MzkBrU',
    });
    expect(getTopicVideo(3, null, 'Perpendicular and Parallel Lines')).toMatchObject({
      provider: 'Home Campus',
      url: 'https://www.youtube.com/watch?v=O7wj6A4XL0M',
    });
    expect(getTopicVideo(3, null, 'Time')).toMatchObject({
      provider: 'NUMBEROCK',
      url: 'https://www.youtube.com/watch?v=zaOc-4TA4lk',
    });
    expect(getTopicVideo(3, null, 'Angles')).toMatchObject({
      provider: 'NUMBEROCK',
      url: 'https://www.youtube.com/watch?v=NVuMULQjb3o',
    });
    expect(getTopicVideo(3, null, 'Numbers up to 10 000')).toMatchObject({
      provider: 'Maths Made Easy',
      url: 'https://www.youtube.com/watch?v=hkpiNB4jwKM',
    });
    expect(getTopicVideo(3, null, 'Equivalent fractions')).toMatchObject({
      provider: 'NUMBEROCK',
      url: 'https://www.youtube.com/watch?v=vKXqzpz-G0s',
    });
    expect(getTopicVideo(3, null, 'Multiplication and Division')).toMatchObject({
      provider: 'Practicle Math',
      url: 'https://www.youtube.com/watch?v=E1Pbudqfbrg',
    });
    expect(getTopicVideo(3, null, 'Money')).toMatchObject({
      provider: 'SAM n Philz Club',
      url: 'https://www.youtube.com/watch?v=YUy_WqQ1ZeE',
    });
    const p3Measurement = getTopicVideoState(3, null, 'Length, Mass and Volume');
    expect(p3Measurement.status).toBe('available');
    if (p3Measurement.status === 'available') {
      expect(p3Measurement.videos).toHaveLength(3);
      expect(p3Measurement.videos.map((video) => video.url)).toEqual([
        'https://www.youtube.com/watch?v=XNBLEuyLFCs',
        'https://www.youtube.com/watch?v=575aEAg4o5M',
        'https://www.youtube.com/watch?v=ybjo2xjEM2Q',
      ]);
    }
    expect(getTopicVideo(3, null, 'Area and Perimeter')).toMatchObject({
      provider: 'Maths Made Easy',
      url: 'https://www.youtube.com/watch?v=44qCJDrmjLU',
    });
  });

  it('returns the matching P4 factors, addition/subtraction, area/perimeter and angles lessons', () => {
    expect(getTopicVideo(4, null, 'Numbers up to 100 000')).toMatchObject({
      provider: 'Matholia',
      url: 'https://www.youtube.com/watch?v=kqz-8C8S-ZY',
    });
    expect(getTopicVideo(4, null, 'Fraction of a Set')).toMatchObject({
      provider: 'Home Campus',
      url: 'https://www.youtube.com/watch?v=Dpl9gzchhKI',
    });
    expect(getTopicVideo(4, null, 'Addition and Subtraction')).toMatchObject({
      provider: 'Maths Made Easy',
      url: 'https://www.youtube.com/watch?v=Of5cIkKyisc',
    });
    expect(getTopicVideo(4, null, 'Area and Perimeter')).toMatchObject({
      provider: 'iMatter SG',
      url: 'https://www.youtube.com/watch?v=7Qe36NElx3k',
    });
    expect(getTopicVideo(4, null, 'Angles')).toMatchObject({
      provider: 'iMatter SG',
      url: 'https://www.youtube.com/watch?v=7Qe36NElx3k',
    });
    expect(getTopicVideo(4, null, 'Decimals up to 3 decimal places')).toMatchObject({
      provider: 'NUMBEROCK',
      url: 'https://www.youtube.com/watch?v=GYbmY0D_N8Y',
    });
    const p4Data = getTopicVideoState(4, null, 'Tables, Line Graphs and Pie Charts');
    expect(p4Data.status).toBe('available');
    if (p4Data.status === 'available') {
      expect(p4Data.videos).toHaveLength(2);
      expect(p4Data.videos.map((video) => video.url)).toEqual([
        'https://www.youtube.com/watch?v=SjfNcQdeI7s',
        'https://www.youtube.com/watch?v=kHj_R8MDf0c',
      ]);
    }
    expect(getTopicVideo(4, null, 'Rectangle and Square')).toMatchObject({
      provider: 'Singapore Spontaneous Math',
      url: 'https://www.youtube.com/watch?v=u5RqXb6mXJU',
    });
    expect(getTopicVideo(4, null, 'Line Symmetry')).toMatchObject({
      provider: 'NUMBEROCK',
      url: 'https://www.youtube.com/watch?v=SJlhywRfvh8',
    });
    expect(getTopicVideo(4, null, 'Nets')).toMatchObject({
      provider: 'Singapore Spontaneous Math',
      url: 'https://www.youtube.com/watch?v=IdX3ZidXjuo',
    });
    expect(getTopicVideo(4, null, 'Four Operations')).toMatchObject({
      provider: 'NUMBEROCK',
      url: 'https://www.youtube.com/watch?v=_Vzd16NqR_U',
    });
    expect(getTopicVideo(4, null, 'Mixed Numbers and Improper Fractions')).toMatchObject({
      provider: 'Practicle Math',
      url: 'https://www.youtube.com/watch?v=Z4wC3q2c5Kk',
    });
    expect(getTopicVideo(4, null, 'Multiplication and Division')).toMatchObject({
      provider: 'Practicle Math',
      url: 'https://www.youtube.com/watch?v=AGtVPsR7YJ8',
    });
    expect(getTopicVideo(4, null, 'Factors and Multiples')).toMatchObject({
      provider: 'Practicle Math',
      url: 'https://www.youtube.com/watch?v=v4Yq_11Chwo',
    });
  });

  it('returns the matching P5 Standard number, operations, rate, angles, geometry and volume lessons', () => {
    expect(getTopicVideo(5, 'standard', 'Fraction and Division')).toMatchObject({
      provider: 'Tambuwal Maths Class',
      url: 'https://www.youtube.com/watch?v=KMKkRL0pq3c',
    });
    expect(getTopicVideo(5, 'standard', 'Numbers up to 10 million')).toMatchObject({
      provider: 'Practicle Math',
      url: 'https://www.youtube.com/watch?v=jpl12gpy9A0',
    });
    expect(getTopicVideo(5, 'foundation', 'Numbers up to 10 million')).toMatchObject({
      provider: 'Practicle Math',
      url: 'https://www.youtube.com/watch?v=jpl12gpy9A0',
    });
    expect(getTopicVideo(5, 'standard', 'Four Operations')).toMatchObject({
      provider: 'Practicle Math',
      url: 'https://www.youtube.com/watch?v=1ApORnBAPXQ',
    });
    expect(getTopicVideo(5, 'standard', 'Angles')).toMatchObject({
      provider: 'Singapore Spontaneous Math',
      url: 'https://www.youtube.com/watch?v=dioTFHUUOOw',
    });
    expect(getTopicVideo(5, 'foundation', 'Angles')).toMatchObject({
      provider: 'Singapore Spontaneous Math',
      url: 'https://www.youtube.com/watch?v=dioTFHUUOOw',
    });
    const p5Percentage = getTopicVideoState(5, 'standard', 'Percentage');
    expect(p5Percentage.status).toBe('available');
    if (p5Percentage.status === 'available') {
      expect(p5Percentage.videos).toHaveLength(2);
      expect(p5Percentage.videos.map((video) => video.url)).toEqual([
        'https://www.youtube.com/watch?v=-TpSqEcAGHE',
        'https://www.youtube.com/watch?v=XvsVuoFWXTY',
      ]);
    }
    expect(getTopicVideo(5, 'standard', 'Rate')).toMatchObject({
      provider: 'Practicle Math',
      url: 'https://www.youtube.com/watch?v=R-u5Kzof3hM',
    });
    expect(getTopicVideo(5, 'standard', 'Area of Triangle')).toMatchObject({
      provider: 'Practicle Math',
      url: 'https://www.youtube.com/watch?v=T68s40H-xig',
    });
    expect(getTopicVideo(5, 'standard', 'Parallelogram, Rhombus and Trapezium')).toMatchObject({
      provider: 'Singapore Spontaneous Math',
      url: 'https://www.youtube.com/watch?v=KOlpcKR5OKU',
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

  it('returns the matching P6 Standard operations, circle, algebra, ratio, percentage and average lessons', () => {
    expect(getTopicVideo(6, 'standard', 'Volume of Cube and Cuboid')).toMatchObject({
      provider: 'Home Campus',
      url: 'https://www.youtube.com/watch?v=kWkKGYWWGqQ',
    });
    expect(getTopicVideo(6, 'standard', 'Four Operations')).toMatchObject({
      provider: 'Practicle Math',
      url: 'https://www.youtube.com/watch?v=1ApORnBAPXQ',
    });
    const circleLessons = getTopicVideoState(6, 'standard', 'Area and Circumference of Circle');
    expect(circleLessons.status).toBe('available');
    if (circleLessons.status === 'available') {
      expect(circleLessons.videos).toHaveLength(2);
      expect(circleLessons.videos.map((video) => video.url)).toEqual([
        'https://www.youtube.com/watch?v=XPihvDrsRg4',
        'https://www.youtube.com/watch?v=wxDWyDVnp8w',
      ]);
    }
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

  it('provides exact P5 Foundation fraction lessons and P6 Foundation lessons', () => {
    const p5FoundationData = getTopicVideoState(5, 'foundation', 'Tables, Bar Graphs and Line Graphs');
    expect(p5FoundationData.status).toBe('available');
    if (p5FoundationData.status === 'available') expect(p5FoundationData.videos).toHaveLength(2);
    expect(getTopicVideo(5, 'foundation', 'Four Operations')).toMatchObject({
      provider: 'Lim Yu Su',
      url: 'https://www.youtube.com/watch?v=UjZisNqPYo4',
    });
    expect(getTopicVideo(5, 'foundation', 'Time')).toMatchObject({
      provider: 'Education Galaxy',
      url: 'https://www.youtube.com/watch?v=wwTd5qttmDg',
    });
    expect(getTopicVideo(5, 'foundation', 'Rate')).toMatchObject({
      provider: 'Practicle Math',
      url: 'https://www.youtube.com/watch?v=R-u5Kzof3hM',
    });
    expect(getTopicVideo(5, 'foundation', 'Perpendicular and Parallel Lines')).toMatchObject({
      provider: 'Home Campus',
      url: 'https://www.youtube.com/watch?v=O7wj6A4XL0M',
    });
    expect(getTopicVideo(5, 'foundation', 'Rectangle and Square')).toMatchObject({
      provider: 'Singapore Spontaneous Math',
      url: 'https://www.youtube.com/watch?v=u5RqXb6mXJU',
    });
    expect(getTopicVideo(5, 'foundation', 'Factors and Multiples')).toMatchObject({
      provider: 'Practicle Math',
      url: 'https://www.youtube.com/watch?v=v4Yq_11Chwo',
    });
    expect(getTopicVideo(5, 'foundation', 'Concepts of Fractions')).toMatchObject({
      provider: 'NUMBEROCK',
      url: 'https://www.youtube.com/watch?v=lTce7f6KGE0',
    });
    expect(getTopicVideo(5, 'foundation', 'Decimals up to 3 decimal places')).toMatchObject({
      provider: 'NUMBEROCK',
      url: 'https://www.youtube.com/watch?v=GYbmY0D_N8Y',
    });
    expect(getTopicVideo(5, 'foundation', 'Area and Perimeter')).toMatchObject({
      provider: 'iMatter SG',
      url: 'https://www.youtube.com/watch?v=7Qe36NElx3k',
    });
    expect(getTopicVideo(5, 'foundation', 'Equivalent Fractions')).toMatchObject({
      provider: 'NUMBEROCK',
      url: 'https://www.youtube.com/watch?v=vKXqzpz-G0s',
    });
    expect(getTopicVideo(5, 'foundation', 'Mixed Numbers and Improper Fractions')).toMatchObject({
      provider: 'Practicle Math',
      url: 'https://www.youtube.com/watch?v=Z4wC3q2c5Kk',
    });
    expect(getTopicVideo(6, 'foundation', 'Four Operations')).toMatchObject({
      provider: 'Practicle Math',
      url: 'https://www.youtube.com/watch?v=1ApORnBAPXQ',
    });
    expect(getTopicVideo(6, 'foundation', 'Multiplication and Division')).toMatchObject({
      provider: 'Singapore Math Guru',
      url: 'https://www.youtube.com/watch?v=gYifKEbRStc',
    });
    const p6FoundationPercentage = getTopicVideoState(6, 'foundation', 'Percentage');
    expect(p6FoundationPercentage.status).toBe('available');
    if (p6FoundationPercentage.status === 'available') {
      expect(p6FoundationPercentage.videos).toHaveLength(2);
    }
    expect(getTopicVideo(6, 'foundation', 'Pie Charts')).toMatchObject({
      provider: 'Nithin Academy',
      url: 'https://www.youtube.com/watch?v=oMXKo3-ieBI',
    });
    expect(getTopicVideo(6, 'foundation', 'Rectangle, Square and Triangle')).toMatchObject({
      provider: 'Home Campus',
      url: 'https://www.youtube.com/watch?v=vgvIoZ-Up-0',
    });
    expect(getTopicVideo(6, 'foundation', 'Area of Triangle')).toMatchObject({
      provider: 'Practicle Math',
      url: 'https://www.youtube.com/watch?v=T68s40H-xig',
    });
    expect(getTopicVideo(6, 'foundation', 'Volume of Cube and Cuboid')).toMatchObject({
      provider: 'Home Campus',
      url: 'https://www.youtube.com/watch?v=kWkKGYWWGqQ',
    });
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
    expect(getTopicVideo(5, 'foundation', 'Rate')).toMatchObject({
      provider: 'Practicle Math',
      url: 'https://www.youtube.com/watch?v=R-u5Kzof3hM',
    });
    expect(getTopicVideo(5, 'foundation', 'Area of Triangle')).toBeNull();
    expect(getTopicVideo(6, 'foundation', 'Algebra')).toBeNull();
    expect(getTopicVideo(6, 'foundation', 'Ratio')).toBeNull();
    expect(getTopicVideo(6, 'foundation', 'Percentage')).toMatchObject({
      provider: 'Home Campus',
      url: 'https://www.youtube.com/watch?v=-TpSqEcAGHE',
    });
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
          expect(state.videos.length).toBeGreaterThan(0);
          for (const video of state.videos) {
            expect(video.url).toMatch(/^https:\/\/www\.youtube\.com\/watch\?v=/);
            expect(video.title.length).toBeGreaterThan(0);
            expect(video.provider.length).toBeGreaterThan(0);
          }
        } else {
          expect(state.status).toBe('coming-soon');
        }
      }
    }
    expect(topicCount).toBe(85);
    expect(availableCount).toBe(85);
  });
});
