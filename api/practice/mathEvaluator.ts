import type { EvaluatorSpec } from './evaluatorTypes';

export interface MathEvaluationOutcome {
  outcome: 'correct' | 'incorrect' | 'skipped' | 'invalid_format';
  score: number; // 0..1 deterministic
  normalizedValue: string;
  feedback: string;
  expectedDisplay: string;
}

export interface Rational {
  num: number;
  den: number;
}

export function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export function simplifyRational(r: Rational): Rational {
  if (r.den === 0) return { num: 0, den: 1 };
  const sign = r.den < 0 ? -1 : 1;
  const n = r.num * sign;
  const d = r.den * sign;
  const g = gcd(n, d);
  return { num: n / g, den: d / g };
}

export function parseRational(raw: string): Rational | null {
  const cleaned = raw.trim().replace(/,/g, '').replace(/\s+/g, ' ');
  if (!cleaned) return null;

  // Percentage e.g. "50%"
  const pctMatch = cleaned.match(/^([+-]?\d+(?:\.\d+)?)\s*%$/);
  if (pctMatch) {
    const val = Number(pctMatch[1]);
    if (!Number.isFinite(val)) return null;
    const scale = 10000;
    return simplifyRational({ num: Math.round(val * 100), den: scale });
  }

  // Mixed number e.g. "1 1/2"
  const mixedMatch = cleaned.match(/^([+-]?\d+)\s+(\d+)\s*\/\s*(\d+)$/);
  if (mixedMatch) {
    const whole = Number(mixedMatch[1]);
    const num = Number(mixedMatch[2]);
    const den = Number(mixedMatch[3]);
    if (den === 0 || !Number.isFinite(whole) || !Number.isFinite(num) || !Number.isFinite(den)) return null;
    const sign = whole < 0 ? -1 : 1;
    return simplifyRational({ num: sign * (Math.abs(whole) * den + num), den });
  }

  // Simple fraction e.g. "2/4"
  const fracMatch = cleaned.match(/^([+-]?\d+)\s*\/\s*(\d+)$/);
  if (fracMatch) {
    const num = Number(fracMatch[1]);
    const den = Number(fracMatch[2]);
    if (den === 0 || !Number.isFinite(num) || !Number.isFinite(den)) return null;
    return simplifyRational({ num, den });
  }

  // Plain integer or decimal (strip optional leading $ or trailing simple unit letters)
  const numericOnly = cleaned
    .replace(/^(?:SGD|\$)\s*/i, '')
    .replace(/\s*(?:cm²|m²|cm2|m2|cm|m|ml|l|kg|g|°|deg|degrees|stickers|buns|marbles|pens|boys|girls|beads|books|items|blocks|minutes|min)$/i, '')
    .trim();

  const numMatch = numericOnly.match(/^([+-]?\d+(?:\.\d+)?)$/);
  if (numMatch) {
    const rawDec = numMatch[1];
    if (!rawDec.includes('.')) {
      return { num: Number(rawDec), den: 1 };
    }
    const decimals = rawDec.split('.')[1].length;
    if (decimals > 6) return null;
    const factor = Math.pow(10, decimals);
    const num = Math.round(Number(rawDec) * factor);
    return simplifyRational({ num, den: factor });
  }

  return null;
}

export function rationalsEqual(a: Rational, b: Rational): boolean {
  const sa = simplifyRational(a);
  const sb = simplifyRational(b);
  return sa.num === sb.num && sa.den === sb.den;
}

export function formatRational(r: Rational): string {
  const s = simplifyRational(r);
  if (s.den === 1) return `${s.num}`;
  return `${s.num}/${s.den}`;
}

export function normalizeRatioString(raw: string): string | null {
  const match = raw.trim().match(/^(\d+)\s*:\s*(\d+)$/);
  if (!match) return null;
  const a = Number(match[1]);
  const b = Number(match[2]);
  if (a === 0 && b === 0) return '0:0';
  const g = gcd(a, b);
  return `${a / g}:${b / g}`;
}

/**
 * WS03 §9.2: Deterministic mathematical evaluation.
 * Never marks blank, skipped, or invalid format as "incorrect".
 * Accepts mathematically equivalent forms (e.g., 2/4 === 1/2, 0.5 === 50%) unless prohibited.
 */
