import { useCallback, useEffect, useState } from 'react';
import { fetchStreakBoard, friendlyError, type StreakBoardPayload, type WorldProps } from '../lib/worldApi';

type Props = Pick<WorldProps, 'user' | 'onNavigate'>;

function daysLabel(days: number): string {
  return days === 1 ? '1 day in a row' : `${days} days in a row`;
}

export default function StreakBoard({ user, onNavigate }: Props) {
  const [data, setData] = useState<StreakBoardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await fetchStreakBoard(user));
    } catch (cause) {
      setError(friendlyError(cause));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { void load(); }, [load]);

  return (
    <div className="w-page">
      <div className="w-page-heading">
        <div>
          <p className="mh-eyebrow">KEEP GOING</p>
          <h1>Streaks</h1>
          <p>The board shows how many days in a row each child practised. There are no scores, grades or answers here.</p>
        </div>
        <button className="w-button-soft" onClick={() => onNavigate('Practice')}>Practise today</button>
      </div>

      {loading && <p className="w-status" role="status">Loading the streak board…</p>}
      {error && (
        <div className="w-notice is-error" role="alert">
          <strong>The streak board is unavailable</strong>
          <p>{error}</p>
          <button className="w-button-soft" onClick={() => void load()}>Try again</button>
        </div>
      )}

      {!loading && !error && data && (
        <>
          <section className="w-card" aria-labelledby="w-your-streak">
            <div className="w-section-heading">
              <div>
                <p className="mh-eyebrow">YOUR STREAK</p>
                <h2 id="w-your-streak">{daysLabel(data.you.streakDays)}</h2>
              </div>
              {data.you.onBoard && data.you.rank !== null && <span className="w-tag">Rank {data.you.rank}</span>}
            </div>
            {!data.you.optedIn ? (
              <p className="w-list-note">
                Only a parent can add you to the board. Until then your streak is just for you: practise on two days in
                a row and ask a parent if you would like to join.
              </p>
            ) : data.you.onBoard ? (
              <p className="w-list-note">
                You are on the board as <strong>{data.you.displayName}</strong> — a parent can change or remove this in
                the family settings.
              </p>
            ) : (
              <p className="w-list-note">
                A parent added you as <strong>{data.you.displayName}</strong>, but practice is paused, so you stay off
                the board until practice is switched back on.
              </p>
            )}
          </section>

          <section className="w-card" aria-labelledby="w-board-title">
            <div className="w-section-heading">
              <div>
                <p className="mh-eyebrow">THIS WEEK AND BEFORE</p>
                <h2 id="w-board-title">Children on the board</h2>
              </div>
              <span className="w-tag">{data.participants === 1 ? '1 child' : `${data.participants} children`}</span>
            </div>

            {data.rows.length === 0 ? (
              <p className="w-list-note">No child has joined the board yet. A parent can add one from the family settings.</p>
            ) : (
              <table className="w-board">
                <caption className="sr-only">
                  Streak board: rank, display name and days in a row. Ranked by days in a row only.
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Rank</th>
                    <th scope="col">Name</th>
                    <th scope="col">Streak</th>
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((row, index) => (
                    <tr key={`${row.rank}-${row.displayName}-${index}`} className={row.isYou ? 'is-you' : undefined}>
                      <td>{row.rank}</td>
                      <td>
                        {row.displayName}
                        {row.isYou ? <span className="sr-only"> (you)</span> : null}
                      </td>
                      <td>{row.streakDays === 1 ? '1 day' : `${row.streakDays} days`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            <p className="w-list-note">
              Ranked by days in a row only, using practice answers saved in Singapore time. A tie shares a rank, and a
              child appears here only when a parent has said yes.
            </p>
          </section>
        </>
      )}
    </div>
  );
}
