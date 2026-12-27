import crypto from 'node:crypto';

export type LogLevel = 'info' | 'warn' | 'error';

const REDACTED_KEY_PATTERN =
  /authorization|cookie|set-cookie|token|idtoken|apikey|api_key|secret|password|credential|private_key|service_account|gemini_api_key/i;

const EMAIL_PATTERN = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const BEARER_PATTERN = /Bearer\s+[A-Za-z0-9._~+/=-]+/gi;

function sanitizeString(value: string): string {
  const truncated = value.length > 400 ? `${value.slice(0, 400)}...[truncated]` : value;
  return truncated
    .replace(BEARER_PATTERN, 'Bearer [redacted]')
    .replace(EMAIL_PATTERN, '[redacted-email]');
}

function sanitizeValue(value: unknown, depth = 0): unknown {
  if (depth > 4) return '[max-depth]';
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') return sanitizeString(value);
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (value instanceof Error) {
    return {
      name: value.name,
      message: sanitizeString(value.message),
    };
  }
  if (Array.isArray(value)) {
    return value.slice(0, 20).map((item) => sanitizeValue(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = REDACTED_KEY_PATTERN.test(k) ? '[redacted]' : sanitizeValue(v, depth + 1);
    }
    return out;
  }
  return String(value);
}

export function generateRequestId(): string {
  return `req_${crypto.randomUUID()}`;
}

export function logEvent(
  level: LogLevel,
  message: string,
  meta: Record<string, unknown> = {},
): void {
  const entry = {
    ts: new Date().toISOString(),
    level,
    service: 'mwa-server',
    msg: sanitizeString(message),
    ...((sanitizeValue(meta) as Record<string, unknown>) ?? {}),
  };
  const line = JSON.stringify(entry);
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
}
