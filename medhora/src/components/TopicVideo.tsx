import './TopicVideo.css';

export type TopicVideoDetails = {
  title: string;
  description: string;
  provider: string;
  url: string;
};

export type TopicVideoState =
  | { status: 'available'; video: TopicVideoDetails }
  | { status: 'coming-soon' };

type TopicVideoProps = {
  level: number;
  pathway: 'standard' | 'foundation' | null;
  topic: string;
};

const topicVideos: Record<string, TopicVideoDetails> = {
  '1|common|Numbers up to 100': {
    title: 'Primary 1: Numbers to 100',
    description: 'Practise counting, place value, comparing numbers and number bonds up to 100.',
    provider: 'Singapore Spontaneous Math',
    url: 'https://www.youtube.com/watch?v=dw60qbCbc7U',
  },
  '1|common|Money': {
    title: 'Primary 1: Money',
    description: 'Learn to recognise Singapore currency, count coins and notes, and work with simple money amounts.',
    provider: 'Singapore Spontaneous Math',
    url: 'https://www.youtube.com/watch?v=FDavAug1mZA',
  },
  '1|common|Addition and Subtraction': {
    title: 'Primary 1 Maths: Number Bonds Made Easy',
    description: 'Learn how number bonds show parts and wholes, and how they help with addition and subtraction.',
    provider: 'Practicle Math',
    url: 'https://www.youtube.com/watch?v=uWjFOu5HJ5s',
  },
  '2|common|Fraction of a Whole': {
    title: 'Fractions Song For Kids',
    description: 'A short animated introduction to fractions and parts of a whole.',
    provider: 'NUMBEROCK',
    url: 'https://www.youtube.com/watch?v=lTce7f6KGE0',
  },
  '2|common|Money': {
    title: 'Primary 2: Money',
    description: 'Practise counting dollars and cents, converting amounts and comparing money values.',
    provider: 'Singapore Spontaneous Math',
    url: 'https://www.youtube.com/watch?v=geLtuQFeYU4',
  },
  '2|common|Time': {
    title: 'Primary 2: Time',
    description: 'Learn to tell time to the minute, measure duration and convert hours and minutes.',
    provider: 'Singapore Spontaneous Math',
    url: 'https://www.youtube.com/watch?v=i40MS4Vysiw',
  },
  '2|common|3D Shapes': {
    title: '3D Shapes Song For Kids',
    description: 'An animated introduction to spheres, cylinders, pyramids, cubes and cones.',
    provider: 'NUMBEROCK',
    url: 'https://www.youtube.com/watch?v=ZnZYK83utu0',
  },
  '3|common|Numbers up to 10 000': {
    title: 'Numbers to 10 000',
    description: 'A Primary 3 lesson on numbers up to ten thousand.',
    provider: 'Maths Made Easy',
    url: 'https://www.youtube.com/watch?v=hkpiNB4jwKM',
  },
  '3|common|Area and Perimeter': {
    title: 'Grade 3 Area and Perimeter',
    description: 'A Primary 3 lesson introducing area and perimeter.',
    provider: 'Maths Made Easy',
    url: 'https://www.youtube.com/watch?v=44qCJDrmjLU',
  },
  '4|common|Factors and Multiples': {
    title: 'How to Find Factors of a Number',
    description: 'A Primary 4 lesson showing how to identify the factors of a number with worked examples.',
    provider: 'Practicle Math',
    url: 'https://www.youtube.com/watch?v=v4Yq_11Chwo',
  },
  '5|standard|Rate': {
    title: 'Primary 5 Math Question on Rate',
    description: 'A short Singapore Maths worked example showing how quantities are related in a rate problem.',
    provider: 'Practicle Math',
    url: 'https://www.youtube.com/watch?v=R-u5Kzof3hM',
  },
  '5|standard|Triangle': {
    title: 'Primary 5: Different Types of Triangles',
    description: 'Learn the properties of isosceles, equilateral and right-angled triangles.',
    provider: 'Home Campus',
    url: 'https://www.youtube.com/watch?v=iFyFfdd1ZWE',
  },
  '5|standard|Volume of Cube and Cuboid': {
    title: 'Primary 5: Volume of Cubes and Cuboids',
    description: 'Understand how the volume formula for cubes and cuboids is built and applied.',
    provider: 'Home Campus',
    url: 'https://www.youtube.com/watch?v=kWkKGYWWGqQ',
  },
  '5|foundation|Volume of Cube and Cuboid': {
    title: 'Primary 5: Volume of Cubes and Cuboids',
    description: 'Understand how the volume formula for cubes and cuboids is built and applied.',
    provider: 'Home Campus',
    url: 'https://www.youtube.com/watch?v=kWkKGYWWGqQ',
  },
  '5|standard|Area of Triangle': {
    title: 'Area of Triangle Question for Primary 5',
    description: 'A worked Primary 5 example applying the area of a triangle.',
    provider: 'Practicle Math',
    url: 'https://www.youtube.com/watch?v=T68s40H-xig',
  },
  '6|standard|Special Quadrilaterals': {
    title: 'Finding Unknown Angles in Composite Figures',
    description: 'A Primary 6 lesson using angle properties of triangles, squares, rectangles, parallelograms, rhombuses and trapeziums.',
    provider: 'Home Campus',
    url: 'https://www.youtube.com/watch?v=vgvIoZ-Up-0',
  },
  '6|standard|Algebra': {
    title: 'What Is Algebra and Algebraic Expressions?',
    description: 'A short Primary 6 lesson introducing variables and writing algebraic expressions.',
    provider: 'Home Campus',
    url: 'https://www.youtube.com/watch?v=BzOICjzvvJk',
  },
  '6|standard|Percentage': {
    title: 'Finding the Whole Given a Part and a Percentage',
    description: 'A Primary 6 worked lesson on finding a whole when its part and percentage are known.',
    provider: 'Home Campus',
    url: 'https://www.youtube.com/watch?v=rO4Fv51qOX0',
  },
  '6|standard|Average of a Set of Data': {
    title: 'What Is Average?',
    description: 'A short visual lesson explaining what an average means and how to calculate it.',
    provider: 'Home Campus',
    url: 'https://www.youtube.com/watch?v=-UWN1jGeprk',
  },
  '6|foundation|Fraction and Division': {
    title: 'How to Divide a Proper Fraction by a Whole Number',
    description: 'A Primary 6 visual lesson on sharing a fraction equally and dividing fractions by whole numbers.',
    provider: 'Home Campus',
    url: 'https://www.youtube.com/watch?v=_gA_58BVrlk',
  },
  '6|foundation|Average of a Set of Data': {
    title: 'What Is Average?',
    description: 'A short visual lesson explaining what an average means and how to calculate it.',
    provider: 'Home Campus',
    url: 'https://www.youtube.com/watch?v=-UWN1jGeprk',
  },
  '6|standard|Ratio': {
    title: 'Ratios Song',
    description: 'An animated song introducing ratios, comparing quantities and simplifying ratios.',
    provider: 'NUMBEROCK',
    url: 'https://www.youtube.com/watch?v=zTiw-uP8q5w',
  },
};

