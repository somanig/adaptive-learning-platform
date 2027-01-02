import 'dotenv/config';
import { buildDailyHealthEmail } from '../api/shared/healthEmail';
import { evaluateDailyHealth } from '../api/shared/health';
import { HttpEmailSender } from '../api/worker/email';

function required(name: string): string {
  const value = (process.env[name] ?? '').trim();
  if (!value) throw new Error(`${name} is not set.`);
  return value;
}

async function main(): Promise<void> {
  const sender = new HttpEmailSender({
    endpoint: required('EMAIL_PROVIDER_URL'),
    apiKey: required('EMAIL_PROVIDER_API_KEY'),
  });
  const report = evaluateDailyHealth({ requests: 0, errors: 0, successfulAnswers: 0 });
  const message = buildDailyHealthEmail(
    report,
    required('HEALTH_EMAIL_FROM'),
    required('HEALTH_EMAIL_TO'),
  );
  await sender.send(message);
  console.log('Synthetic health alert sent to the configured owner address.');
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Health test email failed.');
  process.exitCode = 1;
});
