export const DUMP_FORMAT: string;
export const SPOT_ROWS: number;

export type EncodedRow = unknown[];

export interface DumpTable {
  name: string;
  columns: string[];
  schema: string;
  rows: EncodedRow[];
  ordered: boolean;
}

export interface Dump {
  format: string;
  version: number;
  date: string;
  database: string;
  tables: DumpTable[];
  otherSchema: { type: string; name: string; sql: string }[];
}

export interface SpotDigest {
  head: string;
  tail: string;
  rows: number;
}

export interface ManifestTable {
  name: string;
  rows: number;
  ordered: boolean;
  spot: SpotDigest;
}

export interface Manifest {
  format: string;
  date: string;
  sourceDatabase: string;
  dumpFile: string;
  dumpSha256: string;
  tableCount: number;
  totalRows: number;
  spotRows: number;
  tables: ManifestTable[];
}

export function quoteIdentifier(name: string): string;
export function timestampForFile(date: Date): string;
export function databaseNameFromUrl(url?: string, override?: string): string;
export function encodeValue(value: unknown): unknown;
export function decodeValue(value: unknown): unknown;
export function sha256Hex(text: string): string;
export function digestRows(rows: EncodedRow[]): string;
export function spotDigests(rows: EncodedRow[]): SpotDigest;
export function listTables(client: unknown): Promise<string[]>;
export function readTableRows(
  client: unknown,
  name: string,
): Promise<{ columns: string[]; rows: EncodedRow[]; ordered: boolean }>;
export function readDump(client: unknown, options?: { database?: string; now?: Date }): Promise<Dump>;
export function dumpDatabase(options?: {
  url?: string;
  authToken?: string;
  outDir?: string;
  databaseName?: string;
  now?: Date;
}): Promise<{ dumpPath: string; manifestPath: string; manifest: Manifest; dump: Dump }>;
