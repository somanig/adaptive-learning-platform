import type { BulkGenerationTask } from './questionGenerationBatch';

export const BULK_GENERATION_WORKER_LIMITS = {
  maxItemsPerRequest: 5,
  leaseDurationMs: 120_000,
  maxBrowserChunksPerClick: 10,
} as const;

export interface LeasedBulkTask extends BulkGenerationTask {
  status?: 'pending' | 'processing' | 'completed' | 'failed';
  leaseExpiresAt?: string | null;
  leaseOwner?: string | null;
  attempts?: number;
}

export function findClaimableBulkTaskIndex(tasks: LeasedBulkTask[], nowMs: number): number {
  return tasks.findIndex((task) =>
    task.status === 'pending' ||
    (task.status === 'processing' && Date.parse(String(task.leaseExpiresAt ?? '')) < nowMs),
  );
}

export function mayFinalizeBulkTask(task: LeasedBulkTask, workerId: string): boolean {
  return task.status === 'completed' || (task.status === 'processing' && task.leaseOwner === workerId);
}

export function summarizeBulkTaskProgress(tasks: Array<{ status?: string }>): {
  completedItems: number;
  failedItems: number;
  terminalItems: number;
  allTerminal: boolean;
} {
  const completedItems = tasks.filter((task) => task.status === 'completed').length;
  const failedItems = tasks.filter((task) => task.status === 'failed').length;
  const terminalItems = completedItems + failedItems;
  return {
    completedItems,
    failedItems,
    terminalItems,
    allTerminal: tasks.length > 0 && terminalItems === tasks.length,
  };
}
