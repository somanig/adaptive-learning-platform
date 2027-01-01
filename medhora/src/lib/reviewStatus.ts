export type SignoffLike = {
  contentHash: string;
  signoff: { decision: string; content_hash: string } | null;
};

export type TopicProgressLike = {
  questionCount: number;
  released: boolean;
  gate: { canRelease: boolean; approvedCount: number };
};

// What the reviewer still has to do with one question.
export function questionSignoffState(item: SignoffLike): 'signed off' | 'needs sign-off' | 'rejected' | 'changed' {
  if (!item.signoff) return 'needs sign-off';
  if (item.signoff.decision !== 'approved') return 'rejected';
  if (item.signoff.content_hash !== item.contentHash) return 'changed';
  return 'signed off';
}

// One line per topic for the release gate list: state and how many questions are signed off.
export function topicProgressLabel(topic: TopicProgressLike): string {
  const done = topic.gate.approvedCount ?? 0;
  const total = topic.questionCount;
  const state = topic.released ? 'Released' : topic.gate.canRelease ? 'Ready to release' : 'Not ready';
  return `${state} · ${done} of ${total} signed off`;
}
