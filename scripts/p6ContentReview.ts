import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { isP6QuestionBankSourcePath } from './p6QuestionBankConfig';
import { deriveBasePublicationStatus } from '../src/lib/questionBankPolicy';

export interface P6ReviewManifest {
  schemaVersion: 1;
  technicalPreview: Record<string, string>;
  approvals: Record<string, {
    digest: string;
    curriculum: { reviewerId: string; evidence: string; approvedAt: string };
    mathematics: { reviewerId: string; evidence: string; approvedAt: string };
    hintSafety: { reviewerId: string; evidence: string; approvedAt: string };
  }>;
}

function canonical(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return '{' + Object.keys(record).sort().map((key) =>
      JSON.stringify(key) + ':' + canonical(record[key])).join(',') + '}';
  }
  return JSON.stringify(value);
}

export function readP6SourceDigests(root = join(process.cwd(), 'content', 'drafts', 'question-bank')): Record<string, string> {
  function files(directory: string): string[] {
    return readdirSync(directory).flatMap((name) => {
      const path = join(directory, name);
      return statSync(path).isDirectory() ? files(path) : path.endsWith('.json') ? [path] : [];
    });
  }
  const batches = new Map<string, Array<{ level: number; data: unknown }>>();
  for (const file of files(root).filter((path) => isP6QuestionBankSourcePath(relative(root, path)))) {
    const batch = JSON.parse(readFileSync(file, 'utf8')) as { target: { microTopicId: string; internalDifficultyLevel: number } };
    const raw = batch.target.microTopicId;
    const id = raw.startsWith('sg-math-') ? raw : 'sg-math-' + raw;
    const group = batches.get(id) ?? [];
    group.push({ level: batch.target.internalDifficultyLevel, data: batch });
    batches.set(id, group);
  }
  return Object.fromEntries([...batches.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([id, group]) => {
    group.sort((a, b) => a.level - b.level);
    const digest = createHash('sha256').update(canonical(group.map((entry) => entry.data))).digest('hex');
    return [id, digest];
  }));
}

export function p6ReviewDecision(id: string, digest: string, manifest: P6ReviewManifest): 'approved' | 'technical_preview' | 'blocked' {
  if (manifest.schemaVersion !== 1) return 'blocked';
  const approval = manifest.approvals[id];
  if (approval) {
    if (approval.digest !== digest) return 'blocked';
    const reviews = [approval.curriculum, approval.mathematics, approval.hintSafety];
    const valid = reviews.every((review) => review && typeof review.reviewerId === 'string' &&
      review.reviewerId.trim().length > 0 && typeof review.evidence === 'string' &&
      review.evidence.trim().length > 0 && typeof review.approvedAt === 'string' &&
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(review.approvedAt) &&
      Number.isFinite(Date.parse(review.approvedAt)) && Date.parse(review.approvedAt) <= Date.now());
    if (valid && new Set(reviews.map((review) => review.reviewerId.trim())).size >= 2) return 'approved';
    return 'blocked';
  }
  return manifest.technicalPreview[id] === digest ? 'technical_preview' : 'blocked';
}

/**
 * Technical-preview or blocked content must never be marked as student-publishable.
 * The source batch may pass structural/evaluator checks while still lacking independent
 * curriculum, mathematics and hint-safety approval.
 */
export function p6PublicationFields(decision: 'approved' | 'technical_preview' | 'blocked') {
  if (decision === 'approved') return null;
  return {
    approvalStatus: 'validated' as const,
    ...deriveBasePublicationStatus('validated'),
  };
}

export function readP6ReviewManifest(): P6ReviewManifest {
  return JSON.parse(readFileSync(join(process.cwd(), 'server', 'data', 'p6ContentReviewManifest.json'), 'utf8')) as P6ReviewManifest;
}
