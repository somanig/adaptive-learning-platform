// PII pre-screen and child-safety distress check, ported from
// src/lib/aiTutor.ts (WS06 §13).

const DISTRESS_PATTERNS: readonly RegExp[] = [
  /\b(hurt myself|kill myself|don't want to live|want to die|abuse|hit me|scared at home)\b/i,
];

export const DISTRESS_MESSAGE =
  'It sounds like you might be going through a hard time. Please pause maths for now and talk to a trusted adult — like a parent, guardian, or teacher. You do not have to carry that alone.';

export interface PreSafetyResult {
  safeToProceed: boolean;
  sanitizedText: string;
  piiRedacted: boolean;
  distressDetected: boolean;
  calmMessage?: string;
}

export interface RedactionResult {
  text: string;
  redacted: boolean;
}

// Strips contact and identity patterns. Regexes are created per call so the
// global flag cannot carry state between calls.
export function redactPersonalData(rawInput: string): RedactionResult {
  let sanitized = rawInput;
  let redacted = false;

  const rules: readonly (readonly [RegExp, string])[] = [
    [/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[redacted-email]'],
    [/\b[STFGM]\d{7}[A-Z]\b/gi, '[redacted-id]'],
    [/(?:\+65[\s-]?)?\b[689]\d{3}[\s-]?\d{4}\b/g, '[redacted-phone]'],
  ];

  for (const [rx, label] of rules) {
    if (rx.test(sanitized)) {
      sanitized = sanitized.replace(rx, label);
      redacted = true;
    }
  }

  return { text: sanitized, redacted };
}

export function detectDistress(rawInput: string): boolean {
  return DISTRESS_PATTERNS.some((rx) => rx.test(rawInput));
}

export function runSafetyPreScreen(rawInput: string): PreSafetyResult {
  if (detectDistress(rawInput)) {
    return {
      safeToProceed: false,
      sanitizedText: '',
      piiRedacted: false,
      distressDetected: true,
      calmMessage: DISTRESS_MESSAGE,
    };
  }

  const { text, redacted } = redactPersonalData(rawInput);
  return {
    safeToProceed: true,
    sanitizedText: text,
    piiRedacted: redacted,
    distressDetected: false,
  };
}
