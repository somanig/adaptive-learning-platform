import test from 'node:test';
import assert from 'node:assert/strict';
import { applyDraftReviewDecision } from '../server/services/questionDraftReview';

const base = {
  decision: 'approve' as const,
  reviewerUid: 'reviewer-2',
  reviewerRole: 'reviewer' as const,
  notes: 'Checked answer, hints and curriculum fit.',
  createdBy: 'reviewer-1',
  currentStatus: 'pending_review' as const,
};

test('a second reviewer can approve a quality-passed draft', () => {
  const result = applyDraftReviewDecision(base, '2026-12-28T00:00:00Z');
  assert.equal(result.status, 'approved');
  assert.equal(result.reviewedBy, 'reviewer-2');
});

test('author cannot approve own draft', () => {
  assert.throws(() => applyDraftReviewDecision({ ...base, reviewerUid: 'reviewer-1' }), /AUTHOR_CANNOT_APPROVE_OWN_DRAFT/);
});

test('quality-failed and already approved drafts cannot be approved', () => {
  assert.throws(() => applyDraftReviewDecision({ ...base, currentStatus: 'quality_failed' }), /DRAFT_NOT_REVIEWABLE/);
  assert.throws(() => applyDraftReviewDecision({ ...base, currentStatus: 'approved' }), /DRAFT_NOT_REVIEWABLE/);
});

test('approval requires rationale', () => {
  assert.throws(() => applyDraftReviewDecision({ ...base, notes: 'ok' }), /APPROVAL_RATIONALE_REQUIRED/);
});

test('request changes records notes and remains unpublished', () => {
  const result = applyDraftReviewDecision({ ...base, decision: 'request_changes' }, '2026-12-28T00:00:00Z');
  assert.equal(result.status, 'changes_requested');
});


test('explicit rejection is terminal and records rationale', () => {
  const result = applyDraftReviewDecision({ ...base, decision: 'reject' }, '2026-12-28T00:00:00Z');
  assert.equal(result.status, 'rejected');
  assert.equal(result.notes, base.notes);
});

test('rejection requires a substantive rationale', () => {
  assert.throws(
    () => applyDraftReviewDecision({ ...base, decision: 'reject', notes: 'no' }),
    /REJECTION_RATIONALE_REQUIRED/,
  );
});
