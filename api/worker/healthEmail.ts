import {
  buildDailyHealthEmail,
  evaluateDailyHealth,
  type DailyHealthCounts,
  type DailyHealthReport,
  type EmailSender,
} from '../shared';

export interface HealthMetricsReader {
  read(now: Date): Promise<DailyHealthCounts>;
}

export interface HealthEmailJob {
  run(at: Date): Promise<DailyHealthReport>;
}

export interface HealthEmailJobOptions {
  from: string;
  to: string;
  metrics: HealthMetricsReader;
  sender: EmailSender;
}

/** Reads the 24-hour counts, evaluates the fixed rules and sends one email. */
export function createHealthEmailJob(options: HealthEmailJobOptions): HealthEmailJob {
  return {
    async run(at: Date): Promise<DailyHealthReport> {
      const counts = await options.metrics.read(at);
      const report = evaluateDailyHealth(counts, at);
      await options.sender.send(buildDailyHealthEmail(report, options.from, options.to));
      return report;
    },
  };
}
