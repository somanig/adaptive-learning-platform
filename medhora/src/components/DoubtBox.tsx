import { useId, useState } from 'react';
import type { User } from 'firebase/auth';
import { medhoraRequest } from '../lib/api';
import '../styles/doubt-box.css';

type Reply = { hint: string; distress: boolean; piiRedacted: boolean };
type State = 'closed' | 'open' | 'sending' | 'answered' | 'error';

const MAX_CHARS = 400;

// TASK-076. One doubt, one safe hint. The box sends only the words the child wrote;
// the Worker redacts personal details, refuses to give the answer and keeps the
// doubt for a reviewer to see.
export default function DoubtBox({ user, attemptId }: { user: User; attemptId?: string }) {
  const [state, setState] = useState<State>('closed');
  const [message, setMessage] = useState('');
  const [reply, setReply] = useState<Reply | null>(null);
  const [problem, setProblem] = useState('Write what is confusing you.');
  const boxId = useId();
  const hintId = useId();

  async function send() {
    if (state === 'sending') return;
    const text = message.trim();
    if (!text) {
      setProblem('Write a few words about what is confusing you, then ask again.');
      setState('error');
      return;
    }
    setState('sending');
    try {
      const result = await medhoraRequest<Reply>(user, '/api/doubts', {
        method: 'POST',
        body: JSON.stringify(attemptId ? { message: text, attemptId } : { message: text }),
      });
      setReply(result);
      setState('answered');
    } catch (cause) {
      setProblem(cause instanceof Error && cause.message ? cause.message : 'We could not send your doubt just now. Try again in a moment.');
      setState('error');
    }
  }

  if (state === 'closed') {
    return (
      <div className="doubt-box">
        <button type="button" className="doubt-open" onClick={() => setState('open')}>
          <span aria-hidden="true">💬</span> Stuck? Ask a question
        </button>
      </div>
    );
  }

  return (
    <section className="doubt-box is-open" aria-label="Ask a question about this task">
      <div className="doubt-heading">
        <h3>Ask about this task</h3>
        <button type="button" className="doubt-close" onClick={() => { setState('closed'); setReply(null); }} aria-label="Close the question box">✕</button>
      </div>

      {state === 'answered' && reply ? (
        <div className="doubt-answer" role="status" aria-live="polite">
          <p className="doubt-answer-label">{reply.distress ? 'A grown-up can help with this' : 'A hint for you'}</p>
          <p id={hintId}>{reply.hint}</p>
          {reply.piiRedacted ? <p className="doubt-note">We removed personal details from what you wrote.</p> : null}
          <p className="doubt-note">Your teacher or reviewer can see this question so they can help.</p>
          <button type="button" className="doubt-secondary" onClick={() => { setMessage(''); setReply(null); setState('open'); }}>
            Ask another question
          </button>
        </div>
      ) : (
        <>
          <label htmlFor={boxId}>What is confusing you?</label>
          <textarea
            id={boxId}
            value={message}
            maxLength={MAX_CHARS}
            rows={3}
            placeholder="For example: I do not understand which operation to use here."
            onChange={(event) => setMessage(event.target.value)}
            disabled={state === 'sending'}
          />
          <div className="doubt-actions">
            <span className="doubt-count">{message.length}/{MAX_CHARS}</span>
            <button type="button" className="doubt-primary" onClick={() => void send()} disabled={state === 'sending'}>
              {state === 'sending' ? 'Asking…' : 'Ask for a hint'}
            </button>
          </div>
          <p className="doubt-note">Do not write your name, email or phone number. A hint never gives the answer away.</p>
          {state === 'error' ? <p className="doubt-error" role="alert">{problem}</p> : null}
        </>
      )}
    </section>
  );
}
