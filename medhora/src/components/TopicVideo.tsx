import './TopicVideo.css';

export type TopicVideoDetails = {
  title: string;
  description: string;
  provider: string;
  url: string;
};

type TopicVideoProps = {
  level: number;
  pathway: 'standard' | 'foundation' | null;
  topic: string;
};

const topicVideos: Record<string, TopicVideoDetails> = {
  '6|standard|Algebra': {
    title: 'How to write basic expressions with variables',
    description: 'A short introduction to variables and writing algebraic expressions.',
    provider: 'Khan Academy',
    url: 'https://www.youtube.com/watch?v=640-86yn2wM',
  },
};

export function getTopicVideo(
  level: number,
  pathway: 'standard' | 'foundation' | null,
  topic: string,
): TopicVideoDetails | null {
  const curriculumPathway = level >= 5 ? pathway ?? 'standard' : 'common';
  return topicVideos[`${level}|${curriculumPathway}|${topic}`] ?? null;
}

export default function TopicVideo({ level, pathway, topic }: TopicVideoProps) {
  if (!topic) return null;

  const video = getTopicVideo(level, pathway, topic);

  return (
    <section className="mh-topic-video" aria-labelledby="mh-topic-video-title">
      <div className="mh-topic-video-heading">
        <div>
          <p className="mh-topic-video-eyebrow">LEARN BEFORE YOU PRACTISE</p>
          <h2 id="mh-topic-video-title">Watch a topic video</h2>
        </div>
        <span className="mh-topic-video-duration">{video ? 'Video lesson' : 'Coming soon'}</span>
      </div>
      {video ? (
        <a
          className="mh-topic-video-link"
          href={video.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Watch ${video.title} on ${video.provider} (opens in a new tab)`}
        >
          <span className="mh-topic-video-play" aria-hidden="true">▶</span>
          <span className="mh-topic-video-copy">
            <strong>{video.title}</strong>
            <span>{video.description}</span>
            <small>{video.provider} · Opens in a new tab</small>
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
