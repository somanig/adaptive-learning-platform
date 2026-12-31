import { randomUUID } from 'node:crypto';
import type {
  BackupClient,
  MigrationClient,
  MigrationFile,
  RestorePoint,
  RestorePointRecord,
} from './ports';

export class InMemoryBackupClient implements BackupClient {
  public restorePoints: RestorePoint[] = [];
  public shouldFail = false;

  public async createRestorePoint(): Promise<RestorePoint | null> {
    if (this.shouldFail) throw new Error('synthetic backup failure');
    const point: RestorePoint = {
      id: randomUUID(),
      databaseName: 'synthetic-db',
      createdAt: new Date().toISOString(),
    };
    this.restorePoints.push(point);
    return point;
  }
}

export class InMemoryMigrationClient extends InMemoryBackupClient implements MigrationClient {
  public readonly applied = new Set<string>();
  public readonly migrationLog: RestorePointRecord[] = [];
  public readonly appliedSql: { name: string; sql: string }[] = [];
  public migrationsTableReady = false;

  public constructor(public readonly databaseName: string = 'synthetic-db') {
    super();
  }

  public async ensureMigrationsTable(): Promise<void> {
    this.migrationsTableReady = true;
  }

  public async listAppliedMigrations(): Promise<readonly string[]> {
    return [...this.applied];
  }

  public async applyMigration(name: string, sql: string): Promise<void> {
    this.applied.add(name);
    this.appliedSql.push({ name, sql });
  }

  public async recordRestorePoint(record: RestorePointRecord): Promise<void> {
    this.migrationLog.push({ ...record, migrationsApplied: [...record.migrationsApplied] });
  }
}

export type { MigrationFile };
