import type { Client } from '@libsql/client/web';
import { chooseNextObjective, type AdaptiveRuleId, type ObjectiveEvidence } from './adaptiveNext';
import { learningState } from './adaptivePractice';

// TASK-105. A student picks a focus and the app builds a plan from the engine, so
// the plan is never authored by the screen: each step is the engine's next choice
// for that learner, with the engine's own reason beside it. Planning awards no
// points — it is not an activity, it is a decision about what to do next.

type Db = Pick<Client, 'execute'>;

export type FocusKind = 'subject' | 'topic';

export type StudyFocus = { kind: FocusKind; id: string };

export type PlanStep = {
  order: number;
  curriculumId: string;
  subject: string;
  topic: string;
  code: string;
  title: string;
  ruleId: AdaptiveRuleId;
  reason: string;
  minutes: number;
};

export type StudyPlan = {
  id: string;
  focus: StudyFocus;
  createdAt: string;
  steps: PlanStep[];
};

export type FocusOption = { kind: FocusKind; id: string; label: string; objectives: number };

export type PlanOffer = { focuses: FocusOption[]; plan: StudyPlan | null };

export const MAX_PLAN_STEPS = 5;
export const PLAN_LENGTHS = [3, 5] as const;

const MINUTES_BY_RULE: Record<AdaptiveRuleId, number> = {
  revisit_due: 5,
  needs_work: 10,
  new_objective: 12,
  keep_strong: 6,
};

function planId(uid: string, focus: StudyFocus, now: Date): string {
  return `${uid}:${focus.kind}:${focus.id}:${now.toISOString()}`;
}

export async function learnerStage(db: Db, uid: string): Promise<{ level: number; pathway: string } | null> {
  const result = await db.execute({
    sql: 'SELECT primary_level, maths_pathway FROM student_profiles WHERE uid = ?',
    args: [uid],
  });
  const row = result.rows[0];
  if (!row) return null;
  return { level: Number(row.primary_level), pathway: String(row.maths_pathway ?? 'common') };
}

export async function listFocuses(db: Db, level: number, pathway: string): Promise<FocusOption[]> {
  const result = await db.execute({
    sql: `SELECT subject, topic, COUNT(*) AS n
          FROM curriculum
          WHERE level = ? AND pathway = ? AND is_active = 1
          GROUP BY subject, topic
          ORDER BY subject, topic`,
    args: [level, pathway],
  });
  const focuses: FocusOption[] = [];
  const bySubject = new Map<string, number>();
  for (const row of result.rows) {
    const subject = String(row.subject);
    const topic = String(row.topic);
    const count = Number(row.n ?? 0);
    bySubject.set(subject, (bySubject.get(subject) ?? 0) + count);
    focuses.push({ kind: 'topic', id: `${subject}:${topic}`, label: `${subject} — ${topic}`, objectives: count });
  }
  for (const [subject, count] of bySubject) {
    focuses.unshift({ kind: 'subject', id: subject, label: `${subject} — everything`, objectives: count });
  }
  return focuses;
}

function minutesFor(ruleId: AdaptiveRuleId): number {
  return MINUTES_BY_RULE[ruleId] ?? 10;
}

// The engine picks repeatedly, and each pick is removed from the field so the
// second step cannot be the first step again. Without that the plan would be the
// same objective five times, which is not a plan.
export function buildPlanSteps(evidence: readonly ObjectiveEvidence[], nowIso: string, length: number): PlanStep[] {
  const remaining = [...evidence];
  const steps: PlanStep[] = [];
  const wanted = Math.min(Math.max(1, length), MAX_PLAN_STEPS);
  while (steps.length < wanted && remaining.length > 0) {
    const pick = chooseNextObjective(remaining, nowIso);
    if (!pick) break;
    steps.push({
      order: steps.length + 1,
      curriculumId: pick.curriculumId,
      subject: pick.subject,
      topic: pick.topic,
      code: pick.code,
      title: pick.title,
      ruleId: pick.ruleId,
      reason: pick.reason,
      minutes: minutesFor(pick.ruleId),
    });
    const index = remaining.findIndex((entry) => entry.curriculumId === pick.curriculumId);
    if (index >= 0) remaining.splice(index, 1);
  }
  return steps;
}

function focusFilter(focus: StudyFocus): { clause: string; args: string[] } {
  if (focus.kind === 'subject') return { clause: 'subject = ?', args: [focus.id] };
  const [subject, ...rest] = focus.id.split(':');
  return { clause: 'subject = ? AND topic = ?', args: [subject ?? '', rest.join(':')] };
}

