export type DraftReviewStatus = 'pending_review' | 'quality_failed' | 'changes_requested' | 'approved' | 'rejected';

export interface DraftReviewDecision {
  decision: 'approve' | 'request_changes' | 'reject';
  reviewerUid: string;
  reviewerRole: 'reviewer' | 'admin';
  notes: string;
  createdBy: string;
  currentStatus: DraftReviewStatus;
}

export interface DraftReviewTransition {
  status: 'approved' | 'changes_requested' | 'rejected';
  reviewedBy: string;
  reviewedAt: string;
  notes: string;
}

/** Enforces reviewer separation and one-way review transitions; publication is a separate action. */
export function applyDraftReviewDecision(
  input: DraftReviewDecision,
  reviewedAt = new Date().toISOString(),
): DraftReviewTransition {
  if (!input.reviewerUid.trim()) throw new Error('REVIEWER_ID_REQUIRED');
  if (input.reviewerRole !== 'admin' && input.reviewerUid === input.createdBy) {
    throw new Error('AUTHOR_CANNOT_APPROVE_OWN_DRAFT');
  }
  if (input.currentStatus !== 'pending_review' && input.currentStatus !== 'changes_requested') {
    throw new Error('DRAFT_NOT_REVIEWABLE');
  }
  if (input.decision === 'approve' && input.notes.trim().length < 5) {
    throw new Error('APPROVAL_RATIONALE_REQUIRED');
  }
  if (input.decision === 'request_changes' && input.notes.trim().length < 5) {
    throw new Error('CHANGE_REQUEST_NOTES_REQUIRED');
  }
  if (input.decision === 'reject' && input.notes.trim().length < 5) {
    throw new Error('REJECTION_RATIONALE_REQUIRED');
  }
  return {
    status: input.decision === 'approve' ? 'approved' : input.decision === 'reject' ? 'rejected' : 'changes_requested',
    reviewedBy: input.reviewerUid,
    reviewedAt,
    notes: input.notes.trim(),
  };
}
