// Small rational helpers ported from src/lib/mathEvaluator.ts so the tutor
// module does not import from src/.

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
    return simplifyRational({ num: Math.round(val * 100), den: 10000 });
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

  // Plain integer or decimal, with an optional currency prefix or simple unit.
  const numericOnly = cleaned
    .replace(/^(?:SGD|\$)\s*/i, '')
    .replace(
      /\s*(?:cm²|m²|cm2|m2|cm|m|ml|l|kg|g|°|deg|degrees|stickers|buns|marbles|pens|boys|girls|beads|books|items|blocks|minutes|min)$/i,
      '',
    )
    .trim();

  const numMatch = numericOnly.match(/^([+-]?\d+(?:\.\d+)?)$/);
  if (numMatch) {
    const rawDec = numMatch[1] ?? '';
    if (!rawDec.includes('.')) {
      return { num: Number(rawDec), den: 1 };
    }
    const decimals = (rawDec.split('.')[1] ?? '').length;
    if (decimals > 6) return null;
    const factor = Math.pow(10, decimals);
    return simplifyRational({ num: Math.round(Number(rawDec) * factor), den: factor });
  }

  return null;
}

export function rationalsEqual(a: Rational, b: Rational): boolean {
  const sa = simplifyRational(a);
  const sb = simplifyRational(b);
  return sa.num === sb.num && sa.den === sb.den;
}
