import '../styles/parent-onboarding.css';

type Props = {
  /** How many children the parent has already linked. */
  linkedCount: number;
  /** How many of those children have practice and progress details turned on. */
  consentedCount: number;
  loading: boolean;
};

type Step = { title: string; detail: string; done: boolean };

/**
 * Short guide for a parent who is here for the first time: find the code, link the
 * child, say yes to practice. It reads only the state the dashboard already holds, so
 * it cannot drift from what the parent actually did.
 */
export function ParentOnboardingGuide({ linkedCount, consentedCount, loading }: Props) {
  const linked = linkedCount > 0;
  const steps: Step[] = [
    {
      title: 'Ask your child for their link code',
      detail:
        'When your child signs in, their screen shows a 6-character code under “Guardian consent required”. It is the same code every time, and nobody else can use it.',
      done: linked,
    },
    {
      title: 'Enter the code in this page',
      detail:
        'Type it into “Connect your child’s learning space” above and press Link child. Their account then appears here, with their practice paused.',
      done: linked,
    },
    {
      title: 'Say yes to practice and progress',
      detail:
        'On your child’s card, press “Turn on practice and progress details”. That starts their practice and lets you see topics practised and weekly activity. You can withdraw it whenever you like.',
      done: consentedCount > 0,
    },
  ];

  const doneCount = steps.filter((step) => step.done).length;
  const complete = doneCount === steps.length;
  const currentIndex = steps.findIndex((step) => !step.done);

  if (complete) {
    return (
      <section className="parent-guide is-complete" aria-label="Getting started" data-testid="parent-guide">
        <span className="parent-guide-badge" aria-hidden="true">✓</span>
        <div>
          <h2>You are all set</h2>
          <p>
            Linking and consent are done, so practice can run. Everything below is a record of what your
            child has practised; it is not a score or a measure of how clever they are.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="parent-guide" aria-label="Getting started" data-testid="parent-guide">
      <div className="parent-guide-heading">
        <div>
          <p className="eyebrow">GETTING STARTED</p>
          <h2>Two minutes, three steps</h2>
        </div>
        <span className="parent-guide-progress" data-testid="parent-guide-progress">
          {loading ? 'Checking your account…' : `Step ${currentIndex + 1} of ${steps.length}`}
        </span>
      </div>
      <ol className="parent-guide-steps">
        {steps.map((step, index) => {
          const state = step.done ? 'done' : index === currentIndex ? 'current' : 'todo';
          return (
            <li key={step.title} data-testid={`parent-guide-step-${index + 1}`} data-state={state} aria-current={state === 'current' ? 'step' : undefined}>
              <span className="parent-guide-marker" aria-hidden="true">{step.done ? '✓' : index + 1}</span>
              <div>
                <h3>{step.title}</h3>
                <p>{step.detail}</p>
              </div>
              <span className="parent-guide-state">{state === 'done' ? 'Done' : state === 'current' ? 'Next' : 'Later'}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
