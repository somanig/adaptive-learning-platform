import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BULK_GENERATION_WORKER_LIMITS,
  findClaimableBulkTaskIndex,
  mayFinalizeBulkTask,
  summarizeBulkTaskProgress,
} from '../server/services/questionGenerationWorker';

test('worker processes bounded chunks and uses a finite lease', () => {
  assert.equal(BULK_GENERATION_WORKER_LIMITS.maxItemsPerRequest, 5);
  assert.equal(BULK_GENERATION_WORKER_LIMITS.leaseDurationMs, 120_000);
  assert.equal(BULK_GENERATION_WORKER_LIMITS.maxBrowserChunksPerClick, 10);
});

test('worker claims pending tasks and reclaims expired leases only', () => {
  const tasks = [
    { taskId: 'a', objectiveId: 'o', purpose: 'guided_practice' as const, difficultyLevel: 1, sequence: 1, status: 'processing' as const, leaseExpiresAt: '2026-12-28T00:02:00.000Z' },
    { taskId: 'b', objectiveId: 'o', purpose: 'transfer' as const, difficultyLevel: 1, sequence: 2, status: 'pending' as const },
    { taskId: 'c', objectiveId: 'o', purpose: 'retention_check' as const, difficultyLevel: 1, sequence: 3, status: 'completed' as const },
  ];
  assert.equal(findClaimableBulkTaskIndex(tasks, Date.parse('2026-12-28T00:01:00.000Z')), 1);
  assert.equal(findClaimableBulkTaskIndex(tasks, Date.parse('2026-12-28T00:03:00.000Z')), 0);
});

test('only the lease owner may finalize an active task; completed finalization is idempotent', () => {
  const task = { taskId: 'a', objectiveId: 'o', purpose: 'guided_practice' as const, difficultyLevel: 1, sequence: 1, status: 'processing' as const, leaseOwner: 'worker-1' };
  assert.equal(mayFinalizeBulkTask(task, 'worker-1'), true);
  assert.equal(mayFinalizeBulkTask(task, 'worker-2'), false);
  assert.equal(mayFinalizeBulkTask({ ...task, status: 'completed' }, 'worker-2'), true);
});

test('progress summary recognises terminal and remaining work', () => {
  assert.deepEqual(summarizeBulkTaskProgress([{ status: 'completed' }, { status: 'failed' }, { status: 'pending' }]), {
    completedItems: 1, failedItems: 1, terminalItems: 2, allTerminal: false,
  });
  assert.equal(summarizeBulkTaskProgress([{ status: 'completed' }, { status: 'failed' }]).allTerminal, true);
});
