import { AppError, asRecord } from '../shared';

// Parses a JSON object body. A missing or malformed body is a 400 reply.
export async function readJsonObject(request: Request): Promise<Record<string, unknown>> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw new AppError('bad_request', 'Invalid JSON body.');
  }
  return asRecord(raw, 'body');
}
