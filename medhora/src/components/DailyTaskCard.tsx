import type { DailyTask } from '../lib/api';
import '../styles/daily-task.css';

type Props = {
  daily: DailyTask | null;
  loading: boolean;
  onStart: () => void;
};

const REASON_TEXT: Record<string, string> = {
  revisit: 'A quick look again',
  keep_practising: 'Good to practise again',
  first_steps: 'Something new to try',
};

function progressLine(daily: DailyTask): string {
  if (daily.completedToday) {
    return `All done for today: ${daily.answeredToday} questions answered.`;
  }
  const left = Math.max(daily.targetQuestions - daily.answeredToday, 0);
  return `${daily.answeredToday} of ${daily.targetQuestions} questions done. ${left} to go.`;
}

// Today's short task. The objectives come from the learning engine, the streak
// and badges come from this child's own finished days, and nothing here ranks
// two children against each other.
export default function DailyTaskCard({ daily, loading, onStart }: Props) {
  if (loading) {
    return (
      <section className="mh-card mh-daily-card" aria-live="polite">
        <p className="mh-muted">Loading today's task…</p>
      </section>
    );
  }
  if (!daily || daily.focuses.length === 0 || daily.targetQuestions === 0) return null;

  const earned = daily.badges.filter((badge) => badge.earned);
  const next = daily.badges.find((badge) => !badge.earned) ?? null;

  return (
    <section className="mh-card mh-daily-card" aria-label="Today's task">
      <div className="mh-card-heading">
        <div>
          <p className="mh-eyebrow">TODAY'S TASK</p>
          <h2>{daily.completedToday ? 'Today is done' : 'A short task for today'}</h2>
        </div>
        <span className="mh-daily-streak">
          ♨ {daily.streakDays} {daily.streakDays === 1 ? 'day' : 'days'} in a row
        </span>
      </div>

      <p className="mh-daily-progress">{progressLine(daily)}</p>

      <ul className="mh-daily-focus-list">
        {daily.focuses.map((focus) => (
          <li key={focus.objectiveId}>
            <span aria-hidden="true">{focus.reason === 'revisit' ? '↻' : '✎'}</span>
            <div>
              <strong>{focus.title}</strong>
              <small>{REASON_TEXT[focus.reason] ?? 'Good to practise again'}</small>
            </div>
          </li>
        ))}
      </ul>

      <div className="mh-daily-badges">
        {earned.length > 0 ? (
          earned.map((badge) => (
            <span className="mh-daily-badge is-earned" key={badge.id} title={badge.detail}>
              ✓ {badge.title}
            </span>
          ))
        ) : (
          <span className="mh-muted">Finish today's task to start your badges.</span>
        )}
        {next ? <span className="mh-daily-badge" title={next.detail}>Next badge: {next.title}</span> : null}
      </div>

      {daily.completedToday ? null : (
        <button className="mh-button-primary" type="button" onClick={onStart}>
          Start today's task
        </button>
      )}
    </section>
  );
}
