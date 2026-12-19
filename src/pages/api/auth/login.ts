import type { APIRoute } from 'astro';
import {
  buildSessionCookieHeader,
  createSessionToken,
  verifyPassword,
} from '../../../lib/auth';
import { getEnv } from '../../../lib/env';
import { getClientIp, jsonError, jsonOk } from '../../../lib/http';
import { checkRateLimit } from '../../../lib/rate-limit';
import { getFirstZodMessage, loginSchema } from '../../../lib/schemas';
import { verifyTurnstileToken } from '../../../lib/turnstile';

export const POST: APIRoute = async ({ request }) => {
  const env = getEnv();
  const ip = getClientIp(request);

  const rl = checkRateLimit(`login:${ip || 'unknown'}`, 10, 15 * 60 * 1000);
  if (!rl.allowed) {
    return jsonError(
      'RATE_LIMITED',
      'Too many sign-in attempts. Please try again later.',
      429,
      { 'Retry-After': String(rl.retryAfterSec) }
    );
  }

  if (!env.ADMIN_PASSWORD_HASH || !env.SESSION_SECRET) {
    return jsonError(
      'AUTH_NOT_CONFIGURED',
      'ADMIN_PASSWORD_HASH or SESSION_SECRET is not configured.',
      503
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonError('INVALID_JSON', 'Invalid JSON payload.', 400);
  }

  const parsed = loginSchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonError('VALIDATION_ERROR', getFirstZodMessage(parsed.error), 400);
  }

  const password = parsed.data.password;
  if (env.TURNSTILE_SECRET_KEY) {
    const turnstileToken = parsed.data['cf-turnstile-response'];
    const verification = await verifyTurnstileToken(
      turnstileToken,
      env.TURNSTILE_SECRET_KEY,
      ip
    );
    if (!verification.success) {
      return jsonError('TURNSTILE_FAILED', 'Anti-bot verification failed. Please try again.', 400);
    }
  }

  const valid = await verifyPassword(password, env.ADMIN_PASSWORD_HASH);
  if (!valid) {
    return jsonError('INVALID_CREDENTIALS', 'Incorrect admin password.', 401);
  }

  const token = await createSessionToken(env.SESSION_SECRET);
  return jsonOk(
    { authenticated: true },
    200,
    { 'Set-Cookie': buildSessionCookieHeader(token, request) }
  );
};
