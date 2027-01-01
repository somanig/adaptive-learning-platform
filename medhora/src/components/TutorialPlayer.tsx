import { useEffect, useState } from 'react';
import { prefersLessMotion } from '../lib/reducedMotion';
import {
  tutorialDurationLabel,
  tutorialSeconds,
  type Tutorial,
  type TutorialVisual,
} from '../lib/tutorials';

const PLACE_NAMES = ['Hundreds', 'Tens', 'Ones'];

function PlaceValueVisual({ visual }: { visual: Extract<TutorialVisual, { kind: 'place-value' }> }) {
  return (
    <div className="tutorial-place-value" role="img" aria-label={visual.label}>
      {visual.digits.split('').map((digit, index) => (
        <div
          key={`${PLACE_NAMES[index] ?? index}-${digit}`}
          className={`tutorial-place-column${index === visual.highlight ? ' is-highlighted' : ''}`}
        >
          <small>{PLACE_NAMES[index] ?? ''}</small>
          <strong>{digit}</strong>
        </div>
      ))}
    </div>
  );
}

function BarVisual({ visual }: { visual: Extract<TutorialVisual, { kind: 'bar' }> }) {
  const parts = Array.from({ length: Math.max(1, visual.parts) }, (_, index) => index);
  return (
    <div className={`tutorial-bar${visual.parts > 10 ? ' is-thin' : ''}`} role="img" aria-label={visual.label}>
      {parts.map((index) => (
        <span key={index} className={index < visual.filled ? 'is-filled' : ''} />
      ))}
    </div>
  );
}

function AngleVisual({ visual }: { visual: Extract<TutorialVisual, { kind: 'angle' }> }) {
  const degrees = Math.max(1, Math.min(180, visual.degrees));
  const radians = (degrees * Math.PI) / 180;
  const radius = 70;
  const endX = 100 + radius * Math.cos(Math.PI - radians);
  const endY = 100 - radius * Math.sin(radians);
  const arcEndX = 100 + 30 * Math.cos(Math.PI - radians);
  const arcEndY = 100 - 30 * Math.sin(radians);
  const largeArc = degrees > 180 ? 1 : 0;
  return (
    <svg className="tutorial-angle" viewBox="0 0 200 110" role="img" aria-label={visual.label}>
      <line x1="20" y1="100" x2="180" y2="100" className="tutorial-angle-line" />
      <line x1="100" y1="100" x2={endX} y2={endY} className="tutorial-angle-ray" />
      <path
        d={`M ${arcEndX} ${arcEndY} A 30 30 0 0 ${largeArc} 70 100`}
        className="tutorial-angle-arc"
      />
      <text x="106" y="88" className="tutorial-angle-label">{degrees}°</text>
    </svg>
  );
}

function TilesVisual({ visual }: { visual: Extract<TutorialVisual, { kind: 'tiles' }> }) {
  const summary = visual.groups.map((group) => `${group.count} ${group.label}`).join(' and ');
  return (
    <div className="tutorial-tiles" role="img" aria-label={summary}>
      {visual.groups.map((group) => (
        <div className="tutorial-tile-group" key={group.label}>
          <small>{group.label}</small>
          <div className="tutorial-tile-row">
            {Array.from({ length: Math.max(0, group.count) }, (_, index) => (
              <span key={index} className="tutorial-tile" />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function EquationVisual({ visual }: { visual: Extract<TutorialVisual, { kind: 'equation' }> }) {
  return (
    <div className="tutorial-equation" role="img" aria-label={visual.lines.join(', ')}>
      {visual.lines.map((line) => <p key={line}>{line}</p>)}
    </div>
  );
}

function TutorialStage({ visual }: { visual: TutorialVisual }) {
  switch (visual.kind) {
    case 'place-value': return <PlaceValueVisual visual={visual} />;
    case 'bar': return <BarVisual visual={visual} />;
    case 'angle': return <AngleVisual visual={visual} />;
    case 'tiles': return <TilesVisual visual={visual} />;
    default: return <EquationVisual visual={visual} />;
  }
}

export default function TutorialPlayer({ tutorial }: { tutorial: Tutorial }) {
  const [stepIndex, setStepIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const steps = tutorial.steps;
  const step = steps[Math.min(stepIndex, steps.length - 1)]!;
  const lessMotion = prefersLessMotion();

  useEffect(() => {
    setStepIndex(0);
    setPlaying(false);
  }, [tutorial.id]);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => {
      if (stepIndex >= steps.length - 1) {
        setPlaying(false);
        return;
      }
      setStepIndex(stepIndex + 1);
    }, step.seconds * 1000);
    return () => window.clearTimeout(timer);
  }, [playing, stepIndex, step.seconds, steps.length]);

  function goTo(next: number) {
    setStepIndex(Math.max(0, Math.min(steps.length - 1, next)));
  }

  return (
    <section className="tutorial-player" aria-label={`${tutorial.title} tutorial`}>
      <div className="tutorial-player-heading">
        <div>
          <p className="tutorial-eyebrow">{tutorial.topic} · {tutorialDurationLabel(tutorial)}</p>
          <h3>{tutorial.title}</h3>
          <p className="tutorial-goal">{tutorial.goal}</p>
        </div>
        <div
          className="tutorial-progress"
          role="progressbar"
          aria-label="Tutorial progress"
          aria-valuemin={1}
          aria-valuemax={steps.length}
          aria-valuenow={stepIndex + 1}
        >
          <i style={{ width: `${((stepIndex + 1) / steps.length) * 100}%` }} />
        </div>
      </div>

      <div className={`tutorial-stage${lessMotion ? ' is-still' : ''}`}>
        <TutorialStage visual={step.visual} />
      </div>

      <p className="tutorial-caption" aria-live="polite">{step.caption}</p>

      <div className="tutorial-controls">
        <button
          className="mh-button-primary"
          type="button"
          onClick={() => {
            if (stepIndex >= steps.length - 1 && !playing) setStepIndex(0);
            setPlaying(!playing);
          }}
        >
          {playing ? 'Pause' : stepIndex >= steps.length - 1 ? 'Play again' : 'Play'}
        </button>
        <button
          className="mh-outline-button"
          type="button"
          onClick={() => { setPlaying(false); goTo(stepIndex - 1); }}
          disabled={stepIndex === 0}
        >
          Previous step
        </button>
        <button
          className="mh-outline-button"
          type="button"
          onClick={() => { setPlaying(false); goTo(stepIndex + 1); }}
          disabled={stepIndex >= steps.length - 1}
        >
          Next step
        </button>
        <p className="tutorial-step-count">Step {stepIndex + 1} of {steps.length} · {tutorialSeconds(tutorial)} seconds</p>
      </div>

      <details className="tutorial-transcript">
        <summary>Read the whole tutorial</summary>
        <ol>
          {steps.map((item) => <li key={item.caption}>{item.caption}</li>)}
        </ol>
      </details>
    </section>
  );
}
