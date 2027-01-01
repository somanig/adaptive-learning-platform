import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import { featuresApi, type UpdateItem } from '../lib/featuresApi';
import './UpdatesPanel.css';

type Props = {
  user: User;
  onClose?: () => void;
};

const audiences = [
  { value: 'all', label: 'all' },
  { value: 'student', label: 'student' },
  { value: 'parent', label: 'parent' },
  { value: 'teacher', label: 'teacher' },
] as const;

function audienceLabel(value: string) {
  return audiences.find((item) => item.value === value)?.label ?? value;
}

function UpdateRow({ item }: { item: UpdateItem }) {
  return (
    <article className="mh-updates-item">
      <div className="mh-updates-item-head">
        <strong>{item.title}</strong>
        <span className="mh-updates-tag">{audienceLabel(item.audience)}</span>
      </div>
      <p>{item.body}</p>
    </article>
  );
}

export default function UpdatesPanel({ user, onClose }: Props) {
  const [updates, setUpdates] = useState<UpdateItem[]>([]);
  const [canPost, setCanPost] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [audience, setAudience] = useState('all');
  const [kind, setKind] = useState<'update' | 'upcoming'>('update');
  const [posting, setPosting] = useState(false);

  const load = useCallback(
    async (showSpinner: boolean) => {
      if (showSpinner) setLoading(true);
      try {
        const data = await featuresApi.updates(user);
        setUpdates(data.updates);
        setCanPost(data.canPost);
        setError('');
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Could not load updates.');
      } finally {
        if (showSpinner) setLoading(false);
      }
    },
    [user],
  );

  useEffect(() => {
    void load(true);
  }, [load]);

  async function handlePost(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedTitle = title.trim();
    const trimmedBody = body.trim();
    setNotice('');
    if (!trimmedTitle || !trimmedBody) {
      setError('Add a title and a message before posting.');
      return;
    }
    setPosting(true);
    setError('');
    try {
      await featuresApi.postUpdate(user, {
        title: trimmedTitle,
        body: trimmedBody,
        audience,
        kind,
      });
      setTitle('');
      setBody('');
      setAudience('all');
      setKind('update');
      setNotice('Update posted.');
      await load(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not post the update.');
    } finally {
      setPosting(false);
    }
  }

  const upcoming = updates.filter((item) => item.kind === 'upcoming');
  const rest = updates.filter((item) => item.kind !== 'upcoming');
  const isEmpty = !loading && !error && updates.length === 0;

  return (
    <section className="mh-updates-panel" aria-label="Updates">
      <header className="mh-updates-head">
        <div>
          <p className="mh-eyebrow">UPDATES</p>
          <h2>What&rsquo;s new</h2>
        </div>
        {onClose ? (
          <button type="button" className="mh-updates-close" aria-label="Close updates" onClick={onClose}>
            ×
          </button>
        ) : null}
      </header>

      <div className="mh-updates-scroll">
        {notice ? (
          <p className="mh-updates-notice" role="status" aria-live="polite">
            {notice}
          </p>
        ) : null}

        {error ? (
          <p className="mh-error mh-updates-error" role="alert">
            {error}
          </p>
        ) : null}

        {loading ? <p className="mh-muted mh-updates-muted">Loading updates…</p> : null}

        {isEmpty ? (
          <p className="mh-updates-empty">Nothing new right now</p>
        ) : (
          <>
            {upcoming.length > 0 ? (
              <div className="mh-updates-group">
                <p className="mh-updates-group-title">Coming up</p>
                {upcoming.map((item) => (
                  <UpdateRow item={item} key={item.id} />
                ))}
              </div>
            ) : null}
            {rest.length > 0 ? (
              <div className="mh-updates-group">
                {upcoming.length > 0 ? <p className="mh-updates-group-title">Latest</p> : null}
                {rest.map((item) => (
                  <UpdateRow item={item} key={item.id} />
                ))}
              </div>
            ) : null}
          </>
        )}

        {canPost ? (
          <form className="mh-updates-form" onSubmit={(event) => void handlePost(event)}>
            <p className="mh-updates-group-title">Post an update</p>

            <label className="mh-updates-label" htmlFor="mh-updates-title">
              Title
            </label>
            <input
              id="mh-updates-title"
              className="mh-updates-input"
              type="text"
              value={title}
              maxLength={120}
              onChange={(event) => setTitle(event.target.value)}
              disabled={posting}
            />

            <label className="mh-updates-label" htmlFor="mh-updates-body">
              Message
            </label>
            <textarea
              id="mh-updates-body"
              className="mh-updates-input mh-updates-textarea"
              rows={3}
              value={body}
              maxLength={2000}
              onChange={(event) => setBody(event.target.value)}
              disabled={posting}
            />

            <div className="mh-updates-form-row">
              <div className="mh-updates-field">
                <label className="mh-updates-label" htmlFor="mh-updates-audience">
                  Audience
                </label>
                <select
                  id="mh-updates-audience"
                  className="mh-updates-input"
                  value={audience}
                  onChange={(event) => setAudience(event.target.value)}
                  disabled={posting}
                >
                  {audiences.map((item) => (
                    <option value={item.value} key={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mh-updates-field">
                <label className="mh-updates-label" htmlFor="mh-updates-kind">
                  Kind
                </label>
                <select
                  id="mh-updates-kind"
                  className="mh-updates-input"
                  value={kind}
                  onChange={(event) => setKind(event.target.value === 'upcoming' ? 'upcoming' : 'update')}
                  disabled={posting}
                >
                  <option value="update">update</option>
                  <option value="upcoming">upcoming</option>
                </select>
              </div>
            </div>

            <button type="submit" className="mh-button-primary mh-updates-post" disabled={posting}>
              {posting ? 'Posting…' : 'Post'}
            </button>
          </form>
        ) : null}
      </div>
    </section>
  );
}
