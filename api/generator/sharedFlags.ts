import { AppError } from '../shared/errors';
import type { SharedStore } from '../shared/ports';
import type { GeneratorFlagStore } from './ports';

const GLOBAL_KEY = 'generator.enabled';
const OBJECTIVE_PREFIX = 'generator.objective.';

export class SharedGeneratorFlagStore implements GeneratorFlagStore {
  public constructor(private readonly store: SharedStore) {}

  public async getGlobalEnabled(): Promise<boolean | null> {
    return (await this.store.getFlag(GLOBAL_KEY))?.enabled ?? null;
  }

  public async getObjectiveEnabled(objectiveId: string): Promise<boolean | null> {
    return (await this.store.getFlag(this.objectiveKey(objectiveId)))?.enabled ?? null;
  }

  public async setGlobalEnabled(actorRole: unknown, enabled: unknown): Promise<void> {
    this.requireAdmin(actorRole);
    if (typeof enabled !== 'boolean') throw new AppError('bad_request', 'enabled must be boolean.');
    await this.store.putFlag({ key: GLOBAL_KEY, enabled, scope: null });
  }

  public async setObjectiveEnabled(actorRole: unknown, objectiveId: unknown, enabled: unknown): Promise<void> {
    this.requireAdmin(actorRole);
    if (typeof objectiveId !== 'string' || objectiveId.trim() === '' || objectiveId.length > 120) {
      throw new AppError('bad_request', 'objectiveId is invalid.');
    }
    if (typeof enabled !== 'boolean') throw new AppError('bad_request', 'enabled must be boolean.');
    const normalizedId = objectiveId.trim();
    await this.store.putFlag({
      key: this.objectiveKey(normalizedId),
      enabled,
      scope: normalizedId,
    });
  }

  private objectiveKey(objectiveId: string): string {
    if (objectiveId.trim() === '' || objectiveId.length > 120) {
      throw new AppError('bad_request', 'objectiveId is invalid.');
    }
    return OBJECTIVE_PREFIX + objectiveId.trim();
  }

  private requireAdmin(actorRole: unknown): void {
    if (actorRole !== 'admin') throw new AppError('forbidden', 'Only an admin may change generator flags.');
  }
}
