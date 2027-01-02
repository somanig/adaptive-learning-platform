import type { EmailMessage, EmailSendResult, EmailSender } from '../../shared/email';

// TASK-078: a sender that keeps what it was given. Tests and local runs use it,
// and it can be told to fail so the caller's error path is exercised for real.
export class MemoryEmailSender implements EmailSender {
  private readonly messages: EmailMessage[] = [];
  public failure: Error | null = null;

  public async send(message: EmailMessage): Promise<EmailSendResult> {
    if (this.failure) throw this.failure;
    this.messages.push({ ...message });
    return { id: `memory-${this.messages.length}` };
  }

  public sent(): readonly EmailMessage[] {
    return this.messages.map((message) => ({ ...message }));
  }
}
