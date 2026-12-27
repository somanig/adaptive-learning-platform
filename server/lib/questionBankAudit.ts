import type {
  ContentOrigin,
  ContentLifecycleStatus,
} from '../../src/types/domain';
import type {
  HintAuditDecisionRecord,
  HintWarningClassification,
  PublicationStatus,
  QuarantineStatus,
  QuestionValidationIssue,
} from '../../src/types/questionBank';

export type HintFieldKey = 'hintLadder.L0' | 'hintLadder.L1' | 'hintLadder.L2' | 'hintLadder.L3';

/**
 * Individually audited Phase 1.1 classifications for every HINT_ANSWER_LEAK_WARNING
 * detected across the 444-question baseline corpus (39 warnings across 34 questions).
 *
 * Unknown/unaudited warnings default fail-closed to ambiguous_human_review + quarantine=true.
 */
export const HINT_LEAK_AUDIT_DECISIONS: ReadonlyArray<HintAuditDecisionRecord> = [
  // ---- False Positives (3) ----
  {
    questionId: 'p1_number_bonds_10_retention_1',
    hintField: 'hintLadder.L2',
    classification: 'false_positive',
    quarantine: false,
    rationale:
      'Idiom/quantifier ("Do one small step at a time"): "one" modifies "step", not the canonical answer 1 for 9 + ? = 10.',
  },
  {
    questionId: 'p6s_avg_g1',
    hintField: 'hintLadder.L3',
    classification: 'false_positive',
    quarantine: false,
    rationale:
      'Divisor from stem word count ("Four bags" -> ÷ 4); extractStemNumbers() skipped the word "Four" and falsely flagged divisor 4 against answer 4.',
  },
  {
    questionId: 'p4_fm_r1',
    hintField: 'hintLadder.L3',
    classification: 'false_positive',
    quarantine: false,
    rationale:
      'Conditional decision rule ("Pick Yes if evenly divisible.") does not state whether 56 is divisible by 7.',
  },

  // ---- Ambiguous / Requires Human Review (5) ----
  {
    questionId: 'p4_ang_g1',
    hintField: 'hintLadder.L1',
    classification: 'ambiguous_human_review',
    quarantine: true,
    rationale:
      'Published item whose L1 names target option "Obtuse" alongside its angular range; paired with L3 ("90° < angle < 180°"), it risks defeating classification recall. Quarantined pending reviewer wording check.',
  },
  {
    questionId: 'p3_ang_g1',
    hintField: 'hintLadder.L1',
    classification: 'ambiguous_human_review',
    quarantine: true,
    rationale:
      'States "A triangle has 3 straight sides" for answer 3 angles; while teaching side-angle correspondence, it directly gives the integer 3 in L1.',
  },
  {
    questionId: 'p4_d3_t1',
    hintField: 'hintLadder.L1',
    classification: 'ambiguous_human_review',
    quarantine: true,
    rationale:
      'States intermediate conversion "0.35 = 35/100" for canonical 7/20 (unsimplified form rejected by requireSimplified=true, yet skips the first conversion step in L1).',
  },
  {
    questionId: 'p4_sym_g1',
    hintField: 'hintLadder.L2',
    classification: 'ambiguous_human_review',
    quarantine: true,
    rationale:
      'Mentions "all 4 sides are equal" which refers to square edges rather than symmetry lines, but coincides with canonical answer 4 alongside "2 + 2 = ___ lines" in L3.',
  },
  {
    questionId: 'p4_net_g1',
    hintField: 'hintLadder.L0',
    classification: 'ambiguous_human_review',
    quarantine: true,
    rationale:
      'States "a square has 4 edges" in L0 (prior shape fact), but maps 1:1 to 4 triangular faces and item also leaks verbatim in L2.',
  },

  // ---- Genuine Answer Leakage (31 warnings across 27 questions) ----
  {
    questionId: 'p5f_fm_i1',
    hintField: 'hintLadder.L2',
    classification: 'genuine_leak',
    quarantine: true,
    rationale: 'Prints canonical answer 6 explicitly inside both multiple lists ("Compare 2, 4, 6 with 3, 6, 9.").',
  },
  {
    questionId: 'p5f_fm_t1',
    hintField: 'hintLadder.L2',
    classification: 'genuine_leak',
    quarantine: true,
    rationale: 'Prints canonical answer 12 explicitly inside list ("List 6, 12, 18 and see which is divisible by 4.").',
  },
  {
    questionId: 'p1_2d_g2',
    hintField: 'hintLadder.L1',
    classification: 'genuine_leak',
    quarantine: true,
    rationale: 'Verbatim reveal ("One edge is curved; the cut edge is straight.") gives away count 1 directly in L1.',
  },
  {
    questionId: 'p2_3d_g1',
    hintField: 'hintLadder.L0',
    classification: 'genuine_leak',
    quarantine: true,
    rationale: 'Analogy ("Think of a dice cube numbered 1 to 6.") gives away exact face count 6 at L0.',
  },
  {
    questionId: 'p3_n10k_g1',
    hintField: 'hintLadder.L3',
    classification: 'genuine_leak',
    quarantine: true,
    rationale: 'Numeric-input item lists exact canonical answer 700 among three candidates ("Write 700, 70, or 7?").',
  },
  {
    questionId: 'p3_rf_i1',
    hintField: 'hintLadder.L2',
    classification: 'genuine_leak',
    quarantine: true,
    rationale: 'Solves equation in L2 ("Add 3/6 + 1/6 = 4/6."), printing acceptedEquivalent "4/6" verbatim.',
  },
  {
    questionId: 'p3_rf_i1',
    hintField: 'hintLadder.L3',
    classification: 'genuine_leak',
    quarantine: true,
    rationale: 'Repeats acceptedEquivalent "4/6" and reveals exact divisor ("Simplify 4/6 by dividing top and bottom by 2.").',
  },
  {
    questionId: 'p3_rf_t1',
    hintField: 'hintLadder.L2',
    classification: 'genuine_leak',
    quarantine: true,
    rationale: 'Prints "6/12" (equal to canonical 1/2 and present in acceptedEquivalents) in symmetric whole-complement problem.',
  },
  {
    questionId: 'p3_rf_t1',
    hintField: 'hintLadder.L3',
    classification: 'genuine_leak',
    quarantine: true,
    rationale: 'Solves complement arithmetic ("Empty = 12/12 − 6/12 = ___/12.") and repeats acceptedEquivalent 6/12.',
  },
  {
    questionId: 'p3_ang_r1',
    hintField: 'hintLadder.L2',
    classification: 'genuine_leak',
    quarantine: true,
    rationale: 'Spells out canonical answer ("Count all four corners.") for answer 4.',
  },
  {
    questionId: 'p3_pp_i1',
    hintField: 'hintLadder.L3',
    classification: 'genuine_leak',
    quarantine: true,
    rationale: 'Directly states "4 corners → ___ pairs." giving away 4 right before the blank.',
  },
  {
    questionId: 'p3_bg_i1',
    hintField: 'hintLadder.L3',
    classification: 'genuine_leak',
    quarantine: true,
    rationale: 'Prints the exact answer 10 as the step interval ("Check: 10, 20, 30, 40, 50!").',
  },
  {
    questionId: 'p3_bg_r1',
    hintField: 'hintLadder.L1',
    classification: 'genuine_leak',
    quarantine: true,
    rationale: 'Prints the entire sequence including canonical answer 24 in L1 ("4, 8, 12, 16, 20, 24.").',
  },
  {
    questionId: 'p4_d3_i1',
    hintField: 'hintLadder.L3',
    classification: 'genuine_leak',
    quarantine: true,
    rationale: 'Prints computed numerator 28 verbatim ("28/100 = 0.___.") for canonical 0.28.',
  },
  {
    questionId: 'p4_das_r1',
    hintField: 'hintLadder.L2',
    classification: 'genuine_leak',
    quarantine: true,
    rationale: 'Prints canonical answer ("100 hundredths = 1 whole.") directly in L2.',
  },
  {
    questionId: 'p4_apc_r1',
    hintField: 'hintLadder.L2',
    classification: 'genuine_leak',
    quarantine: true,
    rationale: 'Prints exact multiplication answer ("Check 6×6=36, 7×7=49.") for side length 7.',
  },
  {
    questionId: 'p4_sym_r1',
    hintField: 'hintLadder.L3',
    classification: 'genuine_leak',
    quarantine: true,
    rationale: 'L3 literally consists of the canonical answer ("2 lines.").',
  },
  {
    questionId: 'p4_net_g1',
    hintField: 'hintLadder.L2',
    classification: 'genuine_leak',
    quarantine: true,
    rationale: 'Verbatim answer reveal ("All 4 triangles meet at the top apex.") for canonical 4.',
  },
  {
    questionId: 'p4_net_r1',
    hintField: 'hintLadder.L1',
    classification: 'genuine_leak',
    quarantine: true,
    rationale: 'Directly states "Each of the 3 edges ... holds 1 rectangular side" for answer 3.',
  },
  {
    questionId: 'p4_net_r1',
    hintField: 'hintLadder.L3',
    classification: 'genuine_leak',
    quarantine: true,
    rationale: 'Verbatim answer reveal ("3 rectangles + 2 triangles = 5 faces total.") for answer 3.',
  },
  {
    questionId: 'p5f_ef_t1',
    hintField: 'hintLadder.L3',
    classification: 'genuine_leak',
    quarantine: true,
    rationale: 'Direct equivalent phrase leak ("Is 6 half of 12?") for simplest fraction 1/2.',
  },
  {
    questionId: 'p5f_mi_t1',
    hintField: 'hintLadder.L3',
    classification: 'genuine_leak',
    quarantine: true,
    rationale: 'Verbatim answer reveal ("Check: 3 full cakes = 6 halves.") for answer 3.',
  },
  {
    questionId: 'p5f_tm_r1',
    hintField: 'hintLadder.L3',
    classification: 'genuine_leak',
    quarantine: true,
    rationale: 'Verbatim answer reveal ("Think: 7 hours after noon.") for answer 7.',
  },
  {
    questionId: 'p5f_rs_r1',
    hintField: 'hintLadder.L3',
    classification: 'genuine_leak',
    quarantine: true,
    rationale: 'Explicit count reveal ("A rectangle has 4 sides and 4 corners.") for 4 right angles.',
  },
  {
    questionId: 'p6f_fd_i1',
    hintField: 'hintLadder.L1',
    classification: 'genuine_leak',
    quarantine: true,
    rationale: 'Solves division into exact mixed equivalent ("3/2 = 1 whole and 1/2.") for decimal 1.5.',
  },
  {
    questionId: 'p6f_fd_t1',
    hintField: 'hintLadder.L1',
    classification: 'genuine_leak',
    quarantine: true,
    rationale: 'Solves division into exact mixed equivalent ("1 whole and 1/4") for decimal 1.25.',
  },
  {
    questionId: 'p6f_fo_g2',
    hintField: 'hintLadder.L3',
    classification: 'genuine_leak',
    quarantine: true,
    rationale: 'Verbatim answer reveal ("Check: 8 quarters make 2 wholes.") for answer 8.',
  },
  {
    questionId: 'p6f_fo_t1',
    hintField: 'hintLadder.L3',
    classification: 'genuine_leak',
    quarantine: true,
    rationale: 'Verbatim answer reveal ("Check: 10 half-litres = 5 litres.") for answer 10.',
  },
  {
    questionId: 'p6f_dmd_t1',
    hintField: 'hintLadder.L2',
    classification: 'genuine_leak',
    quarantine: true,
    rationale: 'Prints exact acceptedEquivalent "1.50" in intermediate subtraction ("with 1.50 left").',
  },
  {
    questionId: 'p6f_dmd_t1',
    hintField: 'hintLadder.L3',
    classification: 'genuine_leak',
    quarantine: true,
    rationale: 'Prints "1.50" verbatim AND completes the second division step ("1.50 ÷ 3 = 0.50.").',
  },
  {
    questionId: 'p6f_rst_r1',
    hintField: 'hintLadder.L3',
    classification: 'genuine_leak',
    quarantine: true,
    rationale: 'Verbatim answer reveal ("Notice the angles are close to 60°.") for canonical 60.',
  },
];

