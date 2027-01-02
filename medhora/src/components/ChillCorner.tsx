import { useCallback, useEffect, useState } from 'react';
import {
  completeCalmActivity, completeChillGame, fetchChill, friendlyError, newRequestId, startChillGame,
  WorldRequestError, type ChillPayload, type WorldProps,
} from '../lib/worldApi';

const TILE_SYMBOLS = ['🌿', '🌊', '🌸', '☁️', '🍵', '⭐'];

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[swap]] = [copy[swap]!, copy[index]!];
  }
  return copy;
}

type Tile = { id: number; symbol: string };

function TileMatch({ onFinish, disabled }: { onFinish: (moves: number) => void; disabled: boolean }) {
  const [tiles] = useState<Tile[]>(() => shuffle([...TILE_SYMBOLS, ...TILE_SYMBOLS]).map((symbol, id) => ({ id, symbol })));
  const [flipped, setFlipped] = useState<number[]>([]);
  const [matched, setMatched] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (!disabled && matched.length === tiles.length && !sent) {
      setSent(true);
      onFinish(moves);
    }
  }, [matched, tiles.length, moves, sent, onFinish, disabled]);

  function flip(index: number) {
    if (disabled || matched.includes(index)) return;
    if (flipped.includes(index)) return;
    const next = [...flipped, index];
    if (next.length === 1) {
      setFlipped(next);
      return;
    }
    setMoves((value) => value + 1);
    const [first, second] = next as [number, number];
    if (tiles[first]!.symbol === tiles[second]!.symbol) {
      setMatched((value) => [...value, first, second]);
      setFlipped([]);
      return;
    }
    setFlipped(next);
  }

  const pairsFound = matched.length / 2;

  return (
    <div className="w-tile-wrap">
      <div className="w-tile-board" role="group" aria-label="Zen tile match board">
        {tiles.map((tile, index) => {
          const isOpen = matched.includes(index) || flipped.includes(index);
          return (
            <button
              key={tile.id}
              type="button"
              className={`w-tile ${isOpen ? 'is-open' : ''} ${matched.includes(index) ? 'is-matched' : ''}`}
              onClick={() => flip(index)}
              aria-label={isOpen ? `Tile ${index + 1}: ${tile.symbol}` : `Tile ${index + 1}, face down`}
              aria-pressed={isOpen}
            >
              <span aria-hidden="true">{isOpen ? tile.symbol : '✦'}</span>
            </button>
          );
        })}
      </div>
      <p className="w-game-status" role="status">
        {pairsFound} of {TILE_SYMBOLS.length} pairs found · {moves} moves
        {matched.length === tiles.length ? ' · All pairs found!' : ''}
      </p>
    </div>
  );
}

const STAR_POSITIONS = [
  { top: 14, left: 18 }, { top: 26, left: 62 }, { top: 8, left: 82 }, { top: 44, left: 30 },
  { top: 52, left: 74 }, { top: 36, left: 8 }, { top: 66, left: 48 }, { top: 18, left: 40 },
  { top: 74, left: 16 }, { top: 60, left: 90 }, { top: 84, left: 66 }, { top: 80, left: 34 },
];

function StarCatcher({ onFinish, disabled }: { onFinish: (score: number) => void; disabled: boolean }) {
  const [caught, setCaught] = useState<number[]>([]);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (!disabled && caught.length === STAR_POSITIONS.length && !sent) {
      setSent(true);
      onFinish(caught.length);
    }
  }, [caught, sent, onFinish, disabled]);

  return (
    <div className="w-star-wrap">
      <div className="w-star-sky" role="group" aria-label="Calm star catcher">
        {STAR_POSITIONS.map((position, index) => (
          <button
            key={index}
            type="button"
            className={`w-star ${caught.includes(index) ? 'is-caught' : ''}`}
            style={{ top: `${position.top}%`, left: `${position.left}%` }}
            onClick={() => setCaught((value) => (value.includes(index) ? value : [...value, index]))}
            disabled={disabled || caught.includes(index)}
            aria-label={caught.includes(index) ? `Star ${index + 1} caught` : `Catch star ${index + 1}`}
          >
            {caught.includes(index) ? '✦' : '☆'}
          </button>
        ))}
      </div>
      <div className="w-game-foot">
        <p className="w-game-status" role="status">{caught.length} stars caught</p>
        <button
          type="button"
          className="w-button-soft"
          disabled={disabled || caught.length < 5 || sent}
          onClick={() => { setSent(true); onFinish(caught.length); }}
        >
          Finish and rest
        </button>
      </div>
    </div>
  );
}

