import { BULK_GENERATION_LIMITS } from './questionGenerationBatch';

export interface GenerationBudget {
  dailyLimit: number;
  usedRequests: number;
  remainingRequests: number;
  reservableRequests: number;
  exhausted: boolean;
}

/** Counts provider calls conservatively; one planned item reserves one call before work starts. */
export function calculateGenerationBudget(usedRequestsRaw: number, requestedItemsRaw: number): GenerationBudget {
  const usedRequests = Math.max(0, Math.floor(Number.isFinite(usedRequestsRaw) ? usedRequestsRaw : 0));
  const requestedItems = Math.max(0, Math.floor(Number.isFinite(requestedItemsRaw) ? requestedItemsRaw : 0));
  const remainingRequests = Math.max(0, BULK_GENERATION_LIMITS.maxItemsPerUtcDay - usedRequests);
  return {
    dailyLimit: BULK_GENERATION_LIMITS.maxItemsPerUtcDay,
    usedRequests,
    remainingRequests,
    reservableRequests: Math.min(remainingRequests, requestedItems),
    exhausted: remainingRequests === 0,
  };
}
