import { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { featuresApi } from '../lib/featuresApi';
import './ChillView.css';

type Props = { user: User; onCoinsEarned?: (coins: number) => void };
type Phase = 'idle' | 'running' | 'paused' | 'finishing';

const DURATION_CHOICES = [1, 3, 5] as const;
type DurationMinutes = (typeof DURATION_CHOICES)[number];
const DEFAULT_DURATION: DurationMinutes = 3;

const PHASE_LABEL: Record<Phase, string> = {
  idle: 'Ready',
  running: 'Breathing',
  paused: 'Paused',
  finishing: 'Saving',
};

function messageOf(cause: unknown, fallback: string): string {
  return cause instanceof Error && cause.message.trim() ? cause.message : fallback;
}

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export default function ChillView(props: Props) {
  const { user, onCoinsEarned } = props;

  const [phase, setPhase] = useState<Phase>('idle');
  const [choice, setChoice] = useState<DurationMinutes>(DEFAULT_DURATION);
  const [total, setTotal] = useState<number>(DEFAULT_DURATION * 60);
  const [remaining, setRemaining] = useState<number>(DEFAULT_DURATION * 60);
  const [coins, setCoins] = useState<number | null>(null);
  const [calmMinutes, setCalmMinutes] = useState<number | null>(null);
  const [rewardsLoading, setRewardsLoading] = useState<boolean>(true);
  const [rewardsError, setRewardsError] = useState<string>('');
  const [result, setResult] = useState<{ coinsEarned: number; coins: number } | null>(null);
  const [breakError, setBreakError] = useState<string>('');

  // The calm break that was actually started, so the finish call always reports
  // the full chosen duration even if the learner changes the picker afterwards.
  const startedSeconds = useRef<number>(DEFAULT_DURATION * 60);
  const userRef = useRef<User>(user);
  const onCoinsEarnedRef = useRef<Props['onCoinsEarned']>(onCoinsEarned);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    onCoinsEarnedRef.current = onCoinsEarned;
  }, [onCoinsEarned]);

  useEffect(() => {
    let active = true;
    setRewardsLoading(true);
    setRewardsError('');
    featuresApi
      .rewards(user)
      .then((data) => {
        if (!active) return;
        setCoins(data.coins);
        setCalmMinutes(data.calmMinutesThisWeek);
      })
      .catch((cause: unknown) => {
        if (active) setRewardsError(messageOf(cause, 'We could not load your coins just now.'));
      })
      .finally(() => {
        if (active) setRewardsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  // The one and only countdown interval. It is created while the break runs and
  // is always cleared when the break pauses, stops, finishes or unmounts.
  useEffect(() => {
    if (phase !== 'running') return;
    const interval = window.setInterval(() => {
      setRemaining((value) => (value > 0 ? value - 1 : 0));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [phase]);

  useEffect(() => {
    if (phase === 'running' && remaining === 0) setPhase('finishing');
  }, [phase, remaining]);

  // Saves the completed break. Only depends on the phase so a parent re-render
  // can never cancel the request or submit it twice.
  useEffect(() => {
    if (phase !== 'finishing') return;
    let active = true;
    setBreakError('');
    featuresApi
      .completeCalm(userRef.current, startedSeconds.current)
      .then((data) => {
        if (!active) return;
        setCoins(data.coins);
        setCalmMinutes(data.calmMinutesThisWeek);
        setResult({ coinsEarned: data.coinsEarned, coins: data.coins });
        onCoinsEarnedRef.current?.(data.coins);
      })
      .catch((cause: unknown) => {
        if (active) setBreakError(messageOf(cause, 'We could not save this calm break. You can still keep breathing.'));
      })
      .finally(() => {
        if (!active) return;
        setPhase('idle');
        setRemaining(startedSeconds.current);
      });
    return () => {
      active = false;
    };
  }, [phase]);

  const progress = total > 0 ? Math.min(1, Math.max(0, (total - remaining) / total)) : 0;
  const clockNote =
    phase === 'running'
      ? 'Breathe in slowly through your nose, then out through your mouth.'
      : phase === 'paused'
        ? 'Paused. Press Resume when you are ready to carry on.'
        : phase === 'finishing'
          ? 'Saving your calm break…'
          : `Ready for ${choice} ${choice === 1 ? 'minute' : 'minutes'}. Press Start when you would like to begin.`;

  function chooseDuration(minutes: DurationMinutes) {
    if (phase !== 'idle') return;
    setChoice(minutes);
    setTotal(minutes * 60);
    setRemaining(minutes * 60);
    setResult(null);
    setBreakError('');
  }

  function startBreak() {
    if (phase === 'paused') {
      setPhase('running');
      return;
    }
    if (phase !== 'idle') return;
    const seconds = choice * 60;
    startedSeconds.current = seconds;
    setTotal(seconds);
    setRemaining(seconds);
    setResult(null);
    setBreakError('');
    setPhase('running');
  }

  function pauseOrResume() {
    setPhase((current) => (current === 'running' ? 'paused' : current === 'paused' ? 'running' : current));
  }

  function stopBreak() {
    setPhase('idle');
    setRemaining(startedSeconds.current);
    setTotal(startedSeconds.current);
    setResult(null);
    setBreakError('');
  }

  return (
    <div className="mh-chill">
      <div className="mh-page-heading">
        <p className="mh-eyebrow">A BREATHING SPACE</p>
        <h1>Chill corner</h1>
        <p>A short calm break between questions helps your mind settle, so you can go back to maths feeling clearer.</p>
      </div>

      <div className="mh-chill-grid">
        <section className="mh-chill-card" aria-labelledby="mh-chill-timer-title">
          <div className="mh-chill-card-head">
            <div>
              <p className="mh-eyebrow">CALM TIMER</p>
              <h2 id="mh-chill-timer-title">Take a quiet pause</h2>
            </div>
            <span className="mh-chill-state">{PHASE_LABEL[phase]}</span>
          </div>

          <p className="mh-chill-instruction">
            Choose how long you would like to rest. Sit comfortably, let your shoulders drop, and follow the timer.
          </p>

          <div className="mh-chill-durations" role="group" aria-label="Choose a calm break length">
            {DURATION_CHOICES.map((minutes) => (
              <button
                key={minutes}
                type="button"
                className={`mh-chill-duration${choice === minutes ? ' is-selected' : ''}`}
                aria-pressed={choice === minutes}
                onClick={() => chooseDuration(minutes)}
                disabled={phase !== 'idle'}
              >
                {minutes} min
              </button>
            ))}
          </div>

          <div className="mh-chill-clock-wrap">
            <p className="mh-chill-clock" role="timer" aria-live="polite" aria-atomic="true">
              {formatClock(remaining)}
            </p>
            <div className="mh-chill-track" aria-hidden="true">
              <span style={{ width: `${progress * 100}%` }} />
            </div>
            <p className="mh-chill-clock-note">{clockNote}</p>
          </div>

          <div className="mh-chill-controls">
            {phase === 'idle' ? (
              <button type="button" className="mh-button-primary" onClick={startBreak}>
                Start calm break
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="mh-outline-button"
                  onClick={pauseOrResume}
                  disabled={phase === 'finishing'}
                >
                  {phase === 'paused' ? 'Resume' : 'Pause'}
                </button>
                <button
                  type="button"
                  className="mh-outline-button"
                  onClick={stopBreak}
                  disabled={phase === 'finishing'}
                >
                  Stop
                </button>
              </>
            )}
          </div>

          <div className="mh-chill-messages">
            {phase === 'finishing' && (
              <p className="mh-chill-saving" role="status">
                Saving your calm break…
              </p>
            )}
            {breakError && (
              <p className="mh-error" role="alert">
                {breakError}
              </p>
            )}
            {result && (
              <p className="mh-chill-result" role="status" aria-live="polite">
                Break complete. You earned {result.coinsEarned} {result.coinsEarned === 1 ? 'coin' : 'coins'} — you now
                have {result.coins} {result.coins === 1 ? 'coin' : 'coins'}.
              </p>
            )}
          </div>
        </section>

        <aside className="mh-chill-aside">
          <section className="mh-chill-card mh-chill-rewards" aria-labelledby="mh-chill-rewards-title">
            <p className="mh-eyebrow">YOUR CALM REWARDS</p>
            <h2 id="mh-chill-rewards-title">Coins & calm time</h2>
            {rewardsLoading ? (
              <p className="mh-muted">Loading your coins…</p>
            ) : (
              <>
                {rewardsError && (
                  <p className="mh-error" role="alert">
                    {rewardsError}
                  </p>
                )}
                <div className="mh-chill-stats">
                  <div className="mh-chill-stat">
                    <span>Coins</span>
                    <strong>{coins === null ? '—' : coins}</strong>
                  </div>
                  <div className="mh-chill-stat">
                    <span>Calm minutes this week</span>
                    <strong>{calmMinutes === null ? '—' : calmMinutes}</strong>
                  </div>
                </div>
              </>
            )}
          </section>

          <section className="mh-chill-card mh-chill-note-card" aria-labelledby="mh-chill-note-title">
            <h2 id="mh-chill-note-title">Breaks never cost points</h2>
            <p className="mh-chill-note">
              A calm break is always free. Your points only change when you practise, so you can rest as often as you
              need — nothing is lost by looking after yourself.
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
