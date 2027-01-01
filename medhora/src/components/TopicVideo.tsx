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
  '2|common|Numbers up to 1000': {
    title: 'Number Patterns for Grade 2',
    description: 'A short lesson on recognising and extending number patterns.',
    provider: 'Maths Made Easy',
    url: 'https://www.youtube.com/watch?v=UPBj8EEBkp8',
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
  '6|standard|Algebra': {
    title: 'How to write basic expressions with variables',
    description: 'A short introduction to variables and writing algebraic expressions.',
    provider: 'Khan Academy',
    url: 'https://www.youtube.com/watch?v=640-86yn2wM',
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
  '6|standard|Ratio': {
    title: 'Ratios Song',
    description: 'An animated song introducing ratios, comparing quantities and simplifying ratios.',
    provider: 'NUMBEROCK',
    url: 'https://www.youtube.com/watch?v=zTiw-uP8q5w',
  },
};

export function getTopicVideoState(
  level: number,
  pathway: 'standard' | 'foundation' | null,
  topic: string,
): TopicVideoState {
  const curriculumPathway = level >= 5 ? pathway ?? 'standard' : 'common';
  const video = topicVideos[`${level}|${curriculumPathway}|${topic}`];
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
        <span className="mh-topic-video-duration">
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
          We are building a lesson for this exact topic. No unrelated videos will be shown.
        </p>
      )}
    </section>
  );
}
