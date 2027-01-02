import type { WeeklyEmailLog } from '../../guardian/weeklyParentEmailSend';

// TASK-078: the sent-once-per-week record, in memory. The worker keeps the same
// shape in a table; this is what a test or a local run uses.
export class MemoryWeeklyEmailLog implements WeeklyEmailLog {
  private readonly keys = new Map<string, string>();

  public async hasSent(key: string): Promise<boolean> {
    return this.keys.has(key);
  }

  public async record(key: string, sentAt: string): Promise<void> {
    if (this.keys.has(key)) throw new Error(`Weekly email ${key} was already recorded.`);
    this.keys.set(key, sentAt);
  }

  public entries(): { key: string; sentAt: string }[] {
    return [...this.keys.entries()].map(([key, sentAt]) => ({ key, sentAt }));
  }
}
