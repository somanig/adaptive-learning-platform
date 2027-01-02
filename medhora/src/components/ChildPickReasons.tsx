import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { fetchChildPicks, type ChildPick } from '../lib/guardianApi';

// Why the engine set each recent piece of work, in the words it stored at the
// time of the pick, so a parent can follow the plan without asking the child.

type Props = {
  user: User;
  learnerId: string;
};

export default function ChildPickReasons({ user, learnerId }: Props) {
  const [picks, setPicks] = useState<ChildPick[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setError('');
    fetchChildPicks(user, learnerId)
      .then((data) => { if (active) setPicks(Array.isArray(data.picks) ? data.picks : []); })
      .catch(() => { if (active) setError('Reasons for recent work are not available right now.'); });
    return () => { active = false; };
  }, [user, learnerId]);

  if (error) return <p className="guardian-empty-inline" role="status">{error}</p>;

  return (
    <section className="guardian-picks" aria-label="Why this work came up">
      <h4>Why this work came up</h4>
      {picks.length === 0 ? (
        <p className="guardian-empty-inline">No plan history yet. Reasons appear after practice starts.</p>
      ) : (
        <ul>
          {picks.map((pick) => (
            <li key={`${pick.createdAt}-${pick.code}-${pick.ruleId}`}>
              <strong>{pick.topic}</strong>
              <span>{pick.parentReason}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
