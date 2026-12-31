import type {
  ContentOrigin,
} from '../types/domain';
import type {
  PublicationStatus,
  QuarantineStatus,
  QuestionValidationIssue,
  HintWarningClassification,
} from '../types/questionBank';
import {
  PLACEHOLDER_HINT_AUDIT_ENTRIES,
  lookupHintAuditDecision,
} from './auditDecisions';

export {
  HINT_LEAK_AUDIT_DECISIONS,
  PLACEHOLDER_HINT_AUDIT_ENTRIES,
  NEAR_DUPLICATE_AUDIT_DECISIONS,
  lookupHintAuditDecision,
} from './auditDecisions';
export type { HintFieldKey, PlaceholderHintAuditEntry } from './auditDecisions';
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
