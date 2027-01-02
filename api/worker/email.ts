import type { EmailMessage, EmailSendResult, EmailSender } from '../shared';

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface HttpEmailSenderOptions {
  endpoint: string;
  apiKey: string;
  fetchImpl?: FetchLike;
}

// Resend-compatible JSON relay: POST { from, to, subject, text } with a bearer
// key. The endpoint and key are secrets; tests inject a fake fetch function.
export class HttpEmailSender implements EmailSender {
  private readonly endpoint: string;
  private readonly apiKey: string;
  private readonly fetchImpl: FetchLike;

  public constructor(options: HttpEmailSenderOptions) {
    if (!/^https:\/\//i.test(options.endpoint)) {
      throw new Error('Email provider endpoint must be HTTPS.');
    }
    this.endpoint = options.endpoint;
    this.apiKey = options.apiKey;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  public async send(message: EmailMessage): Promise<EmailSendResult> {
    const response = await this.fetchImpl(this.endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: message.from,
        to: [message.to],
        subject: message.subject,
        text: message.text,
      }),
    });
    if (!response.ok) {
      throw new Error('Email delivery failed.');
    }
    const body: unknown = await response.json().catch(() => null);
    const id = body && typeof body === 'object' && 'id' in body && typeof body.id === 'string'
      ? body.id
      : undefined;
    return id ? { id } : {};
  }
}
