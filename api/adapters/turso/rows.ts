import type { SqlRow } from '../sqlClient';

export function readText(row: SqlRow, field: string): string {
  const value = row[field];
  if (typeof value !== 'string') throw new Error(`Expected text in ${field}.`);
  return value;
}

export function readNullableText(row: SqlRow, field: string): string | null {
  const value = row[field];
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') throw new Error(`Expected text or null in ${field}.`);
  return value;
}

export function readOptionalText(row: SqlRow, field: string): string | undefined {
  const value = row[field];
  if (value === null || value === undefined) return undefined;
  if (typeof value !== 'string') throw new Error(`Expected text in ${field}.`);
  return value;
}

export function readInteger(row: SqlRow, field: string): number {
  const value = row[field];
  if (typeof value === 'number' && Number.isInteger(value)) return value;
  if (typeof value === 'bigint') return Number(value);
  if (typeof value === 'string' && /^-?\d+$/.test(value)) return Number(value);
  throw new Error(`Expected an integer in ${field}.`);
}

export function readBooleanFlag(row: SqlRow, field: string): boolean {
  const value = row[field];
  if (value === true || value === 1 || value === '1') return true;
  if (value === false || value === 0 || value === '0') return false;
  throw new Error(`Expected 0 or 1 in ${field}.`);
}

export function readOptionalBooleanFlag(row: SqlRow, field: string): boolean | undefined {
  const value = row[field];
  if (value === null || value === undefined) return undefined;
  return readBooleanFlag(row, field);
}

export function readNumber(row: SqlRow, field: string): number {
  const value = row[field];
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'bigint') return Number(value);
  if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) return Number(value);
  throw new Error(`Expected a number in ${field}.`);
}
