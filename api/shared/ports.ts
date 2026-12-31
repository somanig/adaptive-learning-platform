export interface AuditEvent {
  actor: string | null;
  action: string;
  target: string | null;
  at: string;
}

export interface AuditRecord extends AuditEvent {
  id: string;
}

export interface FeatureFlagRecord {
  key: string;
  enabled: boolean;
  scope: string | null;
}

export interface SharedStore {
  appendAudit(record: AuditRecord): Promise<void>;
  listAudit(limit?: number): Promise<AuditRecord[]>;
  getFlag(key: string): Promise<FeatureFlagRecord | null>;
  putFlag(flag: FeatureFlagRecord): Promise<void>;
  listFlags(): Promise<FeatureFlagRecord[]>;
}
