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
    `New Contact Message (#${payload.id})`,
    `Name: ${payload.name}`,
    `Email: ${payload.email}`,
    '',
    payload.message,
  ].join('\n');

  const tasks: { channel: string; promise: Promise<Response> }[] = [];

  if (env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID) {
    tasks.push({
      channel: 'telegram',
      promise: fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: env.TELEGRAM_CHAT_ID,
          text,
        }),
        signal: AbortSignal.timeout(2500),
      }),
    });
  }

  if (env.DISCORD_WEBHOOK_URL) {
    tasks.push({
      channel: 'discord',
      promise: fetch(env.DISCORD_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: text.slice(0, 1900),
        }),
        signal: AbortSignal.timeout(2500),
      }),
    });
  }

  if (env.RESEND_API_KEY && env.CONTACT_NOTIFY_EMAIL) {
    tasks.push({
      channel: 'resend',
      promise: fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: env.RESEND_FROM_EMAIL || 'Portfolio <onboarding@resend.dev>',
          to: [env.CONTACT_NOTIFY_EMAIL],
          reply_to: payload.email,
          subject: `[Portfolio] New message from ${payload.name} (#${payload.id})`,
          text,
        }),
        signal: AbortSignal.timeout(2500),
      }),
    });
  }

  if (tasks.length === 0) return;

  const results = await Promise.allSettled(tasks.map((t) => t.promise));
  results.forEach((result, idx) => {
    const channel = tasks[idx]?.channel ?? 'unknown';
    if (result.status === 'rejected') {
      console.error(`[notify:${channel}] request failed:`, result.reason);
    } else if (!result.value.ok) {
      console.error(`[notify:${channel}] HTTP ${result.value.status}`);
    }
  });
}
