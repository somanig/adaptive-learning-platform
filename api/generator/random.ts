export function seededInteger(seed: number, min: number, max: number): number {
  if (!Number.isSafeInteger(seed)) throw new RangeError('Seed must be a safe integer.');
  if (!Number.isInteger(min) || !Number.isInteger(max) || min > max) {
    throw new RangeError('Invalid integer range.');
  }
  let state = seed >>> 0;
  state = (state + 0x6d2b79f5) >>> 0;
  let value = state;
  value = Math.imul(value ^ (value >>> 15), value | 1);
  value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
  const unit = ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  return min + Math.floor(unit * (max - min + 1));
}

export function assertValidSeed(seed: number): void {
  if (!Number.isSafeInteger(seed) || seed < 0) {
    throw new RangeError('Seed must be a non-negative safe integer.');
  }
}
