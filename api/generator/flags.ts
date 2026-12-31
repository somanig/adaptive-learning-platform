import { AppError } from '../shared/errors';
import type { GeneratorFlagStore } from './ports';

export class MemoryGeneratorFlagStore implements GeneratorFlagStore {
  private globalEnabled: boolean | null = null;
  private readonly objectiveFlags = new Map<string, boolean>();

  public async getGlobalEnabled(): Promise<boolean | null> {
    return this.globalEnabled;
  }

  public async getObjectiveEnabled(objectiveId: string): Promise<boolean | null> {
    return this.objectiveFlags.get(objectiveId) ?? null;
  }

  public async setGlobalEnabled(actorRole: unknown, enabled: unknown): Promise<void> {
    this.requireAdmin(actorRole);
    if (typeof enabled !== 'boolean') throw new AppError('bad_request', 'enabled must be boolean.');
    this.globalEnabled = enabled;
  }

  public async setObjectiveEnabled(actorRole: unknown, objectiveId: unknown, enabled: unknown): Promise<void> {
    this.requireAdmin(actorRole);
    if (typeof objectiveId !== 'string' || objectiveId.trim() === '') {
      throw new AppError('bad_request', 'objectiveId is required.');
    }
    if (typeof enabled !== 'boolean') throw new AppError('bad_request', 'enabled must be boolean.');
    this.objectiveFlags.set(objectiveId, enabled);
  }

  private requireAdmin(actorRole: unknown): void {
    if (actorRole !== 'admin') throw new AppError('forbidden', 'Only an admin may change generator flags.');
  }
}
