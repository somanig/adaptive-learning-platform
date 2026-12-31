export interface Rational {
  num: number;
  den: number;
}

export function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const remainder = y;
    y = x % y;
    x = remainder;
  }
  return x || 1;
}

export function simplifyRational(value: Rational): Rational {
  if (value.den === 0) return { num: 0, den: 1 };
  const sign = value.den < 0 ? -1 : 1;
  const numerator = value.num * sign;
  const denominator = value.den * sign;
  const divisor = gcd(numerator, denominator);
  return { num: numerator / divisor, den: denominator / divisor };
}

function parsePercentage(value: string): Rational | null {
  const match = value.match(/^([+-]?\d+(?:\.\d+)?)\s*%$/);
  if (!match) return null;
  const numeric = Number(match[1]);
  if (!Number.isFinite(numeric)) return null;
  return simplifyRational({ num: Math.round(numeric * 100), den: 10000 });
}

function parseMixedNumber(value: string): Rational | null {
  const match = value.match(/^([+-]?\d+)\s+(\d+)\s*\/\s*(\d+)$/);
  if (!match) return null;
  const whole = Number(match[1]);
  const numerator = Number(match[2]);
  const denominator = Number(match[3]);
  if (denominator === 0 || ![whole, numerator, denominator].every(Number.isFinite)) return null;
  const sign = whole < 0 ? -1 : 1;
  return simplifyRational({
    num: sign * (Math.abs(whole) * denominator + numerator),
    den: denominator,
  });
}

function parseFraction(value: string): Rational | null {
  const match = value.match(/^([+-]?\d+)\s*\/\s*(\d+)$/);
  if (!match) return null;
  const numerator = Number(match[1]);
  const denominator = Number(match[2]);
  if (denominator === 0 || !Number.isFinite(numerator) || !Number.isFinite(denominator)) return null;
  return simplifyRational({ num: numerator, den: denominator });
}

const UNIT_SUFFIX = /\s*(?:cm²|m²|cm2|m2|cm|m|ml|l|kg|g|°|deg|degrees|stickers|buns|marbles|pens|boys|girls|beads|books|items|blocks|minutes|min)$/i;

function parseNumericValue(value: string): Rational | null {
  const cleaned = value.replace(/^(?:SGD|\$)\s*/i, "").replace(UNIT_SUFFIX, "").trim();
  const match = cleaned.match(/^([+-]?\d+(?:\.\d+)?)$/);
  if (!match) return null;
  const decimal = match[1];
  if (!decimal.includes(".")) return { num: Number(decimal), den: 1 };
  const places = decimal.split(".")[1].length;
  if (places > 6) return null;
  const factor = Math.pow(10, places);
  return simplifyRational({ num: Math.round(Number(decimal) * factor), den: factor });
}

export function parseRational(raw: string): Rational | null {
  const cleaned = raw.trim().replace(/,/g, "").replace(/\s+/g, " ");
  if (!cleaned) return null;
  return parsePercentage(cleaned)
    ?? parseMixedNumber(cleaned)
    ?? parseFraction(cleaned)
    ?? parseNumericValue(cleaned);
}

export function rationalsEqual(left: Rational, right: Rational): boolean {
  const a = simplifyRational(left);
  const b = simplifyRational(right);
  return a.num === b.num && a.den === b.den;
}

export function formatRational(value: Rational): string {
  const simplified = simplifyRational(value);
  return simplified.den === 1 ? String(simplified.num) : `${simplified.num}/${simplified.den}`;
}
