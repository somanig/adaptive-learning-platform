export function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const next = x % y;
    x = y;
    y = next;
  }
  return x === 0 ? 1 : x;
}

export function simplifyFraction(numerator: number, denominator: number): {
  numerator: number;
  denominator: number;
} {
  const divisor = gcd(numerator, denominator);
  return { numerator: numerator / divisor, denominator: denominator / divisor };
}

/** "3/4" or "1 3/4" or "7/4" or "12". Kept short because children type it. */
export function formatFraction(numerator: number, denominator: number): string {
  const simplified = simplifyFraction(numerator, denominator);
  if (simplified.denominator === 1) return String(simplified.numerator);
  if (simplified.numerator > simplified.denominator) {
    const whole = Math.floor(simplified.numerator / simplified.denominator);
    const rest = simplified.numerator - whole * simplified.denominator;
    if (rest === 0) return String(whole);
    return `${whole} ${rest}/${simplified.denominator}`;
  }
  return `${simplified.numerator}/${simplified.denominator}`;
}

function parseNumeric(text: string): number | null {
  const cleaned = text.trim().replace(/,/g, '').replace(/\s+/g, ' ');
  if (cleaned.length === 0) return null;

  const mixed = /^(\d+)\s+(\d+)\s*\/\s*(\d+)$/.exec(cleaned);
  if (mixed) {
    const whole = Number(mixed[1]);
    const numerator = Number(mixed[2]);
    const denominator = Number(mixed[3]);
    if (denominator === 0) return null;
    return whole + numerator / denominator;
  }

  const fraction = /^(\d+)\s*\/\s*(\d+)$/.exec(cleaned);
  if (fraction) {
    const numerator = Number(fraction[1]);
    const denominator = Number(fraction[2]);
    if (denominator === 0) return null;
    return numerator / denominator;
  }

  if (/^\d+(\.\d+)?$/.test(cleaned)) return Number(cleaned);
  return null;
}

/**
 * Server-side answer check. Fractions are compared by value, so 7/4 and 1 3/4
 * both match, and a decimal that equals the fraction is accepted.
 */
export function answersMatch(given: string, expected: string): boolean {
  const left = parseNumeric(given);
  const right = parseNumeric(expected);
  if (left !== null && right !== null) return Math.abs(left - right) < 1e-9;
  return given.trim().toLowerCase() === expected.trim().toLowerCase();
}

export function normaliseAnswer(text: string): string {
  return text.trim().replace(/\s+/g, ' ').toLowerCase();
}
