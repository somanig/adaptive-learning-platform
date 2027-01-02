import type { EmailMessage, EmailSendResult, EmailSender } from '../../shared/email';

// TASK-078: one provider behind the shared port. The endpoint, the key and the
// fetch live here, outside api/shared, so the shared module stays free of
// network calls. A failure reports the status only: the message body can hold a
// parent's address and never goes into an error.

export interface HttpEmailSenderOptions {
  endpoint: string;
  apiKey: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

export function createHttpEmailSender(options: HttpEmailSenderOptions): EmailSender {
  const endpoint = options.endpoint.trim();
  const apiKey = options.apiKey.trim();
  if (endpoint === '' || apiKey === '') {
    throw new RangeError('An email endpoint and key are required.');
  }
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? 10_000;

  return {
    async send(message: EmailMessage): Promise<EmailSendResult> {
      const response = await fetchImpl(endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          from: message.from,
          to: message.to,
          subject: message.subject,
          text: message.text,
        }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!response.ok) throw new Error(`Email provider refused the message: ${response.status}.`);
      const body = (await response.json().catch(() => ({}))) as { id?: unknown };
      return typeof body.id === 'string' ? { id: body.id } : {};
    },
  };
}
