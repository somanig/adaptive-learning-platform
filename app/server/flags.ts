import type { Ctx } from './audit';
import { recordAudit } from './audit';
import { bool, optionalText } from './db/database';
import { invalidInput } from './errors';

/**
 * Every part of the product sits behind a flag. A flag with no row is off, which
 * is the default; only an admin can switch one on.
 */
export const FLAGS = {
  studentPractice: 'student.practice',
  guardianPortal: 'guardian.portal',
  reviewerScreens: 'reviewer.screens',
  adminScreens: 'admin.screens',
  tutor: 'tutor.enabled',
  generationGlobal: 'generation.global',
  chill: 'chill.enabled',
  stories: 'stories.enabled',
  petShop: 'petshop.enabled',
  studyCircle: 'study.circle',
  lessons: 'lessons.enabled',
  donations: 'donations.enabled',
  teacherView: 'teacher.view',
} as const;

export const KNOWN_FLAGS: readonly string[] = Object.values(FLAGS);

export function objectiveGenerationFlag(objectiveId: string): string {
  return `generation.objective.${objectiveId}`;
}

export function isKnownFlag(name: string): boolean {
  return KNOWN_FLAGS.includes(name) || name.startsWith('generation.objective.');
}

export function isFlagOn(ctx: Ctx, name: string): boolean {
  const row = ctx.db.get('SELECT enabled FROM feature_flags WHERE name = ?', [name]);
  return row ? bool(row.enabled) : false;
}

/** Global kill switch plus the per-objective switch. Missing means blocked. */
export function generationAllowed(ctx: Ctx, objectiveId: string): boolean {
  if (!isFlagOn(ctx, FLAGS.generationGlobal)) return false;
  const override = ctx.db.get('SELECT enabled FROM feature_flags WHERE name = ?', [
    objectiveGenerationFlag(objectiveId),
  ]);
  return override ? bool(override.enabled) : true;
}

export interface FlagRow {
  name: string;
  enabled: boolean;
  scopeType: string;
  scopeId: string | null;
  updatedAt: string;
}

export function listFlags(ctx: Ctx): FlagRow[] {
  return ctx.db
    .all('SELECT name, enabled, scope_type, scope_id, updated_at FROM feature_flags ORDER BY name')
    .map((row) => ({
      name: String(row.name),
      enabled: bool(row.enabled),
      scopeType: String(row.scope_type),
      scopeId: optionalText(row.scope_id),
      updatedAt: String(row.updated_at),
    }));
}

export function setFlag(
  ctx: Ctx,
  actor: string,
  name: string,
  enabled: boolean,
  scopeType = 'global',
  scopeId: string | null = null,
): void {
  if (!isKnownFlag(name)) throw invalidInput('That switch does not exist.');
  if (scopeType !== 'global' && scopeType !== 'objective') throw invalidInput('Unknown switch scope.');
  const at = ctx.clock().toISOString();
  ctx.db.run(
    `INSERT INTO feature_flags (name, enabled, scope_type, scope_id, updated_by, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT (name) DO UPDATE SET
       enabled = excluded.enabled,
       scope_type = excluded.scope_type,
       scope_id = excluded.scope_id,
       updated_by = excluded.updated_by,
       updated_at = excluded.updated_at`,
    [name, enabled ? 1 : 0, scopeType, scopeId, actor, at],
  );
  recordAudit(ctx, actor, enabled ? 'flag.enabled' : 'flag.disabled', name);
}

export function auditFlagRead(ctx: Ctx, actor: string): void {
  recordAudit(ctx, actor, 'flags.read', 'feature_flags');
}
