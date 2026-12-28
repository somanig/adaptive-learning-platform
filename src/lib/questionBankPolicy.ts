import { PUBLIC_STUDENT_SAFE_QUESTIONS } from '../data/curriculumCatalog';
import { P6_STANDARD_GENERATED_PUBLIC_QUESTIONS } from '../data/generatedP6QuestionBank';
import type {
  CohortKey,
  ContentLifecycleStatus,
  DifficultyVector,
  GradeLevel,
  Pathway,
} from '../types/domain';
import type {
  DifficultyBand,
  PublicationStatus,
  PublicQuestionRecord,
  QuarantineStatus,
} from '../types/questionBank';

/**
 * Opaque identifiers quarantined under Phase 1.1 publication safety rules
 * (genuine L0–L3 leakage, ambiguous human-review hold, or legacy cohort drift).
 * Intentionally excludes internal review rationales and confidential metadata.
 */
export const QUARANTINED_QUESTION_IDS: ReadonlySet<string> = new Set<string>([
  'p4_ang_g1',
  'p5s_rat_g1',
  'p5s_rat_i1',
  'p5s_ratio_basics_transfer_1',
  'p5s_ratio_basics_retention_1',
  'p5f_fm_i1',
  'p5f_fm_t1',
  'p1_2d_g2',
  'p2_3d_g1',
  'p3_n10k_g1',
  'p3_rf_i1',
  'p3_rf_t1',
  'p3_ang_g1',
  'p3_ang_r1',
  'p3_pp_i1',
  'p3_bg_i1',
  'p3_bg_r1',
  'p4_d3_i1',
  'p4_d3_t1',
  'p4_das_r1',
  'p4_apc_r1',
  'p4_sym_g1',
  'p4_sym_r1',
  'p4_net_g1',
  'p4_net_r1',
  'p5f_ef_t1',
  'p5f_mi_t1',
  'p5f_tm_r1',
  'p5f_rs_r1',
  'p6f_fd_i1',
  'p6f_fd_t1',
  'p6f_fo_g2',
  'p6f_fo_t1',
  'p6f_dmd_t1',
  'p6f_rst_r1',
]);

/**
 * Questions approved for publication that require ongoing policy awareness
 * (e.g., hint-assisted attempts must never count as independent mastery evidence).
 */
export const HUMAN_REVIEW_FLAGGED_QUESTION_IDS: ReadonlySet<string> = new Set<string>([
  'p6s_alg_i1',
]);

/**
 * Opaque IDs verified in Phase 1.1 as safe false-positive pattern matches.
 */
export const APPROVED_FALSE_POSITIVE_HINT_IDS: ReadonlySet<string> = new Set<string>([
  'p1_number_bonds_10_retention_1',
  'p6s_avg_g1',
  'p4_fm_r1',
]);

export function toCohortKey(level: GradeLevel, pathway: Pathway): CohortKey {
  if (level === 'P5') return pathway === 'Foundation' ? 'P5_Foundation' : 'P5_Standard';
  if (level === 'P6') return pathway === 'Foundation' ? 'P6_Foundation' : 'P6_Standard';
  return level;
}

export function computeDifficultyMetrics(difficulty: DifficultyVector): {
  difficultyMean: number;
  difficultyBand: DifficultyBand;
} {
  const values = [
    difficulty.numberComplexity,
    difficulty.steps,
    difficulty.abstraction,
    difficulty.representation,
    difficulty.contextFamiliarity,
    difficulty.reasoningDemand,
    difficulty.languageLoad,
    difficulty.scaffolding,
    difficulty.transferDemand,
  ];
  const mean = Number((values.reduce((acc, v) => acc + v, 0) / values.length).toFixed(2));
  const difficultyBand: DifficultyBand =
    mean <= 1.65 ? 'foundational' : mean <= 2.45 ? 'standard' : 'stretch';
  return { difficultyMean: mean, difficultyBand };
}

export function isQuestionEligibleForStudentDelivery(record: {
  questionId: string;
  legacyItemId?: string;
  publicationStatus?: PublicationStatus;
  isActive?: boolean;
  quarantineStatus?: QuarantineStatus;
}): boolean {
  if (record.publicationStatus !== 'published') return false;
  if (record.isActive !== true) return false;
  // Fail closed: a published record must explicitly carry the reviewed non-quarantined state.
  if (record.quarantineStatus !== 'none') return false;
  if (QUARANTINED_QUESTION_IDS.has(record.questionId)) return false;
  if (record.legacyItemId && QUARANTINED_QUESTION_IDS.has(record.legacyItemId)) return false;
  return true;
}

export function deriveBasePublicationStatus(
  approvalStatus: ContentLifecycleStatus,
): { publicationStatus: PublicationStatus; isActive: boolean } {
  if (approvalStatus === 'approved_published') {
    return { publicationStatus: 'published', isActive: true };
  }
  if (approvalStatus === 'retired') {
    return { publicationStatus: 'retired', isActive: false };
  }
  if (approvalStatus === 'superseded') {
    return { publicationStatus: 'superseded', isActive: false };
  }
  return { publicationStatus: 'unpublished_draft', isActive: false };
}

/**
 * Returns strictly the verified, student-safe published public question catalog.
 * Never returns unpublished drafts, quarantined records, answer keys, or L4 hints.
 */
export function getStaticFallbackPublicRecords(): PublicQuestionRecord[] {
  return [...PUBLIC_STUDENT_SAFE_QUESTIONS, ...P6_STANDARD_GENERATED_PUBLIC_QUESTIONS].filter((rec) =>
    isQuestionEligibleForStudentDelivery(rec),
  ).map((rec) => ({
    ...rec,
    optionsPublic: rec.optionsPublic.map((o) => ({ ...o })),
    hintsSafe: { ...rec.hintsSafe },
    difficulty: { ...rec.difficulty },
    instructionalApproaches: [...rec.instructionalApproaches],
    slpDimensions: [...rec.slpDimensions],
  }));
}
