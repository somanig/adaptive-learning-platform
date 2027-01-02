export interface GuardSummary {
  ran: boolean;
  restorePointId?: string;
  createdAt?: string;
  ageMs?: number;
  windowMs?: number;
  inBackup?: boolean;
  roundTrip?: boolean;
}

export interface DrillResult {
  pass: boolean;
  error: string | null;
  guard: GuardSummary | null;
  date?: string;
  database?: string;
  note?: string | null;
  liveTargetRefused?: boolean;
  dumpSha256?: string;
  tableCount?: number;
  totalRows?: number;
  tables: { name: string; expected: number | null; actual: number | null; ok: boolean }[];
  spot: { name: string; status: 'ok' | 'mismatch' | 'skipped'; reason?: string }[];
  mismatches: string[];
  tempDeleted: boolean;
}

export interface RestorePointResult {
  ok: boolean;
  restorePoint: { id: string; databaseName: string; createdAt: string };
  ageMs: number;
  windowMs: number;
}

export function isRemoteDatabase(url?: string): boolean;
export function runGuardStep(options: {
  url?: string;
  authToken?: string;
  outFile: string;
  confirmLiveGuard?: boolean;
  env?: NodeJS.ProcessEnv;
}): RestorePointResult;
export function runDrill(options?: {
  url?: string;
  authToken?: string;
  outDir?: string;
  now?: Date;
  restorePoint?: RestorePointResult;
  reportPath?: string;
  confirmLiveGuard?: boolean;
}): Promise<DrillResult>;
export function renderReport(result: Partial<DrillResult> & { pass: boolean; error?: string | null }): string;
export function printDrillSummary(result: DrillResult): void;