const DECISION_BY_KEY = new Map<string, HintAuditDecisionRecord>(
  HINT_LEAK_AUDIT_DECISIONS.map((d) => [`${d.questionId}::${d.hintField}`, d]),
);

export function lookupHintAuditDecision(
  questionId: string,
  hintField: string,
): HintAuditDecisionRecord | undefined {
  return DECISION_BY_KEY.get(`${questionId}::${hintField}`);
}

export interface PlaceholderHintAuditEntry {
  questionId: string;
  objectiveId: string;
  approvalStatus: ContentLifecycleStatus;
  hintsSupportProgressiveReasoning: boolean;
  leaksAnswerPrematurely: boolean;
  requiresHumanReview: boolean;
  reviewNote: string;
}

export const PLACEHOLDER_HINT_AUDIT_ENTRIES: ReadonlyArray<PlaceholderHintAuditEntry> = [
  {
    questionId: 'p1_nb_i1',
    objectiveId: 'p1_number_bonds_10',
    approvalStatus: 'approved_published',
    hintsSupportProgressiveReasoning: true,
    leaksAnswerPrematurely: false,
    requiresHumanReview: false,
    reviewNote: 'L0–L3 scaffold cleanly moves from part-whole prompt to subtraction template without leaking 2.',
  },
  {
    questionId: 'p1_add20_i1',
    objectiveId: 'p1_add_sub_20',
    approvalStatus: 'in_review',
    hintsSupportProgressiveReasoning: true,
    leaksAnswerPrematurely: false,
    requiresHumanReview: false,
    reviewNote: 'L0–L3 bridge-to-10 scaffold is sound; objective remains in_review.',
  },
  {
    questionId: 'p2_pv_i1',
    objectiveId: 'p2_place_value_1000',
    approvalStatus: 'approved_published',
    hintsSupportProgressiveReasoning: true,
    leaksAnswerPrematurely: false,
    requiresHumanReview: false,
    reviewNote: 'L0–L3 guide column counting from right to left without leaking 700.',
  },
  {
    questionId: 'p2_frac_i1',
    objectiveId: 'p2_fraction_parts',
    approvalStatus: 'approved_published',
    hintsSupportProgressiveReasoning: true,
    leaksAnswerPrematurely: false,
    requiresHumanReview: false,
    reviewNote: 'L0–L3 guard against used-vs-left confusion without revealing 3/5.',
  },
  {
    questionId: 'p3_eq_i1',
    objectiveId: 'p3_equiv_fractions',
    approvalStatus: 'approved_published',
    hintsSupportProgressiveReasoning: true,
    leaksAnswerPrematurely: false,
    requiresHumanReview: false,
    reviewNote: 'L0–L3 cue common factor division without revealing factor 2 or 2/5.',
  },
  {
    questionId: 'p3_ap_i1',
    objectiveId: 'p3_area_perimeter',
    approvalStatus: 'approved_published',
    hintsSupportProgressiveReasoning: true,
    leaksAnswerPrematurely: false,
    requiresHumanReview: false,
    reviewNote: 'L0–L3 distinguish area from perimeter cleanly without revealing 36.',
  },
  {
    questionId: 'p4_uf_i1',
    objectiveId: 'p4_unlike_fractions',
    approvalStatus: 'approved_published',
    hintsSupportProgressiveReasoning: true,
    leaksAnswerPrematurely: false,
    requiresHumanReview: false,
    reviewNote: 'L0–L3 cue numerator scaling without revealing 2 or 1/2.',
  },
  {
    questionId: 'p4_ang_i1',
    objectiveId: 'p4_angles_turns',
    approvalStatus: 'approved_published',
    hintsSupportProgressiveReasoning: true,
    leaksAnswerPrematurely: false,
    requiresHumanReview: false,
    reviewNote: 'L0–L3 cue compass quarter-turn counting without revealing 2 turns or 180.',
  },
  {
    questionId: 'p5s_bm_i1',
    objectiveId: 'p5s_bar_model_fractions',
    approvalStatus: 'approved_published',
    hintsSupportProgressiveReasoning: true,
    leaksAnswerPrematurely: false,
    requiresHumanReview: false,
    reviewNote: 'L0–L3 align remaining ml to unshaded units cleanly without revealing 750.',
  },
  {
    questionId: 'p5s_rat_i1',
    objectiveId: 'p5s_ratio_basics',
    approvalStatus: 'in_review',
    hintsSupportProgressiveReasoning: true,
    leaksAnswerPrematurely: false,
    requiresHumanReview: true,
    reviewNote: 'Hints safe, but item is quarantined due to P5 Standard -> P6 Standard syllabus mapping alert.',
  },
  {
    questionId: 'p5s_pct_i1',
    objectiveId: 'p5s_percentage_qty',
    approvalStatus: 'approved_published',
    hintsSupportProgressiveReasoning: true,
    leaksAnswerPrematurely: false,
    requiresHumanReview: false,
    reviewNote: 'L0–L3 teach 10% + 5% decomposition without revealing 30.',
  },
  {
    questionId: 'p5f_equiv_frac_ops__p5f_ef_i1',
    objectiveId: 'p5f_equiv_frac_ops',
    approvalStatus: 'approved_published',
    hintsSupportProgressiveReasoning: true,
    leaksAnswerPrematurely: false,
    requiresHumanReview: false,
    reviewNote: 'L0–L3 cue scaling quarters to eighths without leaking 6/8 or 5/8.',
  },
  {
    questionId: 'p5f_pa_i1',
    objectiveId: 'p5f_perimeter_area_simple',
    approvalStatus: 'draft',
    hintsSupportProgressiveReasoning: true,
    leaksAnswerPrematurely: false,
    requiresHumanReview: false,
    reviewNote: 'L0–L3 scaffold perimeter without leaking 22; objective remains draft.',
  },
  {
    questionId: 'p6s_alg_i1',
    objectiveId: 'p6s_algebra_intro',
    approvalStatus: 'approved_published',
    hintsSupportProgressiveReasoning: true,
    leaksAnswerPrematurely: false,
    requiresHumanReview: true,
    reviewNote:
      'L3 ("Expression structure: (2 × unknown) + extra.") is heavy algebraic templating close to 2k + 4; safe only when adaptive engine demotes hint-assisted attempts from independent mastery, flagged for reviewer policy confirmation.',
  },
  {
    questionId: 'p6s_frp_i1',
    objectiveId: 'p6s_frp_connect',
    approvalStatus: 'changes_requested',
    hintsSupportProgressiveReasoning: true,
    leaksAnswerPrematurely: false,
    requiresHumanReview: false,
    reviewNote: 'L0–L3 scaffold ratio from 100% complement cleanly; objective remains changes_requested.',
  },
  {
    questionId: 'p6f_pd_i1',
    objectiveId: 'p6f_percent_discount',
    approvalStatus: 'in_review',
    hintsSupportProgressiveReasoning: true,
    leaksAnswerPrematurely: false,
    requiresHumanReview: false,
    reviewNote: 'L0–L3 link 50% discount to halving without leaking 10; objective remains in_review.',
  },
];

