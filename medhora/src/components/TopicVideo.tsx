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
  '5|standard|Rate': {
    title: 'Primary 5 Math Question on Rate',
    description: 'A short Singapore Maths worked example showing how quantities are related in a rate problem.',
    provider: 'Practicle Math',
    url: 'https://www.youtube.com/watch?v=R-u5Kzof3hM',
  },
  '5|standard|Area of Triangle': {
    title: 'Area of Triangle Question for Primary 5',
    description: 'A worked Primary 5 example applying the area of a triangle.',
    provider: 'Practicle Math',
    url: 'https://www.youtube.com/watch?v=T68s40H-xig',
  },
  '6|standard|Algebra': {
    title: 'PSLE Primary 6 Maths: Algebra Made Easy',
    description: 'A Singapore Primary 6 introduction to algebraic expressions and equations.',
    provider: 'Practicle Math',
    url: 'https://www.youtube.com/watch?v=nrRW3yotQNk',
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