export default function ChillCorner({ user, wallet, onWalletChange, onToast, onNavigate }: WorldProps) {
  const [data, setData] = useState<ChillPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [activeGame, setActiveGame] = useState<{ activityId: string; sessionId: string } | null>(null);
  const [starting, setStarting] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const payload = await fetchChill(user);
      setData(payload);
      onWalletChange(payload.wallet);
    } catch (cause) {
      setError(friendlyError(cause));
    } finally {
      setLoading(false);
    }
  }, [user, onWalletChange]);

  useEffect(() => { void load(); }, [load]);

  async function play(activityId: string) {
    setStarting(activityId);
    try {
      const result = await startChillGame(user, activityId, newRequestId());
      setActiveGame({ activityId, sessionId: result.session.id });
      onWalletChange({ ...(wallet ?? { balance: 0, lifetimeEarned: 0, lifetimeSpent: 0 }), balance: result.balance });
      onToast('Session ready. Take your time.');
    } catch (cause) {
      if (cause instanceof WorldRequestError && typeof cause.body.balance === 'number') {
        onWalletChange({ ...(wallet ?? { balance: 0, lifetimeEarned: 0, lifetimeSpent: 0 }), balance: cause.body.balance });
      }
      onToast(friendlyError(cause));
    } finally {
      setStarting('');
    }
  }

  async function finishGame(moves: number, score: number) {
    if (!activeGame || busy) return;
    setBusy(activeGame.sessionId);
    try {
      const result = await completeChillGame(user, activeGame.sessionId, moves, score);
      onWalletChange({ ...(wallet ?? { balance: 0, lifetimeEarned: 0, lifetimeSpent: 0 }), balance: result.balance });
      onToast(result.message);
      setActiveGame(null);
      await load();
    } catch (cause) {
      onToast(friendlyError(cause));
    } finally {
      setBusy('');
    }
  }

  async function doCalm(activityId: string) {
    setBusy(activityId);
    try {
      const result = await completeCalmActivity(user, activityId);
      onWalletChange({ ...(wallet ?? { balance: 0, lifetimeEarned: 0, lifetimeSpent: 0 }), balance: result.balance });
      onToast(result.message);
      await load();
    } catch (cause) {
      onToast(friendlyError(cause));
    } finally {
      setBusy('');
    }
  }

  const balance = wallet?.balance ?? data?.wallet.balance ?? 0;
  const games = data?.activities.filter((activity) => activity.kind === 'game') ?? [];
  const calm = data?.activities.filter((activity) => activity.kind === 'calm') ?? [];

  return (
    <div className="w-page">
      <div className="w-page-heading">
        <div>
          <p className="mh-eyebrow">TAKE A CALM BREAK</p>
          <h1>Chill corner</h1>
          <p>Slow, quiet activities and gentle games. Points you earn here come from the same wallet as practice.</p>
        </div>
        <button className="w-button-soft" onClick={() => onNavigate('Practice')}>Earn more points</button>
      </div>

      <div className="w-wallet-strip">
        <span className="w-wallet-coin" aria-hidden="true">◉</span>
        <div><strong>{balance} points</strong><small>One wallet for practice, stories, pets and study.</small></div>
        <span className="w-wallet-note">{data ? `${data.rewardedToday} of ${data.dailyRewardCap} calm rewards today` : ''}</span>
      </div>

      {loading && <p className="w-status" role="status">Loading Chill corner…</p>}
      {error && <div className="w-notice is-error" role="alert"><strong>Chill corner is unavailable</strong><p>{error}</p><button className="w-button-soft" onClick={() => void load()}>Try again</button></div>}

      {!loading && !error && (
        <>
          <section className="w-section" aria-labelledby="w-calm-title">
            <div className="w-section-heading">
              <div><p className="mh-eyebrow">FREE EVERY DAY</p><h2 id="w-calm-title">Two-minute calm</h2></div>
              <span className="w-tag">+5 points each, once a day</span>
            </div>
            <div className="w-calm-grid">
              {calm.map((activity) => {
                const done = data?.calmCompletedToday.includes(activity.id) ?? false;
                return (
                  <article className="w-calm-card" key={activity.id}>
                    <span className="w-calm-icon" aria-hidden="true">{activity.id === 'slow-breaths' ? '🌬️' : '🌤️'}</span>
                    <strong>{activity.name}</strong>
                    <p>{activity.blurb}</p>
                    <button
                      type="button"
                      className={done ? 'w-button-ghost' : 'w-button-soft'}
                      disabled={done || busy === activity.id}
                      onClick={() => void doCalm(activity.id)}
                    >
                      {done ? 'Done today ✓' : busy === activity.id ? 'Saving…' : `Do it now · +${activity.reward} pts`}
                    </button>
                  </article>
                );
              })}
            </div>
          </section>

          <section className="w-section" aria-labelledby="w-games-title">
            <div className="w-section-heading">
              <div><p className="mh-eyebrow">GENTLE GAMES</p><h2 id="w-games-title">Calm focus games</h2></div>
              <span className="w-tag">{data?.dailyRewardCap ?? 3} rewards a day</span>
            </div>
            <div className="w-game-grid">
              {games.map((activity) => {
                const isActive = activeGame?.activityId === activity.id;
                const affordable = balance >= activity.cost;
                return (
                  <article className={`w-game-card ${isActive ? 'is-playing' : ''}`} key={activity.id}>
                    <div className="w-game-head">
                      <strong>{activity.name}</strong>
                      <span className="w-price">{activity.cost} pts</span>
                    </div>
                    <p>{activity.blurb}</p>
                    {!isActive && (
                      <button
                        type="button"
                        className="w-button-primary"
                        disabled={!affordable || starting === activity.id}
                        onClick={() => void play(activity.id)}
                      >
                        {starting === activity.id ? 'Opening…' : affordable ? `Play · ${activity.cost} pts` : `Need ${activity.cost - balance} more pts`}
                      </button>
                    )}
                    {isActive && activity.id === 'tile-match' && (
                      <TileMatch onFinish={(moves) => void finishGame(moves, 0)} disabled={Boolean(busy)} />
                    )}
                    {isActive && activity.id === 'star-catcher' && (
                      <StarCatcher onFinish={(score) => void finishGame(0, score)} disabled={Boolean(busy)} />
                    )}
                    {isActive && <p className="w-game-hint">Take your time. The calm reward is added when you finish.</p>}
                  </article>
                );
              })}
            </div>
          </section>

          {data && data.sessions.length > 0 && (
            <section className="w-section" aria-labelledby="w-chill-history">
              <div className="w-section-heading"><div><p className="mh-eyebrow">YOUR CALM TIME</p><h2 id="w-chill-history">Recent sessions</h2></div></div>
              <ul className="w-list">
                {data.sessions.slice(0, 5).map((session) => (
                  <li key={session.id}>
                    <span aria-hidden="true">{session.status === 'completed' ? '✓' : '◷'}</span>
                    <div>
                      <strong>{games.find((game) => game.id === session.activityId)?.name ?? 'Calm game'}</strong>
                      <small>{session.status === 'completed' ? `Finished · ${session.moves} moves · ${session.score} stars` : 'In progress'}</small>
                    </div>
                    <span className="w-list-note">{session.status === 'completed' ? 'Complete' : 'Open'}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
