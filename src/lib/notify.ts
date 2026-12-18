import type { AppEnv } from './env';

export interface ContactNotificationPayload {
  id: number;
  name: string;
  email: string;
  message: string;
}

export async function notifyNewContactMessage(
  env: AppEnv,
  payload: ContactNotificationPayload
): Promise<void> {
  const text = [
    `Pesan Kontak Baru (#${payload.id})`,
    `Nama: ${payload.name}`,
    `Email: ${payload.email}`,
    '',
    payload.message,
  ].join('\n');

  const tasks: Promise<unknown>[] = [];

  if (env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID) {
    tasks.push(
      fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: env.TELEGRAM_CHAT_ID,
          text,
        }),
        signal: AbortSignal.timeout(4000),
      })
    );
  }

  if (env.DISCORD_WEBHOOK_URL) {
    tasks.push(
      fetch(env.DISCORD_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: text.slice(0, 1900),
        }),
        signal: AbortSignal.timeout(4000),
      })
    );
  }

  if (tasks.length === 0) return;

  await Promise.allSettled(tasks);
}
