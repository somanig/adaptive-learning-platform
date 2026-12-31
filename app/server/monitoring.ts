export interface MetricSnapshot {
  requests: number;
  errors: number;
  slowRequests: number;
  failedSignIns: number;
  blockedByConsent: number;
  rateLimited: number;
  errorRatePct: number;
  slowRatePct: number;
}

export interface AlertState {
  name: string;
  threshold: string;
  value: string;
  firing: boolean;
}

export const ALERT_THRESHOLDS = {
  errorRatePct: 5,
  slowRatePct: 10,
  failedSignIns: 20,
  blockedByConsent: 50,
} as const;

const SLOW_REQUEST_MS = 1000;

/**
 * Fixed metric names only. Nothing here takes a user id, name or any other
 * personal data, so a metric label can never leak learner data.
 */
export class Monitoring {
  private requests = 0;
  private errors = 0;
  private slowRequests = 0;
  private failedSignIns = 0;
  private blockedByConsent = 0;
  private rateLimited = 0;

  public recordRequest(durationMs: number, status: number): void {
    this.requests += 1;
    if (status >= 500) this.errors += 1;
    if (durationMs >= SLOW_REQUEST_MS) this.slowRequests += 1;
  }

  public recordFailedSignIn(): void {
    this.failedSignIns += 1;
  }

  public recordBlockedByConsent(): void {
    this.blockedByConsent += 1;
  }

  public recordRateLimited(): void {
    this.rateLimited += 1;
  }

  public snapshot(): MetricSnapshot {
    const pct = (part: number): number =>
      this.requests === 0 ? 0 : Math.round((part / this.requests) * 1000) / 10;
    return {
      requests: this.requests,
      errors: this.errors,
      slowRequests: this.slowRequests,
      failedSignIns: this.failedSignIns,
      blockedByConsent: this.blockedByConsent,
      rateLimited: this.rateLimited,
      errorRatePct: pct(this.errors),
      slowRatePct: pct(this.slowRequests),
    };
  }

  public alerts(): AlertState[] {
    const now = this.snapshot();
    return [
      {
        name: 'error_rate_pct',
        threshold: `above ${ALERT_THRESHOLDS.errorRatePct}%`,
        value: `${now.errorRatePct}%`,
        firing: now.errorRatePct > ALERT_THRESHOLDS.errorRatePct,
      },
      {
        name: 'slow_request_pct',
        threshold: `above ${ALERT_THRESHOLDS.slowRatePct}%`,
        value: `${now.slowRatePct}%`,
        firing: now.slowRatePct > ALERT_THRESHOLDS.slowRatePct,
      },
      {
        name: 'failed_sign_ins',
        threshold: `at or above ${ALERT_THRESHOLDS.failedSignIns}`,
        value: String(now.failedSignIns),
        firing: now.failedSignIns >= ALERT_THRESHOLDS.failedSignIns,
      },
      {
        name: 'blocked_by_consent',
        threshold: `at or above ${ALERT_THRESHOLDS.blockedByConsent}`,
        value: String(now.blockedByConsent),
        firing: now.blockedByConsent >= ALERT_THRESHOLDS.blockedByConsent,
      },
    ];
  }
}
