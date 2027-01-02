// TASK-107. Scoring a spoken answer.
//
// The browser turns speech into text where it has voice input. That text is
// read here, on the device: the words become a number, the number is compared
// with the question's own answer, and the number goes back to the practise box
// so the usual answer check records the attempt. No audio and no transcript are
// sent anywhere by this code, and nothing is kept after the question changes.

export type SpokenOutcome = 'correct' | 'incorrect' | 'unclear';

export type SpokenCheck = {
  /** What the child said, trimmed for the "I heard" line. */
  heard: string;
  /** The answer to put in the practise box, or null when no number was heard. */
  answer: string | null;
  outcome: SpokenOutcome;
};

type Reading = { value: number; text: string };

const SMALL_WORDS: Record<string, number> = {
  zero: 0, nought: 0, nil: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
  seventeen: 17, eighteen: 18, nineteen: 19,
};

const TENS_WORDS: Record<string, number> = {
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
};

const FRACTION_WORDS: Record<string, number> = {
  half: 2, halves: 2, third: 3, thirds: 3, quarter: 4, quarters: 4, fourth: 4, fourths: 4,
  fifth: 5, fifths: 5, sixth: 6, sixths: 6, eighth: 8, eighths: 8, tenth: 10, tenths: 10,
};

// Words a child wraps around the answer. They carry no value, so they are dropped.
const FILLER_WORDS = new Set([
  'the', 'a', 'an', 'answer', 'is', 'it', 'its', 'that', 'this', 'i', 'think', 'said', 'say',
  'my', 'equals', 'equal', 'to', 'yes', 'um', 'er', 'so', 'about',
]);

const SIGN_WORDS = new Set(['minus', 'negative']);

function gcd(a: number, b: number): number {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) {
    const next = a % b;
    a = b;
    b = next;
  }
  return a || 1;
}

function fractionText(numerator: number, denominator: number): string {
  const divisor = gcd(numerator, denominator);
  const num = numerator / divisor;
  const den = denominator / divisor;
  return den === 1 ? String(num) : `${num}/${den}`;
}

function tokenise(transcript: string): string[] {
  return transcript
    .toLowerCase()
    .replace(/½/g, ' 1/2 ')
    .replace(/¼/g, ' 1/4 ')
    .replace(/¾/g, ' 3/4 ')
    .replace(/[^a-z0-9/.-]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter((token) => token !== '');
}

function digitValue(token: string): number | null {
  if (/^\d$/.test(token)) return Number(token);
  const word = SMALL_WORDS[token];
  return word !== undefined && word < 10 ? word : null;
}

/** Reads whole number words: "twenty five", "one hundred and five", "1200". */
function readWhole(tokens: string[]): number | null {
  let total = 0;
  let current = 0;
  let seen = false;
  for (const token of tokens) {
    if (token === 'and') continue;
    if (SMALL_WORDS[token] !== undefined) {
      current += SMALL_WORDS[token];
      seen = true;
      continue;
    }
    if (TENS_WORDS[token] !== undefined) {
      current += TENS_WORDS[token];
      seen = true;
      continue;
    }
    if (token === 'hundred') {
      current = (current || 1) * 100;
      seen = true;
      continue;
    }
    if (token === 'thousand') {
      total += (current || 1) * 1000;
      current = 0;
      seen = true;
      continue;
    }
    if (/^\d+$/.test(token)) {
      current += Number(token);
      seen = true;
      continue;
    }
    if (token === 'point' || token === 'dot') {
      // A decimal that lost its separator position is not worth guessing at.
      return null;
    }
    return null;
  }
  return seen ? total + current : null;
}

/** Reads "twelve point five", "point five" and "12.5". */
function readDecimal(tokens: string[]): Reading | null {
  const marker = tokens.findIndex((token) => token === 'point' || token === 'dot');
  if (marker === -1) return null;
  const wholeTokens = tokens.slice(0, marker);
  const decimalTokens = tokens.slice(marker + 1);
  if (decimalTokens.length === 0) return null;
  const whole = wholeTokens.length === 0 ? 0 : readWhole(wholeTokens);
  if (whole === null) return null;
  const digits = decimalTokens.map(digitValue);
  if (digits.some((digit) => digit === null)) return null;
  const value = Number(`${whole}.${digits.join('')}`);
  return { value, text: String(value) };
}

/** Reads "three quarters", "one half", "one and a half", "three over four" and "3/4". */
function readFraction(tokens: string[]): Reading | null {
  if (tokens.length === 0) return null;

  const overAt = tokens.indexOf('over');
  if (overAt > 0 && overAt < tokens.length - 1) {
    const numerator = readWhole(tokens.slice(0, overAt));
    const denominator = readWhole(tokens.slice(overAt + 1));
    if (numerator === null || denominator === null || denominator === 0) return null;
    return { value: numerator / denominator, text: fractionText(numerator, denominator) };
  }

  const andAt = tokens.lastIndexOf('and');
  if (andAt > 0) {
    const tail = tokens.slice(andAt + 1);
    const whole = readWhole(tokens.slice(0, andAt));
    const denominator = FRACTION_WORDS[tail[tail.length - 1] ?? ''];
    const unitOnly = tail.length === 1 || (tail.length === 2 && (tail[0] === 'a' || tail[0] === 'an'));
    if (denominator !== undefined && unitOnly && whole !== null) {
      const value = whole + 1 / denominator;
      return { value, text: String(value) };
    }
  }

  const last = tokens[tokens.length - 1]!;
  const denominator = FRACTION_WORDS[last];
  if (denominator !== undefined) {
    const head = tokens.slice(0, -1).filter((token) => token !== 'and');
    const numerator = head.length === 0 ? 1 : readWhole(head);
    if (numerator === null) return null;
    return { value: numerator / denominator, text: fractionText(numerator, denominator) };
  }

  const written = /^(\d+)\/(\d+)$/.exec(tokens[0]!);
  if (written && tokens.length === 1) {
    const numerator = Number(written[1]);
    const den = Number(written[2]);
    if (den === 0) return null;
    return { value: numerator / den, text: fractionText(numerator, den) };
  }
  return null;
}

/**
 * Every reading of the speech that the app is willing to stand behind. A spoken
 * percentage has two sensible readings, "25" and "0.25", so both are offered and
 * the question's own answer decides which one it was.
 */
function readSpokenNumber(transcript: string): Reading[] {
  const raw = tokenise(transcript);
  if (raw.length === 0) return [];

  let sign = 1;
  let tokens = raw;
  while (tokens.length > 0 && (SIGN_WORDS.has(tokens[0]!) || FILLER_WORDS.has(tokens[0]!))) {
    if (SIGN_WORDS.has(tokens[0]!)) sign = -1;
    tokens = tokens.slice(1);
  }

  let percent = false;
  if (tokens[tokens.length - 1] === 'percent') {
    percent = true;
    tokens = tokens.slice(0, -1);
  } else if (tokens[tokens.length - 2] === 'per' && tokens[tokens.length - 1] === 'cent') {
    percent = true;
    tokens = tokens.slice(0, -2);
  }

  const readings: Reading[] = [];
  const joined = tokens.join('');
  if (/^\d+(\.\d+)?$/.test(joined)) {
    const value = Number(joined);
    readings.push({ value, text: String(value) });
  } else {
    const fraction = readFraction(tokens);
    const decimal = fraction ? null : readDecimal(tokens);
    if (fraction) readings.push(fraction);
    else if (decimal) readings.push(decimal);
    else {
      const whole = readWhole(tokens);
      if (whole !== null) readings.push({ value: whole, text: String(whole) });
    }
  }

  if (readings.length === 0) return [];

  const signed = readings.map((reading) => ({
    value: reading.value * sign,
    text: reading.value === 0 ? reading.text : sign < 0 ? `-${reading.text}` : reading.text,
  }));

  if (!percent) return signed;

  return signed.flatMap((reading) => [
    reading,
    { value: reading.value / 100, text: String(reading.value / 100) },
  ]);
}

/** The number behind an answer string, so "0.75", "3/4" and " 0.750 " compare equal. */
export function answerValue(answer: string): number | null {
  const text = answer.trim().toLowerCase().replace(/,/g, '').replace(/%$/, '');
  if (text === '') return null;
  const fraction = /^(-?\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)$/.exec(text);
  if (fraction) {
    const numerator = Number(fraction[1]);
    const denominator = Number(fraction[2]);
    if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator === 0) return null;
    return numerator / denominator;
  }
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
}

