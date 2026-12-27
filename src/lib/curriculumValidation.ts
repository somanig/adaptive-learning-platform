import type { ContentLifecycleStatus, LearningObjective, PrerequisiteEdge } from '../types/domain';

export interface CycleCheckResult {
  hasCycle: boolean;
  cyclePath: string[];
  edges: PrerequisiteEdge[];
}

/**
 * WS03 §4.4: Prerequisite DAG cycle checker.
 * Publication must be blocked if any cycle is detected in the prerequisite graph.
 */
export function checkPrerequisiteCycles(objectives: LearningObjective[]): CycleCheckResult {
  const validIds = new Set(objectives.map((o) => o.id));
  const adjacency = new Map<string, string[]>();
  const edges: PrerequisiteEdge[] = [];

  for (const obj of objectives) {
    const deps: string[] = [];
    for (const preId of obj.prerequisites) {
      if (validIds.has(preId)) {
        deps.push(preId);
        edges.push({
          fromObjectiveId: preId,
          toObjectiveId: obj.id,
          type: 'required',
          rationale: `Supports ${obj.title}`,
        });
      }
    }
    adjacency.set(obj.id, deps);
  }

  const WHITE = 0; // unvisited
  const GRAY = 1; // visiting
  const BLACK = 2; // visited
  const color = new Map<string, number>();
  const stack: string[] = [];

  const dfs = (nodeId: string): string[] | null => {
    color.set(nodeId, GRAY);
    stack.push(nodeId);

    const neighbors = adjacency.get(nodeId) ?? [];
    for (const nextId of neighbors) {
      const nextColor = color.get(nextId) ?? WHITE;
      if (nextColor === GRAY) {
        const startIdx = stack.indexOf(nextId);
        return [...stack.slice(startIdx), nextId];
      }
      if (nextColor === WHITE) {
        const found = dfs(nextId);
        if (found) return found;
      }
    }

    stack.pop();
    color.set(nodeId, BLACK);
    return null;
  };

  for (const obj of objectives) {
    if ((color.get(obj.id) ?? WHITE) === WHITE) {
      const cycle = dfs(obj.id);
      if (cycle) {
        return { hasCycle: true, cyclePath: cycle, edges };
      }
    }
  }

  return { hasCycle: false, cyclePath: [], edges };
}

export const CONTENT_LIFECYCLE_LABELS: Record<ContentLifecycleStatus, string> = {
  unmapped: 'Unmapped',
  candidate: 'Candidate',
  draft: 'Draft',
  in_review: 'In review',
  validated: 'Validated',
  approved_published: 'Approved / Published (demo)',
  changes_requested: 'Changes requested',
  superseded: 'Superseded',
  retired: 'Retired',
};

export const ALLOWED_LIFECYCLE_TRANSITIONS: Record<ContentLifecycleStatus, ContentLifecycleStatus[]> = {
  unmapped: ['candidate', 'draft'],
  candidate: ['draft', 'retired'],
  draft: ['in_review', 'changes_requested', 'retired'],
  in_review: ['validated', 'changes_requested', 'draft'],
  validated: ['approved_published', 'changes_requested'],
  approved_published: ['superseded', 'retired', 'changes_requested'],
  changes_requested: ['draft', 'in_review'],
  superseded: ['retired'],
  retired: ['draft'],
};
