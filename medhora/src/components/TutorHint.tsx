// TASK-050. The tutor entry on the practice screen.
//
// It appears only after a wrong first answer, next to the hint the step feedback
// already gave, so a child can ask for one more small step before trying again. It
// shows nothing at all when the tutor is off or when a parent has not allowed the
// tutor scope, so the screen looks the same as before for every child today.

import { useEffect, useId, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  askTutorForQuestion,
  loadTutorStatus,
  TUTOR_MESSAGES,
  type TutorStatus,
} from '../lib/tutorApi';

const MAX_MESSAGE_CHARS = 300;

type Props = {
  user: User;
  attemptId: string;
};

const OFF_NOTE = 'The tutor is not switched on yet. Your hint above still works.';
const NO_CONSENT_NOTE = 'A parent needs to allow tutor hints first. Your hint above still works.';

export function TutorHint({ user, attemptId }: Props) {
  const [status, setStatus] = useState<TutorStatus | null>(null);
  const [message, setMessage] = useState('');
  const [reply, setReply] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const inputId = useId();

  useEffect(() => {
    let live = true;
    void loadTutorStatus(user).then((next) => {
      if (live) setStatus(next);
    });
    return () => {
      live = false;
    };
  }, [user]);

  if (!status) return null;

  if (!status.available) {
    const note = status.reason === 'no_consent' ? NO_CONSENT_NOTE : OFF_NOTE;
    return <p className="practice-tutor-note">{note}</p>;
  }

  const ask = async () => {
    setBusy(true);
    setNotice('');
    try {
      const outcome = await askTutorForQuestion(user, {
        attemptId,
        intent: 'hint',
        hintLevel: 1,
        learnerMessage: message,
      });
      if (outcome.kind === 'reply') {
        setReply(outcome.reply.text);
      } else if (outcome.kind === 'refused') {
        setNotice(outcome.message);
      } else {
        setNotice(TUTOR_MESSAGES.UNAVAILABLE_MESSAGE);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="practice-tutor">
      <label className="practice-tutor-label" htmlFor={inputId}>
        Ask the tutor for one more hint
      </label>
      <p className="practice-tutor-note">The tutor never gives the answer. It helps you take the next small step.</p>
      <input
        id={inputId}
        className="practice-tutor-input"
        value={message}
        maxLength={MAX_MESSAGE_CHARS}
        placeholder="What are you stuck on? (optional)"
        onChange={(event) => setMessage(event.target.value)}
        disabled={busy}
      />
      <button type="button" className="mh-outline-button" onClick={() => { void ask(); }} disabled={busy}>
        {busy ? 'Asking…' : 'Ask the tutor'}
      </button>
      <div role="status" aria-live="polite" className="practice-tutor-reply">
        {reply !== '' && <p>{reply}</p>}
        {notice !== '' && <p>{notice}</p>}
      </div>
    </div>
  );
}
