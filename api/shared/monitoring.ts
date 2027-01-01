export type MonitorLevel = 'info' | 'warn' | 'error';

export interface MonitorEvent {
  name: string;
  level: MonitorLevel;
  at: string;
  fields: Record<string, string | number | boolean>;
}

export interface Monitor {
  record(event: MonitorEvent): void;
}

export function createMonitorEvent(
  name: string,
  level: MonitorLevel = 'info',
  fields: Record<string, string | number | boolean> = {},
  at: Date = new Date(),
): MonitorEvent {
  const clean: Record<string, string | number | boolean> = {};
  for (const key of Object.keys(fields).sort()) {
    const value = fields[key];
    if (value !== undefined) clean[key] = value;
  }
  return { name, level, at: at.toISOString(), fields: clean };
}

export class MemoryMonitor implements Monitor {
  public readonly events: MonitorEvent[] = [];

  public record(event: MonitorEvent): void {
    this.events.push(event);
  }

  public count(name: string): number {
    return this.events.filter((event) => event.name === name).length;
  }
}

export const noopMonitor: Monitor = {
  record: () => undefined,
};

export function recordError(monitor: Monitor, name: string, status: number): void {
  monitor.record(createMonitorEvent(name, status >= 500 ? 'error' : 'warn', { status }));
}

export type RateLimitKeyType = 'user' | 'ip';

// One monitoring event per blocked request. It carries the route, bucket and
// key type only: no user id, no IP address and no request body.
export function recordRateLimitBlocked(
  monitor: Monitor,
  route: string,
  bucket: string,
  keyType: RateLimitKeyType,
): void {
  try {
    monitor.record(createMonitorEvent('rate_limit.blocked', 'warn', { bucket, keyType, route }));
  } catch {
    // A broken monitor must never change the reply to the client.
  }
}