export const NEAR_DUPLICATE_AUDIT_DECISIONS = [
  {
    pairQuestionIds: ['p3_rf_r1', 'p5f_equiv_frac_ops__p5f_ef_i1'] as const,
    sharedNormalizedStem: 'find 3/4 1/8',
    canonicalAnswer: '5/8',
    decision: 'preserve_both_distinct_cohorts' as const,
    rationale:
      'p3_rf_r1 is a P3 Core retention check (moe25_p3_frac_2, unpublished in_review) whereas p5f_equiv_frac_ops__p5f_ef_i1 is a P5 Foundation independent check (moe25_p5f_frac_4, approved_published) revisiting related fractions for Foundation learners. Preserve both records and schedule optional P5F story variation in Phase 2.',
  },
] as const;

export function applyAuditClassifications(
  questionId: string,
  issues: QuestionValidationIssue[],
): QuestionValidationIssue[] {
  return issues.map((issue) => {
    if (issue.code !== 'HINT_ANSWER_LEAK_WARNING') {
      return issue;
    }
    const decision = lookupHintAuditDecision(questionId, issue.field);
    if (decision) {
      return {
        ...issue,
        auditClassification: decision.classification,
        auditRationale: decision.rationale,
      };
    }
    // Fail-closed fallback for any new/unclassified hint leak warning
    return {
      ...issue,
      auditClassification: 'ambiguous_human_review' as HintWarningClassification,
      auditRationale:
        'Unclassified hint leak warning detected; held for human curriculum review before publication.',
    };
  });
}

