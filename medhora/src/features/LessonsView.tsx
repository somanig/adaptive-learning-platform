import { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { featuresApi, type Materials } from '../lib/featuresApi';
import './LessonsView.css';

type Props = { user: User };

export default function LessonsView({ user }: Props) {
  const [materials, setMaterials] = useState<Materials | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await featuresApi.materials(user);
      setMaterials(data);
    } catch (cause) {
      setMaterials(null);
      setError(cause instanceof Error ? cause.message : 'Could not load your teaching videos.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  const methods = materials?.methods ?? [];
  const lessons = materials?.lessons ?? [];
  const examples = materials?.examples ?? [];
  const intro = materials
    ? `Videos and worked examples below are matched to your saved Primary ${materials.level} level.`
    : 'Videos and worked examples are matched to your saved Primary level.';

  return (
    <div className="mh-lessons">
      <div className="mh-page-heading">
        <p className="mh-eyebrow">WATCH &amp; LEARN</p>
        <h1>Teaching videos</h1>
        <p>{intro}</p>
      </div>

      {loading ? (
        <p className="mh-muted mh-lessons-status" role="status">
          Loading your videos and worked examples…
        </p>
      ) : null}

      {!loading && error ? (
        <div className="mh-lessons-error-block">
          <p className="mh-error" role="alert">
            {error}
          </p>
          <button type="button" className="mh-button-primary mh-lessons-retry" onClick={() => void load()}>
            Try again
          </button>
        </div>
      ) : null}

      {!loading && !error && materials ? (
        <>
          {methods.length > 0 ? (
            <section className="mh-lessons-methods" aria-labelledby="mh-lessons-methods-title">
              <div className="mh-lessons-methods-head">
                <p className="mh-eyebrow">HOW WE PRACTISE</p>
                <h2 id="mh-lessons-methods-title">Practice methods</h2>
              </div>
              <ul className="mh-lessons-methods-list">
                {methods.map((method) => (
                  <li className="mh-lessons-method" key={method.method}>
                    <span className="mh-lessons-method-label">{method.label}</span>
                    <p className="mh-lessons-method-blurb">{method.blurb}</p>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section className="mh-lessons-section" aria-labelledby="mh-lessons-watch-title">
            <div className="mh-lessons-section-head">
              <div>
                <p className="mh-eyebrow">TEACHING VIDEOS</p>
                <h2 id="mh-lessons-watch-title">Watch</h2>
              </div>
              {lessons.length > 0 ? (
                <span className="mh-lessons-count">
                  {lessons.length} {lessons.length === 1 ? 'video' : 'videos'}
                </span>
              ) : null}
            </div>

            {lessons.length === 0 ? (
              <div className="mh-empty-inline">
                <span aria-hidden="true">▶</span>
                <div>
                  <strong>No videos for this level yet</strong>
                  <p>Teaching videos for your saved level will appear here as soon as they are added.</p>
                </div>
              </div>
            ) : (
              <ul className="mh-lessons-video-grid">
                {lessons.map((lesson) => (
                  <li className="mh-lessons-video-card" key={lesson.id}>
                    <strong className="mh-lessons-video-title">{lesson.title}</strong>
                    <div className="mh-lessons-video-meta">
                      <span className="mh-lessons-pill">{lesson.provider}</span>
                      <span className="mh-lessons-minutes">{lesson.minutes} min</span>
                    </div>
                    <p className="mh-lessons-video-blurb">{lesson.blurb}</p>
                    <a
                      className="mh-lessons-video-link"
                      href={lesson.url}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`Open the video: ${lesson.title}`}
                    >
                      Open the video<span aria-hidden="true">→</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="mh-lessons-section" aria-labelledby="mh-lessons-examples-title">
            <div className="mh-lessons-section-head">
              <div>
                <p className="mh-eyebrow">SEE THE WORKING</p>
                <h2 id="mh-lessons-examples-title">Worked examples</h2>
              </div>
              {examples.length > 0 ? (
                <span className="mh-lessons-count">
                  {examples.length} {examples.length === 1 ? 'example' : 'examples'}
                </span>
              ) : null}
            </div>

            {examples.length === 0 ? (
              <div className="mh-empty-inline">
                <span aria-hidden="true">✎</span>
                <div>
                  <strong>No worked examples for this level yet</strong>
                  <p>Step-by-step examples for your saved level will appear here as soon as they are added.</p>
                </div>
              </div>
            ) : (
              <div className="mh-lessons-examples">
                {examples.map((example) => (
                  <article className="mh-lessons-example" key={example.id}>
                    <h3 className="mh-lessons-example-title">{example.title}</h3>
                    <p className="mh-lessons-prompt">{example.prompt}</p>
                    <ol className="mh-lessons-steps">
                      {example.steps.map((step, index) => (
                        <li key={`${example.id}-step-${index}`}>{step}</li>
                      ))}
                    </ol>
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}