export async function buildStudyPlan(
  db: Db,
  uid: string,
  focus: StudyFocus,
  now: Date,
  length = MAX_PLAN_STEPS,
): Promise<StudyPlan | { error: string }> {
  const stage = await learnerStage(db, uid);
  if (!stage) return { error: 'A student profile is needed before a plan can be built.' };
  const filter = focusFilter(focus);
  const [curriculum, attempts, mastery] = await Promise.all([
    db.execute({
      sql: `SELECT id, subject, topic, objective_code, objective_text
            FROM curriculum
            WHERE level = ? AND pathway = ? AND is_active = 1 AND ${filter.clause}
            ORDER BY content_strand, topic, objective_code`,
      args: [stage.level, stage.pathway, ...filter.args],
    }),
    db.execute({
      sql: `SELECT curriculum_id, COUNT(*) AS attempts,
                   SUM(CASE WHEN outcome = 'correct' THEN 1 ELSE 0 END) AS correct,
                   MAX(created_at) AS last_attempt_at
            FROM practice_attempts WHERE uid = ? GROUP BY curriculum_id`,
      args: [uid],
    }),
    db.execute({ sql: 'SELECT objective_id, state, next_review_at FROM mastery WHERE learner_id = ?', args: [uid] }),
  ]);
  if (curriculum.rows.length === 0) return { error: 'That focus has no objectives at this level yet.' };

  const attemptByCurriculum = new Map(attempts.rows.map((row) => [String(row.curriculum_id), row]));
  const masteryByObjective = new Map(mastery.rows.map((row) => [String(row.objective_id), row]));
  const evidence: ObjectiveEvidence[] = curriculum.rows.map((row) => {
    const id = String(row.id);
    const attemptRow = attemptByCurriculum.get(id);
    const masteryRow = masteryByObjective.get(id);
    return {
      curriculumId: id,
      subject: String(row.subject),
      topic: String(row.topic),
      code: String(row.objective_code ?? ''),
      title: String(row.objective_text),
      attempts: attemptRow ? Number(attemptRow.attempts) : 0,
      correct: attemptRow ? Number(attemptRow.correct ?? 0) : 0,
      lastAttemptAt: attemptRow && attemptRow.last_attempt_at !== null ? String(attemptRow.last_attempt_at) : null,
      masteryState: masteryRow ? learningState(masteryRow.state) : null,
      nextReviewAt: masteryRow && masteryRow.next_review_at !== null ? String(masteryRow.next_review_at) : null,
    };
  });

  const steps = buildPlanSteps(evidence, now.toISOString(), length);
  if (steps.length === 0) return { error: 'No objectives are ready for a plan right now.' };
  return { id: planId(uid, focus, now), focus, createdAt: now.toISOString(), steps };
}

export async function savePlan(db: Db, uid: string, plan: StudyPlan): Promise<void> {
  await db.execute({
    sql: `INSERT OR REPLACE INTO study_plans (id, uid, focus_kind, focus_id, created_at, steps_json)
          VALUES (?, ?, ?, ?, ?, ?)`,
    args: [plan.id, uid, plan.focus.kind, plan.focus.id, plan.createdAt, JSON.stringify(plan.steps)],
  });
}

export async function latestPlan(db: Db, uid: string): Promise<StudyPlan | null> {
  const result = await db.execute({
    sql: `SELECT id, focus_kind, focus_id, created_at, steps_json FROM study_plans
          WHERE uid = ? ORDER BY created_at DESC LIMIT 1`,
    args: [uid],
  });
  const row = result.rows[0];
  if (!row) return null;
  try {
    const steps = JSON.parse(String(row.steps_json)) as PlanStep[];
    return {
      id: String(row.id),
      focus: { kind: String(row.focus_kind) as FocusKind, id: String(row.focus_id) },
      createdAt: String(row.created_at),
      steps: Array.isArray(steps) ? steps : [],
    };
  } catch {
    return null;
  }
}

export async function planOffer(db: Db, uid: string): Promise<PlanOffer | { error: string }> {
  const stage = await learnerStage(db, uid);
  if (!stage) return { error: 'A student profile is needed before a plan can be built.' };
  return {
    focuses: await listFocuses(db, stage.level, stage.pathway),
    plan: await latestPlan(db, uid),
  };
}