export function resolveQuarantineAndPublication(params: {
  questionId: string;
  basePublicationStatus: PublicationStatus;
  baseIsActive: boolean;
  contentOrigin: ContentOrigin | undefined;
  issues: QuestionValidationIssue[];
}): {
  publicationStatus: PublicationStatus;
  isActive: boolean;
  quarantineStatus: QuarantineStatus;
  quarantineReason: string | null;
  requiresHumanReview: boolean;
} {
  const { questionId, basePublicationStatus, baseIsActive, contentOrigin, issues } = params;

  const hasLegacyMappingAlert =
    contentOrigin === 'legacy_demo_needs_remapping' ||
    issues.some((i) => i.code === 'LEGACY_DEMO_NEEDS_REMAPPING' || i.code === 'COHORT_SYLLABUS_MISMATCH');

  const leakIssues = issues.filter((i) => i.code === 'HINT_ANSWER_LEAK_WARNING');
  const hasGenuineLeak = leakIssues.some((i) => i.auditClassification === 'genuine_leak');
  const hasAmbiguousReview = leakIssues.some(
    (i) => i.auditClassification === 'ambiguous_human_review',
  );
  const placeholderFlagged = PLACEHOLDER_HINT_AUDIT_ENTRIES.some(
    (p) => p.questionId === questionId && p.requiresHumanReview,
  );

  // Genuine hint leaks MUST be quarantined from student publication regardless of lifecycle status.
  if (hasGenuineLeak) {
    return {
      publicationStatus: 'unpublished_draft',
      isActive: false,
      quarantineStatus: 'quarantined_hint_leak',
      quarantineReason:
        'Quarantined due to confirmed L0–L3 hint answer leakage; withheld from students until hints are rewritten and re-verified.',
      requiresHumanReview: true,
    };
  }

  // Legacy misplaced P5S Ratio records stay unpublished & quarantined until P6S mapping review completes.
  if (hasLegacyMappingAlert) {
    return {
      publicationStatus: 'unpublished_draft',
      isActive: false,
      quarantineStatus: 'quarantined_legacy_mapping',
      quarantineReason:
        'Quarantined pending authoritative P6 Standard syllabus remapping verification (p5s_ratio_basics).',
      requiresHumanReview: true,
    };
  }

  // Ambiguous hint leak warnings (e.g. published p4_ang_g1 or unpublished items with edge cues)
  // are quarantined from student publication until reviewed by a human curriculum reviewer.
  if (hasAmbiguousReview) {
    return {
      publicationStatus: 'unpublished_draft',
      isActive: false,
      quarantineStatus: 'quarantined_human_review',
      quarantineReason:
        'Quarantined pending human reviewer decision on ambiguous L0–L3 hint wording.',
      requiresHumanReview: true,
    };
  }

  return {
    publicationStatus: basePublicationStatus,
    isActive: baseIsActive,
    quarantineStatus: 'none',
    quarantineReason: null,
    requiresHumanReview: placeholderFlagged,
  };
}
