import { gcd, parseRational, rationalsEqual } from './mathEvaluator';
import type { HintLevel } from '../types/domain';

// ---------- WS06 §7.1: Deterministic Answer-Leak Prevention Pipeline (L0–L3) ----------
const NUMBER_WORD_MAP: Record<string, number> = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
  hundred: 100,
};

const FRACTION_WORD_MAP: Record<string, string> = {
  'half': '1/2',
  'one half': '1/2',
  'one-half': '1/2',
  'quarter': '1/4',
  'one quarter': '1/4',
  'three quarters': '3/4',
  'three-quarters': '3/4',
  'one third': '1/3',
  'two thirds': '2/3',
  'one fifth': '1/5',
  'two fifths': '2/5',
  'three fifths': '3/5',
  'four fifths': '4/5',
};

export interface LeakCheckResult {
  leaked: boolean;
  reason?: string;
  matchedToken?: string;
  verdict: 'PASS' | 'BLOCK';
}

function extractNumbersFromText(text: string): { raw: string; val: number; isEquationResult?: boolean }[] {
  const results: { raw: string; val: number; isEquationResult?: boolean }[] = [];

  // 1) Check inline arithmetic expressions like "6 × 4 = 24", "3 + 5 = 8", "10 - 6 = 4", "8 / 2 = 4"
  const eqRx = /(\d+(?:\.\d+)?)\s*([+\-−×*÷/])\s*(\d+(?:\.\d+)?)\s*=\s*(\d+(?:\.\d+)?)/g;
  let m: RegExpExecArray | null;
  while ((m = eqRx.exec(text)) !== null) {
    const a = Number(m[1]);
    const op = m[2];
    const b = Number(m[3]);
    const rhs = Number(m[4]);
    let computed = NaN;
    if (op === '+') computed = a + b;
    else if (op === '-' || op === '−') computed = a - b;
    else if (op === '×' || op === '*') computed = a * b;
    else if ((op === '÷' || op === '/') && b !== 0) computed = a / b;
    if (Number.isFinite(rhs)) {
      results.push({ raw: m[0], val: rhs, isEquationResult: true });
    }
    if (Number.isFinite(computed) && Math.abs(computed - rhs) < 1e-6) {
      results.push({ raw: `${a} ${op} ${b}`, val: computed, isEquationResult: true });
    }
  }

  // 2) Compound word numbers e.g. "twenty-four" / "twenty four"
  const compoundRx = /\b(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)[\s-](one|two|three|four|five|six|seven|eight|nine)\b/gi;
  while ((m = compoundRx.exec(text)) !== null) {
    const tens = NUMBER_WORD_MAP[m[1].toLowerCase()] ?? 0;
    const ones = NUMBER_WORD_MAP[m[2].toLowerCase()] ?? 0;
    results.push({ raw: m[0], val: tens + ones });
  }

  // 3) Single word numbers (excluding parts of compound already matched)
  const stripped = text.replace(compoundRx, ' ');
  const wordRx = /\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)\b/gi;
  while ((m = wordRx.exec(stripped)) !== null) {
    const w = m[1].toLowerCase();
    if (w in NUMBER_WORD_MAP) {
      results.push({ raw: m[0], val: NUMBER_WORD_MAP[w] });
    }
  }

  // 4) Standalone integers/decimals (avoid matching numerator/denominator of fractions caught separately)
  const fracSafe = text.replace(/\d+\s*\/\s*\d+/g, ' ');
  const numRx = /(?:SGD|\$)?\b(\d+(?:\.\d+)?)\b(?:\s*(?:cm²|m²|cm|m|ml|l|kg|g|°|%))?/gi;
  while ((m = numRx.exec(fracSafe)) !== null) {
    const rawTok = m[0].trim();
    const numVal = Number(m[1]);
    if (Number.isFinite(numVal)) {
      // Check if percentage
      if (rawTok.endsWith('%')) {
        results.push({ raw: rawTok, val: numVal / 100 });
      }
      results.push({ raw: rawTok, val: numVal });
    }
  }

  return results;
}

function extractFractionsFromText(text: string): string[] {
  const out: string[] = [];
  const fracRx = /\b(\d+)\s*\/\s*(\d+)\b/g;
  let m: RegExpExecArray | null;
  while ((m = fracRx.exec(text)) !== null) {
    out.push(`${m[1]}/${m[2]}`);
  }
  const lower = text.toLowerCase();
  for (const [phrase, frac] of Object.entries(FRACTION_WORD_MAP)) {
    const rx = new RegExp(`\\b${phrase.replace(/-/g, '[\\s-]')}\\b`, 'i');
    if (rx.test(lower)) {
      out.push(frac);
    }
  }
  return out;
}

/**
 * Extract literal numbers appearing in the question stem for the False Positive Guard.
 * Example: "Share 12 apples equally among 3 friends" -> stemAllowed = {"12", "3"}.
 */
export function extractStemNumbers(prompt: string): Set<string> {
  const set = new Set<string>();
  const m = prompt.match(/\b\d+(?:\.\d+)?\b/g) ?? [];
  for (const n of m) set.add(n);
  return set;
}

/**
 * Deterministic Answer-Leak Filter for L0–L3 hints (WS06 §7.1).
 * L4 (Parallel Worked Solution) is exempt because it teaches via a solved parallel example.
 */
