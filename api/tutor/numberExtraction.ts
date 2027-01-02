// Number, word-number and fraction extraction used by the answer-leak guard.
// Ported from src/lib/aiTutor.ts (WS06 §7.1).

const NUMBER_WORD_MAP: Readonly<Record<string, number>> = {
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

const FRACTION_WORD_MAP: Readonly<Record<string, string>> = {
  half: '1/2',
  'one half': '1/2',
  'one-half': '1/2',
  quarter: '1/4',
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

export interface NumberToken {
  raw: string;
  val: number;
  isEquationResult?: boolean;
}

export function extractNumbersFromText(text: string): NumberToken[] {
  const results: NumberToken[] = [];

  // 1) Inline arithmetic expressions like "6 × 4 = 24".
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

  // 2) Compound word numbers e.g. "twenty-four" / "twenty four".
  const compoundRx = /\b(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)[\s-](one|two|three|four|five|six|seven|eight|nine)\b/gi;
  while ((m = compoundRx.exec(text)) !== null) {
    const tens = NUMBER_WORD_MAP[(m[1] ?? '').toLowerCase()] ?? 0;
    const ones = NUMBER_WORD_MAP[(m[2] ?? '').toLowerCase()] ?? 0;
    results.push({ raw: m[0], val: tens + ones });
  }

  // 3) Single word numbers, excluding parts already matched as compound.
  const stripped = text.replace(compoundRx, ' ');
  const wordRx = /\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)\b/gi;
  while ((m = wordRx.exec(stripped)) !== null) {
    const w = (m[1] ?? '').toLowerCase();
    const value = NUMBER_WORD_MAP[w];
    if (value !== undefined) {
      results.push({ raw: m[0], val: value });
    }
  }

  // 4) Standalone integers and decimals, skipping fraction parts.
  const fracSafe = text.replace(/\d+\s*\/\s*\d+/g, ' ');
  const numRx = /(?:SGD|\$)?\b(\d+(?:\.\d+)?)\b(?:\s*(?:cm²|m²|cm|m|ml|l|kg|g|°|%))?/gi;
  while ((m = numRx.exec(fracSafe)) !== null) {
    const rawTok = m[0].trim();
    const numVal = Number(m[1]);
    if (Number.isFinite(numVal)) {
      if (rawTok.endsWith('%')) {
        results.push({ raw: rawTok, val: numVal / 100 });
      }
      results.push({ raw: rawTok, val: numVal });
    }
  }

  return results;
}

export function extractFractionsFromText(text: string): string[] {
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

// Literal numbers in the question stem, used by the false-positive guard.
export function extractStemNumbers(prompt: string): Set<string> {
  const set = new Set<string>();
  const found = prompt.match(/\b\d+(?:\.\d+)?\b/g) ?? [];
  for (const n of found) set.add(n);
  return set;
}
