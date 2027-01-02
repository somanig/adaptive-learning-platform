import type { Manifest } from './backup-database.mjs';

export interface TableCount {
  name: string;
  expected: number | null;
  actual: number | null;
  ok: boolean;
}

export interface CountComparison {
  pass: boolean;
  tables: TableCount[];
  mismatches: string[];
}

export interface SpotEntry {
  name: string;
  status: 'ok' | 'mismatch' | 'skipped';
  reason?: string;
}

export interface SpotComparison {
  pass: boolean;
  spot: SpotEntry[];
  mismatches: string[];
}

export function looksLikeLiveDatabase(url?: string, liveUrl?: string): boolean;
export function isLocalTarget(url?: string): boolean;
export function loadManifestForDump(dumpPath: string, manifestPath?: string): Manifest;
export function countRows(client: unknown, tables: string[]): Promise<{ name: string; rows: number }[]>;
export function readEdgeDigest(client: unknown, name: string, limit: number, tail: boolean): Promise<string>;
export function compareSpotRows(client: unknown, manifest: Manifest): Promise<SpotComparison>;
export function compareWithManifest(client: unknown, manifest: Manifest): Promise<CountComparison>;
export function restoreDatabase(options?: {
  dumpPath?: string;
  manifestPath?: string;
  targetUrl?: string;
  allowLive?: boolean;
  liveUrl?: string;
  now?: Date;
}): Promise<{
  pass: boolean;
  comparison: CountComparison;
  spotComparison: SpotComparison;
  mismatches: string[];
  targetUrl: string;
  manifest: Manifest;
}>;
export function printComparison(comparison: CountComparison): void;
export function printSpotComparison(spotComparison?: SpotComparison): void;
