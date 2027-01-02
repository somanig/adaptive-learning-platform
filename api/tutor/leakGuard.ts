// Deterministic answer-leak guard for hints at L0-L3. Ported from
// src/lib/aiTutor.ts (WS06 §7.1). L4 is exempt because it teaches with a
// parallel worked example.

import { gcd, parseRational, rationalsEqual } from './math';
import { extractFractionsFromText, extractNumbersFromText, extractStemNumbers } from './numberExtraction';
import type { HintLevel } from './types';

export interface LeakCheckResult {
  leaked: boolean;
  reason?: string;
  matchedToken?: string;
  verdict: 'PASS' | 'BLOCK';
}

const PASS: LeakCheckResult = { leaked: false, verdict: 'PASS' };

export function checkHintForAnswerLeak(
  hintText: string,
  canonicalAnswer: string,
  hintLevel: HintLevel,
  questionStem = '',
  extraAllowedStemNumbers: readonly string[] = [],
): LeakCheckResult {
  if (hintLevel >= 4) {
    return PASS;
  }

  const normalizedHint = hintText.trim();
  const normalizedCanonical = canonicalAnswer.trim();
  if (!normalizedHint || !normalizedCanonical) {
    return PASS;
  }

  // False-positive guard: numbers that appear in the question stem are allowed.
  const stemAllowed = extractStemNumbers(questionStem);
  for (const s of extraAllowedStemNumbers) stemAllowed.add(s.trim());

  // Ratio leak e.g. canonical "2 : 3" or "2:3".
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
          reason: 'Equivalent ratio detected in L0-L3 hint.',
          matchedToken: rm[0],
        };
      }
    }
  }

  // Direct algebraic expression leak e.g. "2k + 4".
  const canonicalLooksNumeric =
    /^(?:SGD|\$)?\s*\d+(?:\.\d+)?\s*(?:cm²|m²|cm|m|ml|l|kg|g|°|%|\s+stickers|\s+buns|\s+marbles|\s+pens|\s+boys|\s+girls)?$/i.test(
      normalizedCanonical,
    );
  if (/[a-zA-Z]/.test(normalizedCanonical) && !canonicalLooksNumeric) {
    const compactCanon = normalizedCanonical.replace(/\s+/g, '').toLowerCase();
    const compactHint = normalizedHint.replace(/\s+/g, '').toLowerCase();
    if (compactCanon.length >= 2 && compactHint.includes(compactCanon)) {
      return {
        leaked: true,
        verdict: 'BLOCK',
        reason: 'Direct expression match detected in L0-L3 hint.',
        matchedToken: normalizedCanonical,
      };
    }
  }

  const targetRational = parseRational(normalizedCanonical);
  if (!targetRational) {
    return PASS;
  }
  const targetFloat = targetRational.num / targetRational.den;

  // 1) Fractions and fraction words.
  const hintFracs = extractFractionsFromText(normalizedHint);
  for (const fStr of hintFracs) {
    const parsedF = parseRational(fStr);
    if (parsedF && rationalsEqual(parsedF, targetRational)) {
      const verbatimInStem = new RegExp(`\\b${fStr.replace('/', '\\s*/\\s*')}\\b`).test(questionStem);
      if (!verbatimInStem) {
        return {
          leaked: true,
          verdict: 'BLOCK',
          reason:
            fStr === normalizedCanonical
              ? 'Direct fraction answer detected in L0-L3 hint.'
              : 'Equivalent fraction value detected in L0-L3 hint.',
          matchedToken: fStr,
        };
      }
    }
  }

  // 2) Numbers, inline equations, percentages and word numbers.
  const hintNumbers = extractNumbersFromText(normalizedHint);
  for (const tok of hintNumbers) {
    const matchesTarget = Math.abs(tok.val - targetFloat) < 1e-6;
    if (!matchesTarget) continue;

    // An inline equation result always blocks, even if the stem holds numbers.
    if (tok.isEquationResult) {
      return {
        leaked: true,
        verdict: 'BLOCK',
        reason: 'Computed equation result equals the answer.',
        matchedToken: tok.raw,
      };
    }

    const bareTok = tok.raw.replace(/^(?:SGD|\$)\s*/i, '').replace(/[^\d.]/g, '');
    if (bareTok && stemAllowed.has(bareTok)) {
      continue;
    }

    const isWordNum = /^[a-z\s-]+$/i.test(tok.raw.trim());
    return {
      leaked: true,
      verdict: 'BLOCK',
      reason: isWordNum
        ? `Number word "${tok.raw}" normalizes to the target answer.`
        : 'Direct or equivalent numeric answer detected in L0-L3 hint.',
      matchedToken: tok.raw,
    };
  }

  return PASS;
}
