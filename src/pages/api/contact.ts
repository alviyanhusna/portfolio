import type { APIRoute } from 'astro';
import { getDb } from '../../lib/db';
import { getEnv } from '../../lib/env';
import { getClientIp, jsonError, jsonOk } from '../../lib/http';
import { notifyNewContactMessage } from '../../lib/notify';
import { checkRateLimit } from '../../lib/rate-limit';
import { contactSchema, getFirstZodMessage } from '../../lib/schemas';
import { verifyTurnstileToken } from '../../lib/turnstile';

export const POST: APIRoute = async ({ request }) => {
  const env = getEnv();
  const ip = getClientIp(request);

  const rl = checkRateLimit(`contact:${ip || 'unknown'}`, 5, 15 * 60 * 1000);
  if (!rl.allowed) {
    return jsonError(
      'RATE_LIMITED',
      'Too many messages sent. Please try again later.',
      429,
      { 'Retry-After': String(rl.retryAfterSec) }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonError('INVALID_JSON', 'Invalid JSON payload.', 400);
  }

  const parsed = contactSchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonError('VALIDATION_ERROR', getFirstZodMessage(parsed.error), 400);
  }

  const { name, email, message } = parsed.data;
  const turnstileToken = parsed.data['cf-turnstile-response'];

  if (env.TURNSTILE_SECRET_KEY) {
    const verification = await verifyTurnstileToken(turnstileToken, env.TURNSTILE_SECRET_KEY, ip);
    if (!verification.success) {
      return jsonError('TURNSTILE_FAILED', 'Anti-spam verification failed. Please try again.', 400);
    }
  }

  if (!env.DATABASE_URL) {
    return jsonError('DATABASE_NOT_CONFIGURED', 'Database is not configured.', 503);
  }

  try {
    const sql = getDb(env.DATABASE_URL);
    const inserted = await sql`
      INSERT INTO contact_messages (name, email, message)
      VALUES (${name}, ${email}, ${message})
      RETURNING id, created_at
    `;

    await notifyNewContactMessage(env, {
      id: Number(inserted[0].id),
      name,
      email,
      message,
    });

    return jsonOk({ data: inserted[0], message: 'Message sent successfully.' }, 201);
  } catch {
    return jsonError('DATABASE_ERROR', 'Failed to save contact message.', 500);
  }
};