function getCurriculumPathway(level: number, pathway: 'standard' | 'foundation' | null): string {
  return level >= 5 ? pathway ?? 'standard' : 'common';
}

export function getTopicVideoState(
  level: number,
  pathway: 'standard' | 'foundation' | null,
  topic: string,
): TopicVideoState {
  const key = `${level}|${getCurriculumPathway(level, pathway)}|${topic}`;
  const video = topicVideos[key];
  return video ? { status: 'available', video } : { status: 'coming-soon' };
}

export function getTopicVideo(
  level: number,
  pathway: 'standard' | 'foundation' | null,
  topic: string,
): TopicVideoDetails | null {
  const state = getTopicVideoState(level, pathway, topic);
  return state.status === 'available' ? state.video : null;
}

export default function TopicVideo({ level, pathway, topic }: TopicVideoProps) {
  if (!topic) return null;

  const state = getTopicVideoState(level, pathway, topic);

  return (
    <section className="mh-topic-video" aria-labelledby="mh-topic-video-title">
      <div className="mh-topic-video-heading">
        <div>
          <p className="mh-topic-video-eyebrow">LEARN BEFORE YOU PRACTISE</p>
          <h2 id="mh-topic-video-title">Watch a topic video</h2>
        </div>
        <span className="mh-topic-video-status">
          {state.status === 'available' ? 'Video lesson' : 'Coming soon'}
        </span>
      </div>
      {state.status === 'available' ? (
        <a
          className="mh-topic-video-link"
          href={state.video.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Watch ${state.video.title} on ${state.video.provider} (opens in a new tab)`}
        >
          <span className="mh-topic-video-play" aria-hidden="true">▶</span>
          <span className="mh-topic-video-copy">
            <strong>{state.video.title}</strong>
            <span>{state.video.description}</span>
            <small>{state.video.provider} · Opens in a new tab</small>
          </span>
          <span className="mh-topic-video-arrow" aria-hidden="true">↗</span>
        </a>
      ) : (
        <p className="mh-topic-video-empty">
          We are preparing a lesson for this exact topic. No unrelated video will be shown.
        </p>
      )}
    </section>
  );
}
