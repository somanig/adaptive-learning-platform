import { useCallback, useEffect, useState } from 'react';
import { useDialogFocus } from '../lib/dialogFocus';
import ReadAloudButton from './ReadAloudButton';
import {
  completeChapter, fetchStories, friendlyError, saveReadingPosition, unlockChapter, WorldRequestError,
  type StoriesPayload, type StoryChapterState, type WorldProps,
} from '../lib/worldApi';

export default function StoryLibrary({ user, wallet, onWalletChange, onToast, onNavigate }: WorldProps) {
  const [data, setData] = useState<StoriesPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [openChapter, setOpenChapter] = useState<StoryChapterState | null>(null);
  const closeChapter = useCallback(() => setOpenChapter(null), []);
  const chapterDialog = useDialogFocus(Boolean(openChapter), closeChapter);
  const [part, setPart] = useState(0);
  const [finishMessage, setFinishMessage] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const payload = await fetchStories(user);
      setData(payload);
      onWalletChange(payload.wallet);
    } catch (cause) {
      setError(friendlyError(cause));
    } finally {
      setLoading(false);
    }
  }, [user, onWalletChange]);

  useEffect(() => { void load(); }, [load]);

  async function unlock(chapter: StoryChapterState) {
    setBusy(chapter.id);
    try {
      const result = await unlockChapter(user, chapter.id);
      onWalletChange({ ...(wallet ?? { balance: 0, lifetimeEarned: 0, lifetimeSpent: 0 }), balance: result.balance });
      onToast(result.charged > 0 ? `Chapter unlocked for ${result.charged} points.` : 'Chapter unlocked.');
      await load();
    } catch (cause) {
      if (cause instanceof WorldRequestError && typeof cause.body.balance === 'number') {
        onWalletChange({ ...(wallet ?? { balance: 0, lifetimeEarned: 0, lifetimeSpent: 0 }), balance: cause.body.balance });
      }
      onToast(friendlyError(cause));
    } finally {
      setBusy('');
    }
  }

  async function openReader(chapter: StoryChapterState) {
    setOpenChapter(chapter);
    setPart(chapter.furthestParagraph);
    setFinishMessage('');
    if (!chapter.unlocked) return;
    try {
      await saveReadingPosition(user, chapter.id, chapter.furthestParagraph);
    } catch {
      // Reading still works if saving the position fails; the next step retries.
    }
  }

  async function nextPart() {
    if (!openChapter) return;
    const next = Math.min(part + 1, openChapter.paragraphs.length - 1);
    setPart(next);
    try {
      await saveReadingPosition(user, openChapter.id, next);
    } catch (cause) {
      onToast(friendlyError(cause));
    }
  }

  async function finish() {
    if (!openChapter) return;
    setBusy(openChapter.id);
    try {
      const result = await completeChapter(user, openChapter.id);
      onWalletChange({ ...(wallet ?? { balance: 0, lifetimeEarned: 0, lifetimeSpent: 0 }), balance: result.balance });
      setFinishMessage(result.duplicate
        ? 'You already finished this chapter.'
        : `${result.message}${result.keeperBonus ? ` Story keeper bonus: ${result.keeperBonus} points.` : ''}`);
      // The reader was opened with a snapshot of the chapter, so it has to learn
      // that the chapter is finished; otherwise it keeps offering "Finish chapter".
      setOpenChapter((current) => (current ? { ...current, completed: true } : current));
      onToast(result.message);
      await load();
    } catch (cause) {
      onToast(friendlyError(cause));
    } finally {
      setBusy('');
    }
  }

  const balance = wallet?.balance ?? data?.wallet.balance ?? 0;
  const atLastPart = openChapter ? part >= openChapter.paragraphs.length - 1 : false;
  const noteFor = (chapter: StoryChapterState) => {
    if (chapter.completed) return 'Finished · reward already added';
    if (chapter.unlocked && chapter.furthestParagraph > 0) {
      return `Saved at part ${Math.min(chapter.furthestParagraph + 1, chapter.paragraphs.length)} of ${chapter.paragraphs.length}`;
    }
    return `${chapter.paragraphs.length} short parts · +${chapter.reward} points when finished`;
  };

  return (
    <div className="w-page">
      <div className="w-page-heading">
        <div>
          <p className="mh-eyebrow">SHORT MATHS STORIES</p>
          <h1>Stories</h1>
          <p>Read a little at a time. Each chapter you finish adds points to your wallet and a treat for your pet.</p>
        </div>
        <button className="w-button-soft" onClick={() => onNavigate('Pet shop')}>Visit the pet shop</button>
      </div>

      <div className="w-wallet-strip">
        <span className="w-wallet-coin" aria-hidden="true">◉</span>
        <div><strong>{balance} points</strong><small>Chapter rewards and pet treats use the same wallet.</small></div>
        {data && <span className="w-wallet-note">{data.completedCount} of {data.totalChapters} chapters finished</span>}
      </div>

      {loading && <p className="w-status" role="status">Loading stories…</p>}
      {error && <div className="w-notice is-error" role="alert"><strong>Stories are unavailable</strong><p>{error}</p><button className="w-button-soft" onClick={() => void load()}>Try again</button></div>}

      {!loading && !error && data && (
        <div className="w-story-grid">
          {data.chapters.map((chapter) => (
            <article className={`w-story-card ${chapter.completed ? 'is-done' : ''}`} key={chapter.id}>
              <div className="w-story-art" aria-hidden="true">{chapter.completed ? '✓' : `0${chapter.chapter}`}</div>
              <div className="w-story-body">
                <p className="mh-eyebrow">CHAPTER {chapter.chapter}</p>
                <h2>{chapter.title}</h2>
                <p>{chapter.preview}</p>
                <small>{noteFor(chapter)}</small>
                {chapter.unlocked ? (
                  <button className="w-button-soft" onClick={() => void openReader(chapter)}>
                    {chapter.completed ? 'Read again' : chapter.furthestParagraph > 0 ? 'Continue chapter' : 'Read chapter'}
                  </button>
                ) : (
                  <button
                    className="w-button-primary"
                    disabled={busy === chapter.id}
                    onClick={() => void unlock(chapter)}
                  >
                    {busy === chapter.id
                      ? 'Unlocking…'
                      : balance >= chapter.cost
                        ? `Unlock chapter · ${chapter.cost} pts`
                        : `Need ${chapter.cost - balance} more pts`}
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {openChapter && (
        <div
          className="w-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => { if (event.target === event.currentTarget) closeChapter(); }}
        >
          <section className="w-modal" role="dialog" aria-modal="true" aria-labelledby="w-story-title" ref={chapterDialog} tabIndex={-1}>
            <div className="w-modal-heading">
              <div>
                <p className="mh-eyebrow">CHAPTER {openChapter.chapter}</p>
                <h2 id="w-story-title">{openChapter.title}</h2>
              </div>
              <button aria-label="Close chapter" onClick={closeChapter}>×</button>
            </div>
            <ReadAloudButton text={openChapter.paragraphs[part] ?? openChapter.paragraphs[0] ?? ''} label="Read this part aloud" />
            <div className="w-story-text">
              {openChapter.paragraphs.slice(0, part + 1).map((paragraph, index) => (
                <p key={index} className={index === part ? 'is-current' : ''}>{paragraph}</p>
              ))}
            </div>
            <p className="w-story-progress" role="status">Part {part + 1} of {openChapter.paragraphs.length}</p>
            {finishMessage && <p className="w-notice is-success" role="status">{finishMessage}</p>}
            <div className="w-modal-actions">
              {!atLastPart && <button className="w-button-primary" onClick={() => void nextPart()}>Next part</button>}
              {atLastPart && !openChapter.completed && (
                <button className="w-button-primary" disabled={busy === openChapter.id} onClick={() => void finish()}>
                  {busy === openChapter.id ? 'Finishing…' : 'Finish chapter'}
                </button>
              )}
              <button className="w-button-ghost" onClick={closeChapter}>Close chapter</button>
            </div>
            {atLastPart && openChapter.completed && (
              <p className="w-story-note">A story treat is waiting in your pet bag.</p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
