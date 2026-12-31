import type { AuditRecord, FeatureFlagRecord, SharedStore } from './ports';

// In-memory store for tests. It returns copies so a caller cannot change
// what is stored by editing an object it already holds.
export class MemorySharedStore implements SharedStore {
  private readonly audit: AuditRecord[] = [];
  private readonly flags = new Map<string, FeatureFlagRecord>();

  public async appendAudit(record: AuditRecord): Promise<void> {
    this.audit.push({ ...record });
  }

  public async listAudit(limit = 50): Promise<AuditRecord[]> {
    const safeLimit = Number.isInteger(limit) && limit > 0 ? limit : 50;
    return this.audit.slice(-safeLimit).reverse().map((record) => ({ ...record }));
  }

  public async getFlag(key: string): Promise<FeatureFlagRecord | null> {
    const record = this.flags.get(key);
    return record ? { ...record } : null;
  }

  public async putFlag(flag: FeatureFlagRecord): Promise<void> {
    this.flags.set(flag.key, { ...flag });
  }

  public async listFlags(): Promise<FeatureFlagRecord[]> {
    return [...this.flags.values()].map((record) => ({ ...record }));
  }
}
