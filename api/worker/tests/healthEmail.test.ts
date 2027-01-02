import assert from 'node:assert/strict';
import test from 'node:test';
import type { EmailMessage, EmailSendResult, EmailSender } from '../../shared';
import { createHealthEmailJob, type HealthMetricsReader } from '../healthEmail';

const NOW = new Date('2027-03-01T00:00:00.000Z');

class RecordingEmailSender implements EmailSender {
  public readonly messages: EmailMessage[] = [];

  public async send(message: EmailMessage): Promise<EmailSendResult> {
    this.messages.push(message);
    return { id: 'message-synthetic' };
  }
}

function metrics(counts: { requests: number; errors: number; successfulAnswers: number }): HealthMetricsReader {
  return {
    async read(): Promise<typeof counts> {
      return counts;
    },
  };
}

test('the daily job reads the window, evaluates it and sends one email', async () => {
  const sender = new RecordingEmailSender();
  const job = createHealthEmailJob({
    from: 'sender@example.test',
    to: 'owner@example.test',
    metrics: metrics({ requests: 20, errors: 2, successfulAnswers: 0 }),
    sender,
  });
  const report = await job.run(NOW);
  assert.equal(report.status, 'alert');
  assert.equal(sender.messages.length, 1);
  assert.equal(sender.messages[0]?.subject, '[MEDHORA] Daily health alert');
  assert.match(sender.messages[0]?.text ?? '', /Successful answers: 0/);
});

test('a healthy window sends the OK subject', async () => {
  const sender = new RecordingEmailSender();
  const job = createHealthEmailJob({
    from: 'sender@example.test',
    to: 'owner@example.test',
    metrics: metrics({ requests: 100, errors: 1, successfulAnswers: 25 }),
    sender,
  });
  await job.run(NOW);
  assert.equal(sender.messages[0]?.subject, '[MEDHORA] Daily health check: OK');
});

test('a metrics failure stops the send', async () => {
  const sender = new RecordingEmailSender();
  const job = createHealthEmailJob({
    from: 'sender@example.test',
    to: 'owner@example.test',
    metrics: {
      async read(): Promise<never> {
        throw new Error('synthetic metrics failure');
      },
    },
    sender,
  });
  await assert.rejects(() => job.run(NOW), /synthetic metrics failure/);
  assert.equal(sender.messages.length, 0);
});
