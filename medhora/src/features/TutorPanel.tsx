import { useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import { featuresApi, type TutorAnswer } from '../lib/featuresApi';
import './TutorPanel.css';

function errorMessage(cause: unknown, fallback: string): string {
  return cause instanceof Error && cause.message ? cause.message : fallback;
}

function needsGuardianConsent(message: string): boolean {
  return /consent|guardian/i.test(message);
}

export default function TutorPanel(props: { user: User; onClose: () => void }) {
  const { user, onClose } = props;

  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState<TutorAnswer | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [consentNeeded, setConsentNeeded] = useState(false);

  async function ask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = question.trim();
    if (trimmed.length < 3) {
      setError('Ask a short question about your maths, for example “How do I compare 3/4 and 5/8?”.');
      setConsentNeeded(false);
      return;
    }
    setLoading(true);
    setError('');
    setConsentNeeded(false);
    setAnswer(null);
    try {
      const result = await featuresApi.askTutor(user, trimmed);
      setAnswer(result);
      setQuestion('');
    } catch (cause) {
      const message = errorMessage(cause, 'The tutor could not answer just now.');
      setError(message);
      setConsentNeeded(needsGuardianConsent(message));
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="mh-tutor">
      <div className="mh-tutor-top">
        <p className="mh-eyebrow">WORKED-EXAMPLE HINTS</p>
        <button type="button" className="mh-tutor-close" onClick={onClose}>
          Close tutor
        </button>
      </div>

      <p className="mh-tutor-intro">
        The tutor shows a worked example for your saved level. Ask about the step you are stuck on.
      </p>

      <form className="mh-tutor-form" onSubmit={ask}>
        <label className="mh-tutor-label" htmlFor="mh-tutor-question">
          Your question
        </label>
        <div className="mh-tutor-composer">
          <input
            id="mh-tutor-question"
            className="mh-tutor-field"
            value={question}
            maxLength={300}
            autoComplete="off"
            onChange={(event) => setQuestion(event.target.value)}
            placeholder="How do I compare two fractions?"
          />
          <button
            type="submit"
            className="mh-button-primary"
            disabled={loading || !question.trim()}
          >
            {loading ? 'Asking…' : 'Ask'}
          </button>
        </div>
      </form>

      {error && (
        <p className="mh-error" role="alert">
          {error}
        </p>
      )}

      {consentNeeded && (
        <p className="mh-tutor-consent">
          A grown-up needs to approve practice first. Once your guardian has approved practice, come back and
          ask your question again.
        </p>
      )}

      <div className="mh-tutor-result" aria-live="polite">
        {loading && (
          <p className="mh-tutor-waiting" role="status">
            Finding a worked example…
          </p>
        )}

        {!loading && answer && (
          <article className="mh-tutor-answer">
            {answer.matched && answer.topic && (
              <p className="mh-tutor-topic">Matched topic · {answer.topic}</p>
            )}
            <p className="mh-tutor-answer-body">{answer.answer}</p>
          </article>
        )}

        {!loading && !answer && !error && (
          <p className="mh-tutor-idle">
            Hints stay inside your saved level. Nothing is graded here, so ask as often as you need.
          </p>
        )}
      </div>
    </section>
  );
}
