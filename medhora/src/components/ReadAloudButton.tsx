import { useCallback, useEffect, useRef, useState } from 'react';
import '../styles/study-comfort.css';

type Props = {
  text: string;
  label?: string;
  stopLabel?: string;
  className?: string;
};

function speechAvailable(): boolean {
  return typeof window !== 'undefined'
    && typeof window.speechSynthesis?.cancel === 'function'
    && typeof window.SpeechSynthesisUtterance === 'function';
}

function cancelSpeech() {
  if (speechAvailable()) window.speechSynthesis.cancel();
}

/**
 * Reads one piece of text with the browser's own voice. Nothing is spoken until
 * the child asks for it, and it stops when they leave the screen.
 */
export default function ReadAloudButton({ text, label = 'Read aloud', stopLabel = 'Stop reading', className }: Props) {
  const [speaking, setSpeaking] = useState(false);
  const supported = useRef(speechAvailable()).current;
  const readable = text.trim();
  const lastText = useRef(readable);

  const stop = useCallback(() => {
    cancelSpeech();
    setSpeaking(false);
  }, []);

  useEffect(() => () => cancelSpeech(), []);

  // A new question ends the old reading rather than letting it run on. The guard
  // keeps this off the first render, so it never silences another screen's reading.
  useEffect(() => {
    if (lastText.current === readable) return;
    lastText.current = readable;
    cancelSpeech();
    setSpeaking(false);
  }, [readable]);

  if (!supported || readable === '') return null;

  function toggle() {
    if (speaking) {
      stop();
      return;
    }
    const synth = window.speechSynthesis;
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(readable);
    utterance.lang = 'en-SG';
    utterance.rate = 0.95;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    synth.speak(utterance);
    setSpeaking(true);
  }

  return (
    <button
      type="button"
      className={className ? `mh-readaloud ${className}` : 'mh-readaloud'}
      aria-pressed={speaking}
      onClick={toggle}
    >
      <span aria-hidden="true">{speaking ? '■' : '🔊'}</span>
      {speaking ? stopLabel : label}
    </button>
  );
}