/**
 * Scores one spoken answer against the question's answer. The match is decided on
 * the device with the same tolerance the practise check uses, so a number heard
 * as "twelve point five" still matches an answer of "12.50".
 */
export function scoreSpokenAnswer(transcript: string, expectedAnswer: string): SpokenCheck {
  const heard = transcript.trim();
  if (heard === '') return { heard, answer: null, outcome: 'unclear' };

  const readings = readSpokenNumber(heard);
  if (readings.length === 0) return { heard, answer: null, outcome: 'unclear' };

  const expected = answerValue(expectedAnswer);
  const match = expected === null
    ? undefined
    : readings.find((reading) => Math.abs(reading.value - expected) < 1e-6);
  const chosen = match ?? readings[0]!;

  return {
    heard,
    answer: chosen.text,
    outcome: expected !== null && match ? 'correct' : 'incorrect',
  };
}

/** The part of the browser voice-input API this screen uses, and nothing more. */
export type SpeechResultEvent = {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: { isFinal: boolean; 0: { transcript: string } };
  };
};

export type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: SpeechResultEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
};

type SpeechWindow = {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
};

/** True when the browser offers speech input, which not every browser does. */
export function speechInputAvailable(): boolean {
  if (typeof window === 'undefined') return false;
  const holder = window as unknown as SpeechWindow;
  return typeof (holder.SpeechRecognition ?? holder.webkitSpeechRecognition) === 'function';
}

export function createSpeechInput(): SpeechRecognitionLike | null {
  if (!speechInputAvailable()) return null;
  const holder = window as unknown as SpeechWindow;
  const Voice = holder.SpeechRecognition ?? holder.webkitSpeechRecognition;
  return Voice ? new Voice() : null;
}

/** The finished and in-progress words carried by one result event. */
export function readSpeechEvent(event: SpeechResultEvent): { final: string; interim: string } {
  let final = '';
  let interim = '';
  for (let index = 0; index < event.results.length; index += 1) {
    const result = event.results[index];
    if (!result) continue;
    const text = result[0]?.transcript ?? '';
    if (result.isFinal) final += ` ${text}`;
    else interim += ` ${text}`;
  }
  return { final: final.trim(), interim: interim.trim() };
}
