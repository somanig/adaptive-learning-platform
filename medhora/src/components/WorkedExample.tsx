import type { WorkedExample as WorkedExampleData } from '../lib/api';
import '../styles/worked-example.css';

// Shown once, between choosing a practice method and the first question, so the
// child sees how a question of this kind is worked through before trying one.

type Props = {
  example: WorkedExampleData;
  onStart: () => void;
};

export default function WorkedExample({ example, onStart }: Props) {
  return (
    <section className="worked-example" aria-label="Worked example before practice">
      <header className="worked-example-head">
        <p className="worked-example-eyebrow">WORKED EXAMPLE</p>
        <h2>Let's look at one first</h2>
        <p className="worked-example-topic">{example.topic}</p>
      </header>

      <p className="worked-example-problem">{example.problem}</p>

      <ol className="worked-example-steps">
        {example.steps.map((step, index) => (
          <li key={`${index}-${step}`}>{step}</li>
        ))}
      </ol>

      <p className="worked-example-answer">
        <span>Answer</span> {example.finalAnswer}
      </p>

      <button type="button" className="worked-example-start" onClick={onStart}>
        I'm ready to practise
      </button>
    </section>
  );
}
