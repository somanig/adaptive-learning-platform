import { useCallback, useEffect, useRef, useState } from 'react';
import {
  completeStudySession, fetchStudyCircle, friendlyError, joinStudyCircle, leaveStudyCircle,
  sendCircleCheer, startStudySession, type StudyPayload, type WorldProps,
} from '../lib/worldApi';

const GOAL_OPTIONS = [5, 10, 15, 20, 30];

function sqliteTime(value: string): number {
  const parsed = Date.parse(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value) ? `${value.replace(' ', 'T')}Z` : value);
  return Number.isNaN(parsed) ? Date.now() : parsed;
}

export default function StudyCircle({ user, wallet, onWalletChange, onToast, onNavigate }: WorldProps) {
  const [data, setData] = useState<StudyPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [code, setCode] = useState('');
  const [topicId, setTopicId] = useState('fractions');
  const [goalMinutes, setGoalMinutes] = useState(10);
  const [active, setActive] = useState<{ id: string; startedAt: number; goalMinutes: number; topic: string } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const ticker = useRef<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const payload = await fetchStudyCircle(user);
      setData(payload);
      onWalletChange(payload.wallet);
    } catch (cause) {
      setError(friendlyError(cause));
    } finally {
      setLoading(false);
    }
  }, [user, onWalletChange]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (!active) return;
    ticker.current = window.setInterval(() => setNow(Date.now()), 1000);
    return () => {
      if (ticker.current !== null) window.clearInterval(ticker.current);
      ticker.current = null;
    };
  }, [active]);

  async function join() {
    setBusy('join');
    try {
      const result = await joinStudyCircle(user, code.trim().toUpperCase());
      onToast(`Joined ${result.circle.name}.`);
      setCode('');
      await load();
    } catch (cause) {
      onToast(friendlyError(cause));
    } finally {
      setBusy('');
    }
  }

  async function leave() {
    setBusy('leave');
    try {
      await leaveStudyCircle(user);
      onToast('You left the study circle.');
      await load();
    } catch (cause) {
      onToast(friendlyError(cause));
    } finally {
      setBusy('');
    }
  }

  async function start() {
    setBusy('start');
    try {
      const result = await startStudySession(user, topicId, goalMinutes);
      setActive({
        id: result.session.id, startedAt: Date.now(),
        goalMinutes: result.session.goalMinutes, topic: result.session.topic,
      });
      setNow(Date.now());
      onToast('Focus block started. Take your time.');
      await load();
    } catch (cause) {
      onToast(friendlyError(cause));
    } finally {
      setBusy('');
    }
  }

  async function finish() {
    if (!active) return;
    setBusy('finish');
    try {
      const result = await completeStudySession(user, active.id);
      onWalletChange({ ...(wallet ?? { balance: 0, lifetimeEarned: 0, lifetimeSpent: 0 }), balance: result.balance });
      onToast(result.message);
      setActive(null);
      await load();
    } catch (cause) {
      onToast(friendlyError(cause));
    } finally {
      setBusy('');
    }
  }

  async function cheer(messageId: string) {
    setBusy(`cheer-${messageId}`);
    try {
      const result = await sendCircleCheer(user, messageId);
      onToast(result.message);
      await load();
    } catch (cause) {
      onToast(friendlyError(cause));
    } finally {
      setBusy('');
    }
  }

  const balance = wallet?.balance ?? data?.wallet.balance ?? 0;
  const elapsedMs = active ? Math.max(0, now - active.startedAt) : 0;
  const elapsedMinutes = Math.floor(elapsedMs / 60000);
  const remaining = active ? Math.max(0, active.goalMinutes - elapsedMinutes) : 0;
  const canFinish = active !== null && remaining === 0;
  const openSession = data?.sessions.find((session) => session.status === 'active') ?? null;

  return (
    <div className="w-page">
      <div className="w-page-heading">
        <div>
          <p className="mh-eyebrow">QUIET FOCUS TOGETHER</p>
          <h1>Study circle</h1>
          <p>Choose a topic, set a focus block and study alongside your class. Only totals are shared, never your answers.</p>
        </div>
        <button className="w-button-soft" onClick={() => onNavigate('Practice')}>Earn more points</button>
      </div>

      <div className="w-wallet-strip">
        <span className="w-wallet-coin" aria-hidden="true">◉</span>
        <div><strong>{balance} points</strong><small>Study rewards are added once a day.</small></div>
        {data && <span className="w-wallet-note">This week: {data.own.minutes} of {data.own.targetMinutes} minutes</span>}
      </div>

      {loading && <p className="w-status" role="status">Loading your study circle…</p>}
      {error && <div className="w-notice is-error" role="alert"><strong>Study circle is unavailable</strong><p>{error}</p><button className="w-button-soft" onClick={() => void load()}>Try again</button></div>}

      {!loading && !error && data && (
        <div className="w-study-grid">
          <section className="w-card" aria-labelledby="w-focus-title">
            <div className="w-section-heading">
              <div><p className="mh-eyebrow">FOCUS BLOCK</p><h2 id="w-focus-title">{active ? 'You are studying' : 'Start a focus block'}</h2></div>
              <span className="w-tag">+10 points a day</span>
            </div>

            {!active ? (
              <>
                <label className="w-field">
                  <span>What will you study?</span>
                  <select value={topicId} onChange={(event) => setTopicId(event.target.value)}>
                    {data.topics.map((topic) => <option key={topic.id} value={topic.id}>{topic.name}</option>)}
                  </select>
                </label>
                <label className="w-field">
                  <span>How long?</span>
                  <select value={goalMinutes} onChange={(event) => setGoalMinutes(Number(event.target.value))}>
                    {GOAL_OPTIONS.map((minutes) => <option key={minutes} value={minutes}>{minutes} minutes</option>)}
                  </select>
                </label>
                <div className="w-modal-actions">
                  <button className="w-button-primary" disabled={busy === 'start'} onClick={() => void start()}>
                    {busy === 'start' ? 'Starting…' : 'Start focus block'}
                  </button>
                  {openSession && (
                    <button
                      className="w-button-soft"
                      onClick={() => setActive({
                        id: openSession.id,
                        startedAt: sqliteTime(openSession.startedAt),
                        goalMinutes: openSession.goalMinutes,
                        topic: openSession.topic,
                      })}
                    >
                      Resume {openSession.topic} block
                    </button>
                  )}
                </div>
                {data.sessionsToday >= data.sessionLimit && (
                  <p className="w-note">You have started {data.sessionLimit} focus blocks today. Take a rest and come back tomorrow.</p>
                )}
              </>
            ) : (
              <div className="w-focus-live">
                <p className="w-focus-topic">{active.topic}</p>
                <div className="w-mood-track"><span style={{ width: `${Math.min(100, (elapsedMinutes / active.goalMinutes) * 100)}%` }} /></div>
                <p className="w-focus-time" role="status">
                  {elapsedMinutes} of {active.goalMinutes} minutes
                  {remaining > 0 ? ` · ${remaining} to go` : ' · you can finish now'}
                </p>
                <div className="w-modal-actions">
                  <button className="w-button-primary" disabled={!canFinish || busy === 'finish'} onClick={() => void finish()}>
                    {busy === 'finish' ? 'Saving…' : canFinish ? 'Finish focus block' : `Finish in ${remaining} min`}
                  </button>
                  <button className="w-button-ghost" onClick={() => { setActive(null); void load(); }}>Pause for now</button>
                </div>
                <p className="w-note">The server checks the real time you studied before it adds points.</p>
              </div>
            )}
          </section>

          <section className="w-card" aria-labelledby="w-circle-title">
            <div className="w-section-heading">
              <div><p className="mh-eyebrow">CLASS CIRCLE</p><h2 id="w-circle-title">{data.circle ? data.circle.name : 'Join a circle'}</h2></div>
              {data.circle && <span className="w-tag">{data.group?.memberCount ?? 1} learner{(data.group?.memberCount ?? 1) === 1 ? '' : 's'}</span>}
            </div>

            {data.circle ? (
              <>
                <div className="w-group-progress">
                  <div className="w-mood-track"><span style={{ width: `${Math.min(100, ((data.group?.minutes ?? 0) / Math.max(1, data.group?.targetMinutes ?? 1)) * 100)}%` }} /></div>
                  <small>
                    Our circle studied {data.group?.minutes ?? 0} of {data.group?.targetMinutes ?? 0} minutes this week.
                    You contributed {data.own.minutes} minutes.
                  </small>
                </div>
                <div className="w-cheer-box">
                  <strong>Send a cheer</strong>
                  <p>Ready-made messages only. No free text, no private chat.</p>
                  <div className="w-cheer-buttons">
                    {data.messages.map((message) => (
                      <button
                        key={message.id}
                        type="button"
                        className="w-button-ghost"
                        disabled={data.cheeredToday || busy === `cheer-${message.id}`}
                        onClick={() => void cheer(message.id)}
                      >
                        {message.text}
                      </button>
                    ))}
                  </div>
                  <small>
                    {data.cheeredToday
                      ? 'You sent a cheer today. Send another tomorrow.'
                      : `${data.group?.cheersToday ?? 0} cheer${(data.group?.cheersToday ?? 0) === 1 ? '' : 's'} in your circle today.`}
                  </small>
                </div>
                <button className="w-button-ghost" disabled={busy === 'leave'} onClick={() => void leave()}>
                  Leave this circle
                </button>
              </>
            ) : (
              <>
                <label className="w-field">
                  <span>Join code from your teacher</span>
                  <input
                    value={code}
                    onChange={(event) => setCode(event.target.value.toUpperCase())}
                    placeholder="ABC123"
                    maxLength={6}
                    autoComplete="off"
                  />
                </label>
                <button className="w-button-primary" disabled={busy === 'join' || code.trim().length !== 6} onClick={() => void join()}>
                  {busy === 'join' ? 'Joining…' : 'Join study circle'}
                </button>
                <p className="w-note">
                  A teacher creates the circle for a class and shares the six-character code.
                  You can still use a focus block on your own. Guardian consent is required before points are earned.
                </p>
              </>
            )}
          </section>

          {data.sessions.length > 0 && (
            <section className="w-card w-study-history" aria-labelledby="w-study-history-title">
              <div className="w-section-heading"><div><p className="mh-eyebrow">YOUR FOCUS TIME</p><h2 id="w-study-history-title">Recent sessions</h2></div></div>
              <ul className="w-list">
                {data.sessions.slice(0, 6).map((session) => (
                  <li key={session.id}>
                    <span aria-hidden="true">{session.status === 'completed' ? '✓' : '◷'}</span>
                    <div>
                      <strong>{session.topic}</strong>
                      <small>{session.status === 'completed' ? `${session.minutes} focused minutes` : `${session.goalMinutes}-minute block in progress`}</small>
                    </div>
                    <span className="w-list-note">{session.status === 'completed' ? 'Saved' : 'Open'}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