export function evaluateDeterministicAnswer(
  rawInput: string,
  spec: EvaluatorSpec,
  isSkipped = false,
): MathEvaluationOutcome {
  if (isSkipped) {
    return {
      outcome: 'skipped',
      score: 0,
      normalizedValue: '',
      feedback: 'No problem — skipping is always fine. We will keep this idea open for when you are ready.',
      expectedDisplay: spec.canonicalAnswer,
    };
  }

  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      outcome: 'invalid_format',
      score: 0,
      normalizedValue: '',
      feedback: 'Please enter an answer, or choose "Not sure yet — skip for now".',
      expectedDisplay: spec.canonicalAnswer,
    };
  }

  if (spec.evaluatorType === 'exact_choice') {
    const targetNorm = spec.canonicalAnswer.trim().toLowerCase();
    const inputNorm = trimmed.toLowerCase();
    const eqList = (spec.acceptedEquivalents ?? []).map((e) => String(e).trim().toLowerCase());
    const matched = inputNorm === targetNorm || eqList.includes(inputNorm);
    return {
      outcome: matched ? 'correct' : 'incorrect',
      score: matched ? 1 : 0,
      normalizedValue: inputNorm,
      feedback: matched
        ? 'That matches the expected idea clearly.'
        : 'Not quite yet. Let us look closely at the reasoning step together.',
      expectedDisplay: spec.canonicalAnswer,
    };
  }

  // Ratio check if canonical contains ':'
  if (spec.canonicalAnswer.includes(':')) {
    const inputRatio = normalizeRatioString(trimmed);
    const targetRatio = normalizeRatioString(spec.canonicalAnswer);
    if (!inputRatio || !targetRatio) {
      return {
        outcome: 'invalid_format',
        score: 0,
        normalizedValue: '',
        feedback: 'Please write the ratio like 2 : 3.',
        expectedDisplay: spec.canonicalAnswer,
      };
    }
    const exactRaw = trimmed.replace(/\s+/g, '') === spec.canonicalAnswer.replace(/\s+/g, '');
    const matched = spec.requireSimplified ? exactRaw : inputRatio === targetRatio;
    return {
      outcome: matched ? 'correct' : 'incorrect',
      score: matched ? 1 : 0,
      normalizedValue: inputRatio,
      feedback: matched
        ? 'Nice work keeping the ratio order and proportion accurate.'
        : inputRatio === targetRatio
        ? 'Your ratio is equivalent! Try simplifying both terms to their smallest whole numbers.'
        : 'Double-check the order of the two groups and divide both numbers by the same factor.',
      expectedDisplay: spec.canonicalAnswer,
    };
  }

  const parsedInput = parseRational(trimmed);
  if (!parsedInput) {
    return {
      outcome: 'invalid_format',
      score: 0,
      normalizedValue: '',
      feedback:
        spec.evaluatorType === 'deterministic_fraction'
          ? 'Please enter whole numbers for numerator and denominator (for example 3/4).'
          : 'Please enter a valid number (for example 24, 0.5, or 3/4).',
      expectedDisplay: spec.canonicalAnswer,
    };
  }

  const parsedCanonical = parseRational(spec.canonicalAnswer);
  if (!parsedCanonical) {
    return {
      outcome: 'invalid_format',
      score: 0,
      normalizedValue: formatRational(parsedInput),
      feedback: 'This task could not be checked automatically. Your response was saved safely.',
      expectedDisplay: spec.canonicalAnswer,
    };
  }

  // Check if denominator is zero
  if (/\/\s*0\b/.test(trimmed)) {
    return {
      outcome: 'invalid_format',
      score: 0,
      normalizedValue: '',
      feedback: 'The denominator cannot be zero. Please adjust your fraction.',
      expectedDisplay: spec.canonicalAnswer,
    };
  }

  const allowEquiv = spec.allowEquivalentForms !== false;
  const exactEqual = rationalsEqual(parsedInput, parsedCanonical);

  let equivalentMatch = false;
  if (!exactEqual && allowEquiv && spec.acceptedEquivalents) {
    equivalentMatch = spec.acceptedEquivalents.some((eq) => {
      const pEq = parseRational(String(eq));
      return pEq ? rationalsEqual(parsedInput, pEq) : false;
    });
  }

  // Tolerance match for decimals if configured
  let toleranceMatch = false;
  if (!exactEqual && !equivalentMatch && typeof spec.tolerance === 'number' && spec.tolerance > 0) {
    const inVal = parsedInput.num / parsedInput.den;
    const targetVal = parsedCanonical.num / parsedCanonical.den;
    toleranceMatch = Math.abs(inVal - targetVal) <= spec.tolerance;
  }

  // If simplest form strictly required
  if ((exactEqual || equivalentMatch) && spec.requireSimplified) {
    const rawFrac = trimmed.match(/^([+-]?\d+)\s*\/\s*(\d+)$/);
    if (rawFrac) {
      const rn = Math.abs(Number(rawFrac[1]));
      const rd = Math.abs(Number(rawFrac[2]));
      if (gcd(rn, rd) > 1) {
        return {
          outcome: 'incorrect',
          score: 0.5, // Partial credit for equivalent value not yet simplified
          normalizedValue: `${rawFrac[1]}/${rawFrac[2]}`,
          feedback: 'Your fraction has the right value! Now divide the top and bottom by a common factor to write it in simplest form.',
          expectedDisplay: spec.canonicalAnswer,
        };
      }
    }
  }

  const isCorrect = exactEqual || equivalentMatch || toleranceMatch;
  return {
    outcome: isCorrect ? 'correct' : 'incorrect',
    score: isCorrect ? 1 : 0,
    normalizedValue: formatRational(parsedInput),
    feedback: isCorrect
      ? 'That value is mathematically equivalent and accurate.'
      : 'Not quite yet. Let us check the working step calmly.',
    expectedDisplay: spec.canonicalAnswer,
  };
}
