import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { featuresApi, type Story, type StorySummary } from '../lib/featuresApi';
import './StoriesView.css';

type Props = { user: User };

function messageOf(cause: unknown, fallback: string): string {
  return cause instanceof Error && cause.message.trim() ? cause.message : fallback;
}

function paragraphsOf(body: string): string[] {
  return body
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

function minutesLabel(minutes: number): string {
  return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`;
}

export default function StoriesView(props: Props) {
  const { user } = props;

  const [stories, setStories] = useState<StorySummary[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>('');
  const [active, setActive] = useState<Story | null>(null);
  const [openingId, setOpeningId] = useState<string>('');
  const [storyError, setStoryError] = useState<string>('');

  // Only the newest open request is allowed to update the screen.
  const requestRef = useRef<number>(0);
  const readingHeadingRef = useRef<HTMLHeadingElement>(null);

  const loadStories = useCallback(() => {
    let live = true;
    setLoading(true);
    setError('');
    featuresApi
      .stories(user)
      .then((data) => {
        if (live) setStories(data.stories);
      })
      .catch((cause: unknown) => {
        if (live) setError(messageOf(cause, 'We could not load your stories just now.'));
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [user]);

  useEffect(() => loadStories(), [loadStories]);

  // Move the reader's focus to the story title once the reading panel opens.
  useEffect(() => {
    if (active) readingHeadingRef.current?.focus();
  }, [active]);

  function openStory(story: StorySummary) {
    const request = requestRef.current + 1;
    requestRef.current = request;
    setOpeningId(story.id);
    setStoryError('');
    setActive(null);
    featuresApi
      .readStory(user, story.id)
      .then((data) => {
        if (requestRef.current !== request) return;
        setActive(data.story);
        setStories((current) =>
          current.map((item) =>
            item.id === story.id && !item.readAt ? { ...item, readAt: new Date().toISOString() } : item,
          ),
        );
      })
      .catch((cause: unknown) => {
        if (requestRef.current !== request) return;
        setStoryError(messageOf(cause, 'We could not open that story. Please try again.'));
      })
      .finally(() => {
        if (requestRef.current !== request) return;
        setOpeningId('');
      });
  }

  function backToStories() {
    requestRef.current += 1;
    setActive(null);
    setOpeningId('');
    setStoryError('');
  }

  const readingParagraphs = active ? paragraphsOf(active.body) : [];

  return (
    <div className="mh-stories">
      <div className="mh-page-heading">
        <p className="mh-eyebrow">READ &amp; THINK</p>
        <h1>Stories</h1>
        <p>Short maths stories matched to your level. Read one, then look for the maths hidden inside it.</p>
      </div>

      {active ? (
        <section className="mh-stories-reading" aria-labelledby="mh-stories-reading-title">
          <div className="mh-stories-reading-head">
            <p className="mh-eyebrow">READ &amp; THINK</p>
            <h2 id="mh-stories-reading-title" ref={readingHeadingRef} tabIndex={-1}>
              {active.title}
            </h2>
            <p className="mh-stories-reading-meta">{minutesLabel(active.minutes)} read · Maths story</p>
          </div>
          <div className="mh-stories-body">
            {readingParagraphs.length > 0 ? (
              readingParagraphs.map((paragraph, index) => <p key={`${active.id}-${index}`}>{paragraph}</p>)
            ) : (
              <p className="mh-stories-body-empty">This story has no text yet. Please choose another story.</p>
            )}
          </div>
          <div className="mh-stories-reading-foot">
            <button type="button" className="mh-outline-button" onClick={backToStories}>
              <span aria-hidden="true">←</span> Back to stories
            </button>
          </div>
        </section>
      ) : (
        <>
          {loading && <p className="mh-muted">Loading your stories…</p>}

          {!loading && error && (
            <div className="mh-stories-error-card">
              <p className="mh-error" role="alert">
                {error}
              </p>
              <button type="button" className="mh-outline-button" onClick={loadStories}>
                Try again
              </button>
            </div>
          )}

          {!loading && !error && stories.length === 0 && (
            <div className="mh-empty-inline">
              <span aria-hidden="true">▤</span>
              <div>
                <strong>No stories yet</strong>
                <p>New maths stories appear here as they are added for your level.</p>
              </div>
            </div>
          )}

          {!loading && stories.length > 0 && (
            <div className="mh-stories-grid">
              {stories.map((story) => (
                <button
                  key={story.id}
                  type="button"
                  className="mh-stories-card"
                  onClick={() => openStory(story)}
                  aria-label={`Open story: ${story.title}, ${minutesLabel(story.minutes)}${story.readAt ? ', already read' : ''}`}
                  disabled={openingId === story.id}
                >
                  <span className="mh-stories-card-top">
                    <span className="mh-stories-minutes">{minutesLabel(story.minutes)}</span>
                    {story.readAt ? <span className="mh-stories-pill">Read</span> : null}
                  </span>
                  <strong className="mh-stories-title">{story.title}</strong>
                  <span className="mh-stories-summary">{story.summary}</span>
                  <span className="mh-stories-cta">
                    {openingId === story.id ? 'Opening…' : 'Open story →'}
                  </span>
                </button>
              ))}
            </div>
          )}

          <div className="mh-stories-messages">
            {openingId && (
              <p className="mh-stories-notice" role="status" aria-live="polite">
                Opening your story…
              </p>
            )}
            {storyError && (
              <p className="mh-error mh-stories-alert" role="alert">
                {storyError}
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
