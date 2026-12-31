// Structured errors for the backup guard and migration runner.

export type BackupGuardErrorCode =
  | 'missing_backup'
  | 'failed_backup'
  | 'stale_backup'
  | 'invalid_input';

export class BackupGuardError extends Error {
  public constructor(
    public readonly code: BackupGuardErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'BackupGuardError';
  }
}

export function isBackupGuardError(error: unknown): error is BackupGuardError {
  return error instanceof BackupGuardError;
}
