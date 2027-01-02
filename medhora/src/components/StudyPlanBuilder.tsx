import { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { medhoraRequest, type StudyPlan, type StudyPlanOffer } from '../lib/api';

// TASK-105. A student picks a focus and the engine builds the plan. The screen
// only chooses what to ask for; the order of the steps and the reason beside each
// one come from the server, so the plan cannot drift from the learner's evidence.

function movementFor(stepCount: number): string {
  return stepCount === 1 ? '1 step' : `${stepCount} steps`;
}

export default function StudyPlanBuilder({ user }: { user: User }) {
  const [offer, setOffer] = useState<StudyPlanOffer | null>(null);
  const [plan, setPlan] = useState<StudyPlan | null>(null);
  const [focus, setFocus] = useState('');
  const [length, setLength] = useState<3 | 5>(3);
  const [loading, setLoading] = useState(true);
  const [building, setBuilding] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await medhoraRequest<StudyPlanOffer>(user, '/api/study-plan');
      if (!Array.isArray(data?.focuses)) throw new Error('The plan came back in an unexpected shape.');
      setOffer(data);
      setPlan(data.plan);
      setFocus((current) => current || data.focuses[0]?.id || '');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Your plan could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { void load(); }, [load]);

  async function build() {
    const chosen = offer?.focuses.find((option) => option.id === focus);
    if (!chosen) { setError('Pick a focus first.'); return; }
    setBuilding(true);
    setError('');
    try {
      const result = await medhoraRequest<{ plan: StudyPlan }>(user, '/api/study-plan', {
        method: 'POST',
        body: JSON.stringify({ kind: chosen.kind, id: chosen.id, length }),
      });
      if (!result?.plan) throw new Error('The plan came back empty.');
      setPlan(result.plan);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Your plan could not be built.');
    } finally {
      setBuilding(false);
    }
  }

  if (loading) return <section className="next-steps-card"><p role="status">Loading your plan…</p></section>;

  if (error && !offer) {
    return (
      <section className="next-steps-card">
        <h2>Your study plan is not available</h2>
        <p role="alert">{error}</p>
        <button className="next-steps-button" onClick={() => void load()}>Try again</button>
      </section>
    );
  }

  if (!offer || offer.focuses.length === 0) {
    return (
      <section className="next-steps-card">
        <h2>Build a study plan</h2>
        <p>There is nothing to plan yet. Once your topics are ready, you can pick a focus here.</p>
        <a className="next-steps-button" href="/practice">Go to practice</a>
      </section>
    );
  }

  const totalMinutes = plan ? plan.steps.reduce((sum, step) => sum + step.minutes, 0) : 0;

  return (
    <section className="next-steps-card" aria-labelledby="study-plan-heading">
      <h2 id="study-plan-heading">Build a study plan</h2>
      <p>Pick what you want to work on and we will put it in a sensible order, using the questions you have already answered.</p>
      <label>
        What shall we focus on?
        <select value={focus} onChange={(event) => setFocus(event.target.value)} aria-label="Focus">
          {offer.focuses.map((option) => (
            <option key={`${option.kind}-${option.id}`} value={option.id}>
              {option.label} ({option.objectives})
            </option>
          ))}
        </select>
      </label>
      <label>
        How long?
        <select value={length} onChange={(event) => setLength(Number(event.target.value) as 3 | 5)} aria-label="Plan length">
          <option value={3}>3 steps</option>
          <option value={5}>5 steps</option>
        </select>
      </label>
      <button className="next-steps-button" disabled={building} onClick={() => void build()}>
        {building ? 'Building your plan…' : 'Build my plan'}
      </button>
      {error && <p className="next-steps-error" role="alert">{error}</p>}

      {plan && plan.steps.length > 0 && (
        <>
          <h3>Your plan: {movementFor(plan.steps.length)}, about {totalMinutes} minutes</h3>
          <ol className="next-steps-list" aria-label="Your study plan">
            {plan.steps.map((step) => (
              <li className="next-steps-item" key={`${step.order}-${step.curriculumId}`} data-testid={`plan-step-${step.order}`}>
                <div className="next-steps-text">
                  <strong>{step.order}. {step.title}</strong>
                  <p>{step.reason}</p>
                  <p className="next-steps-note">{step.topic} · about {step.minutes} minutes</p>
                </div>
                <a className="next-steps-button" href={`/practice?topic=${encodeURIComponent(step.topic)}`}>Start</a>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
