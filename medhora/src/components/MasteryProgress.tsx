import type { StudentProgress } from '../lib/api';

// Small home card. Full detail lives on /progress; this keeps three objectives
// and one come-back prompt so the dashboard stays short. The label comes from
// the learning engine, so no score, rank or ability label is shown here.

type Props = {
  progress: StudentProgress | null;
  loading: boolean;
};

const HOME_ROW_LIMIT = 3;

export default function MasteryProgress({ progress, loading }: Props) {
  if (loading) return <p className="mh-muted">Loading your learning picture…</p>;

  const objectives = progress?.objectives ?? [];
  const prompt = progress?.revisitPrompts?.[0] ?? null;

  if (!objectives.length) {
    return (
      <div className="mh-empty-inline">
        <span aria-hidden="true">✧</span>
        <div>
          <strong>Your learning picture will grow here</strong>
          <p>After you practise, this card shows what you know so far. Nothing is guessed.</p>
        </div>
        <a className="mh-button-primary" href="/practice">Start practising</a>
      </div>
    );
  }

  return (
    <>
      {prompt && (
        <p className="mh-revisit-line">
          <span aria-hidden="true">⏰</span> Come back to this: {prompt.title}
        </p>
      )}
      <ul className="mh-mastery-list" aria-label="What you have been practising">
        {objectives.slice(0, HOME_ROW_LIMIT).map((objective) => (
          <li className="mh-mastery-row" key={objective.objectiveId}>
            <div>
              <strong>{objective.title}</strong>
              <small>{objective.topic}</small>
            </div>
            {objective.mastery && (
              <span className={objective.revisitDue ? 'mh-mastery-chip is-revisit' : 'mh-mastery-chip'}>
                {objective.mastery}
              </span>
            )}
          </li>
        ))}
      </ul>
      <a className="mh-text-link mh-progress-link" href="/progress">See all my progress →</a>
    </>
  );
}
