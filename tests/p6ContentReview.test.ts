import { test } from 'node:test';
import assert from 'node:assert/strict';
import { p6PublicationFields, p6ReviewDecision, readP6ReviewManifest, readP6SourceDigests, type P6ReviewManifest } from '../scripts/p6ContentReview';
import { deriveBasePublicationStatus } from '../src/lib/questionBankPolicy';

const review = (reviewerId: string) => ({
  reviewerId, evidence: 'review-record/' + reviewerId, approvedAt: '2026-01-01T00:00:00Z',
});

test('unchanged preview is reproducible but never counts as independent approval', () => {
  const manifest = readP6ReviewManifest();
  const digests = readP6SourceDigests();
  assert.ok(Object.keys(manifest.technicalPreview).length > 0);
  for (const [id, digest] of Object.entries(digests)) {
    const decision = p6ReviewDecision(id, digest, manifest);
    assert.ok(decision === 'technical_preview' || decision === 'approved' ||
      (decision === 'blocked' && !manifest.technicalPreview[id] && !manifest.approvals[id]));
    assert.equal(p6ReviewDecision(id, digest + 'changed', manifest), 'blocked');
  }
});

test('new and changed content requires independent, digest-bound review evidence', () => {
  const manifest: P6ReviewManifest = { schemaVersion: 1, technicalPreview: {}, approvals: {} };
  const id = 'sg-math-p6-new';
  assert.equal(p6ReviewDecision(id, 'digest', manifest), 'blocked');
  manifest.approvals[id] = { digest: 'digest', curriculum: review('one'), mathematics: review('one'), hintSafety: review('one') };
  assert.equal(p6ReviewDecision(id, 'digest', manifest), 'blocked');
  manifest.approvals[id].mathematics = review('two');
  assert.equal(p6ReviewDecision(id, 'digest', manifest), 'approved');
  assert.equal(p6ReviewDecision(id, 'modified', manifest), 'blocked');
  manifest.approvals[id].hintSafety.evidence = '';
  assert.equal(p6ReviewDecision(id, 'digest', manifest), 'blocked');
});

test('technical-preview and blocked P6 content cannot be student-published', () => {
  const unpublished = {
    approvalStatus: 'validated',
    ...deriveBasePublicationStatus('validated'),
  };
  assert.deepEqual(unpublished, {
    approvalStatus: 'validated',
    publicationStatus: 'unpublished_draft',
    isActive: false,
  });
  assert.equal(p6PublicationFields('approved'), null);
  assert.deepEqual(p6PublicationFields('technical_preview'), unpublished);
  assert.deepEqual(p6PublicationFields('blocked'), unpublished);
});
