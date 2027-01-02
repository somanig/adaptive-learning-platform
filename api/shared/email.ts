// Small email port shared by the scheduled health email now and later parent
// summaries. The transport lives outside api/ so the shared module stays free
// of network calls.

export interface EmailMessage {
  from: string;
  to: string;
  subject: string;
  text: string;
}

export interface EmailSendResult {
  id?: string;
}

export interface EmailSender {
  send(message: EmailMessage): Promise<EmailSendResult>;
}
