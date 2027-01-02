import { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { medhoraRequest } from '../lib/api';

// TASK-119. The class streak board. Two gates stand in front of it: the child
// picks a nickname, and a linked grown-up switches sharing on. Until both are
// done the board explains what is missing instead of showing anyone.

type Row = { rank: number; nickname: string; streak: number; isYou: boolean };

type View = {
  scope: 'class' | 'none';
  nickname: string | null;
  optedIn: boolean;
  rows: Row[];
  message: string;
};

export default function LeaderboardPanel({ user }: { user: User }) {
  const [view, setView] = useState<View | null>(null);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await medhoraRequest<View>(user, '/api/leaderboard');
      if (!Array.isArray(data?.rows)) throw new Error('The leaderboard came back in an unexpected shape.');
      setView(data);
      setDraft((current) => current || data.nickname || '');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'The class leaderboard could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { void load(); }, [load]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const data = await medhoraRequest<View>(user, '/api/leaderboard/nickname', {
        method: 'POST',
        body: JSON.stringify({ nickname: draft }),
      });
      setView(data);
      setDraft(data.nickname ?? draft);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Your nickname could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <section className="world-panel"><p role="status">Loading the class leaderboard…</p></section>;

  if (error && !view) {
    return (
      <section className="world-panel">
        <h2>Class streak board</h2>
        <p role="alert">{error}</p>
        <button className="world-button" onClick={() => void load()}>Try again</button>
      </section>
    );
  }

  if (!view) return null;

  return (
    <section className="world-panel" aria-labelledby="leaderboard-heading">
      <h2 id="leaderboard-heading">Class streak board</h2>
      <p>{view.message}</p>

      <form onSubmit={(event) => void save(event)} className="world-inline-form">
        <label>
          Your nickname
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            maxLength={20}
            placeholder="e.g. Blue Comet"
            aria-label="Your nickname"
          />
        </label>
        <button className="world-button" disabled={saving || draft.trim().length < 3} type="submit">
          {saving ? 'Saving…' : 'Save nickname'}
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      <p className="world-note">Only your nickname and your streak are shown, and only inside your class. A grown-up can switch sharing off at any time.</p>

      {view.scope === 'none' && <p>Join a class with a join code to see your classmates here.</p>}

      {view.scope === 'class' && view.rows.length > 0 && (
        <table className="world-table">
          <caption>Streaks in your class</caption>
          <thead><tr><th scope="col">Place</th><th scope="col">Nickname</th><th scope="col">Days</th></tr></thead>
          <tbody>
            {view.rows.map((row) => (
              <tr key={`${row.rank}-${row.nickname}`} data-testid={`leaderboard-row-${row.rank}`} className={row.isYou ? 'is-you' : undefined}>
                <td>{row.rank}</td>
                <td>{row.nickname}{row.isYou ? ' (you)' : ''}</td>
                <td>{row.streak}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
