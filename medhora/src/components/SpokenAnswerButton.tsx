import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createSpeechInput,
  readSpeechEvent,
  scoreSpokenAnswer,
  speechInputAvailable,
  type SpeechRecognitionLike,
  type SpokenCheck,
} from '../lib/spokenAnswer';
import '../styles/spoken-answer.css';

type Props = {
  /** The question's own answer, used for the on-device check. */
  expectedAnswer: string;
  disabled?: boolean;
  /** Called with the number the child said, ready for the practise box. */
  onAnswer: (answer: string) => void;
};

const BLOCKED_NOTE = 'The microphone is blocked. Type your answer in the box instead.';
const NO_MIC_NOTE = 'No microphone was found. Type your answer in the box instead.';
const OFFLINE_NOTE = 'Voice answers need a connection here. Type your answer in the box instead.';
const QUIET_NOTE = 'I did not hear anything. Try again, or type your answer.';

function noteForError(error: string): string | null {
  if (error === 'not-allowed' || error === 'service-not-allowed') return BLOCKED_NOTE;
  if (error === 'audio-capture') return NO_MIC_NOTE;
  if (error === 'network') return OFFLINE_NOTE;
  if (error === 'no-speech') return QUIET_NOTE;
  if (error === 'aborted') return null;
  return 'I could not hear that. Try again, or type your answer.';
}

function verdictFor(check: SpokenCheck): string {
  if (check.outcome === 'unclear') return 'I could not hear a number. Try again, or type your answer.';
  return check.outcome === 'correct'
    ? 'The quick check on this device says that matches.'
    : 'The quick check on this device says that does not match yet.';
}

/**
 * Lets a child say the answer instead of typing it. The browser turns the speech
 * into words, the words are scored here on the device, and the number goes to the
 * practise box so the usual answer check records it. With no voice input the box
 * stays the way in, and the screen says so.
 */
export default function SpokenAnswerButton({ expectedAnswer, disabled = false, onAnswer }: Props) {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [note, setNote] = useState<string>('');
  const [check, setCheck] = useState<SpokenCheck | null>(null);
  const supported = useRef(speechInputAvailable()).current;
  const voice = useRef<SpeechRecognitionLike | null>(null);

  const stop = useCallback(() => {
    voice.current?.abort();
    voice.current = null;
    setListening(false);
    setInterim('');
  }, []);

  useEffect(() => () => stop(), [stop]);

  // A new question clears the last answer rather than leaving it beside a
  // different number. The guard keeps this off the first render.
  const lastQuestion = useRef(expectedAnswer);
  useEffect(() => {
    if (lastQuestion.current === expectedAnswer) return;
    lastQuestion.current = expectedAnswer;
    stop();
    setNote('');
    setCheck(null);
  }, [expectedAnswer, stop]);

  if (!supported) {
    return (
      <p className="mh-spoken-note">
        Speaking the answer needs voice input, which this browser does not have. Type the answer in the box instead.
      </p>
    );
  }

  function finish(transcript: string) {
    const scored = scoreSpokenAnswer(transcript, expectedAnswer);
    setCheck(scored);
    setNote('');
    setInterim('');
    if (scored.answer !== null) onAnswer(scored.answer);
  }

  function start() {
    if (disabled || listening) return;
    const recognition = createSpeechInput();
    if (!recognition) {
      setNote(BLOCKED_NOTE);
      return;
    }
    recognition.lang = 'en-SG';
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event) => {
      const heard = readSpeechEvent(event);
      if (heard.interim !== '') setInterim(heard.interim);
      if (heard.final !== '') finish(heard.final);
    };
    recognition.onerror = (event) => {
      const message = noteForError(event.error);
      voice.current = null;
      setListening(false);
      setInterim('');
      if (message) setNote(message);
    };
    recognition.onend = () => {
      voice.current = null;
      setListening(false);
      setInterim('');
    };
    try {
      recognition.start();
      voice.current = recognition;
      setListening(true);
      setNote('');
      setCheck(null);
    } catch {
      // A second tap before the browser has stopped the first listen throws.
      setNote('Voice answers are busy. Try again in a moment.');
    }
  }

  return (
    <div className="mh-spoken">
      <button
        type="button"
        className="mh-spoken-button"
        aria-pressed={listening}
        disabled={disabled}
        onClick={listening ? stop : start}
      >
        <span aria-hidden="true">{listening ? '■' : '🎤'}</span>
        {listening ? 'Stop and score my answer' : 'Say my answer'}
      </button>
      <p className="mh-spoken-hint">
        Say the answer out loud. It is scored on this device and then checked like a typed answer. Nothing is recorded.
      </p>
      <div role="status" aria-live="polite" className="mh-spoken-status">
        {listening && <p>{interim === '' ? 'Listening… say your answer, then tap stop.' : `Hearing “${interim}”…`}</p>}
        {note !== '' && <p className="mh-spoken-note">{note}</p>}
        {check && (
          <p className={check.outcome === 'correct' ? 'mh-spoken-heard is-correct' : 'mh-spoken-heard'}>
            I heard “{check.heard}”. {verdictFor(check)}
          </p>
        )}
      </div>
    </div>
  );
}