export function checkHintForAnswerLeak(
  hintText: string,
  canonicalAnswer: string,
  hintLevel: HintLevel,
  questionStem = '',
  extraAllowedStemNumbers: string[] = [],
): LeakCheckResult {
  if (hintLevel >= 4) {
    return { leaked: false, verdict: 'PASS' };
  }

  const normalizedHint = hintText.trim();
  const normalizedCanonical = canonicalAnswer.trim();
  if (!normalizedHint || !normalizedCanonical) {
    return { leaked: false, verdict: 'PASS' };
  }

  // Build stem-exclusion set (False Positive Guard)
  const stemAllowed = extractStemNumbers(questionStem);
  for (const s of extraAllowedStemNumbers) stemAllowed.add(s.trim());

  // Ratio leak check e.g. canonical "2 : 3" or "2:3"
  const canonRatio = normalizedCanonical.match(/^(\d+)\s*:\s*(\d+)$/);
  if (canonRatio) {
    const ca = Number(canonRatio[1]);
    const cb = Number(canonRatio[2]);
    const cg = gcd(ca, cb);
    const ratioRx = /\b(\d+)\s*:\s*(\d+)\b/g;
    let rm: RegExpExecArray | null;
    while ((rm = ratioRx.exec(normalizedHint)) !== null) {
      const ha = Number(rm[1]);
      const hb = Number(rm[2]);
      const hg = gcd(ha, hb);
      if (ha / hg === ca / cg && hb / hg === cb / cg) {
        return {
          leaked: true,
          verdict: 'BLOCK',
          reason: 'Equivalent ratio detected in L0–L3 hint.',
          matchedToken: rm[0],
        };
      }
    }
  }

  // Algebraic expression direct leak e.g. "2k + 4"
  if (/[a-zA-Z]/.test(normalizedCanonical) && !/^(?:SGD|\$)?\s*\d+(?:\.\d+)?\s*(?:cm²|m²|cm|m|ml|l|kg|g|°|%|\s+stickers|\s+buns|\s+marbles|\s+pens|\s+boys|\s+girls)?$/i.test(normalizedCanonical)) {
    const compactCanon = normalizedCanonical.replace(/\s+/g, '').toLowerCase();
    const compactHint = normalizedHint.replace(/\s+/g, '').toLowerCase();
    if (compactCanon.length >= 2 && compactHint.includes(compactCanon)) {
      return {
        leaked: true,
        verdict: 'BLOCK',
        reason: 'Direct expression match detected in L0–L3 hint.',
        matchedToken: normalizedCanonical,
      };
    }
  }

  // Canonical rational value (handles integers, decimals, fractions, percentages, simple units)
  const targetRational = parseRational(normalizedCanonical);
  if (!targetRational) {
    return { leaked: false, verdict: 'PASS' };
  }

  const targetFloat = targetRational.num / targetRational.den;

  // 1) Check fractions & fraction words in hint (e.g., "1/2" vs canonical "0.5", or "3/4" direct)
  const hintFracs = extractFractionsFromText(normalizedHint);
  for (const fStr of hintFracs) {
    const parsedF = parseRational(fStr);
    if (parsedF && rationalsEqual(parsedF, targetRational)) {
      // Allow literal fraction ONLY if it literally appears verbatim in stem AND is not the answer restated with "="
      const verbatimInStem = new RegExp(`\\b${fStr.replace('/', '\\s*/\\s*')}\\b`).test(questionStem);
      if (!verbatimInStem) {
        return {
          leaked: true,
          verdict: 'BLOCK',
          reason:
            fStr === normalizedCanonical
              ? 'Direct fraction answer detected in L0–L3 hint.'
              : 'Equivalent fraction value detected in L0–L3 hint.',
          matchedToken: fStr,
        };
      }
    }
  }

  // 2) Check numbers, inline equations, percentages, and word-numbers
  const hintNumbers = extractNumbersFromText(normalizedHint);
  for (const tok of hintNumbers) {
    const matchesTarget = Math.abs(tok.val - targetFloat) < 1e-6;
    if (!matchesTarget) continue;

    // Inline equation result (e.g. "6 × 4 = 24") ALWAYS blocks even if stem contains numbers
    if (tok.isEquationResult) {
      return {
        leaked: true,
        verdict: 'BLOCK',
        reason: 'Computed equation result equals the answer.',
        matchedToken: tok.raw,
      };
    }

    // False Positive Guard: literal number present in question stem (e.g. 12 or 3 in stem)
    const bareTok = tok.raw.replace(/^(?:SGD|\$)\s*/i, '').replace(/[^\d.]/g, '');
    if (bareTok && stemAllowed.has(bareTok)) {
      continue;
    }

    // Word number leak (e.g. "eight" for 8)
    const isWordNum = /^[a-z\s-]+$/i.test(tok.raw.trim());
    return {
      leaked: true,
      verdict: 'BLOCK',
      reason: isWordNum
        ? `Number word "${tok.raw}" normalizes to the target answer.`
        : 'Direct or equivalent numeric answer detected in L0–L3 hint.',
      matchedToken: tok.raw,
    };
  }

  return { leaked: false, verdict: 'PASS' };
}
