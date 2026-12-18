import type { APIRoute } from 'astro';
import {
  buildSessionCookieHeader,
  createSessionToken,
  verifyPassword,
} from '../../../lib/auth';
import { getEnv } from '../../../lib/env';
import { getClientIp, jsonError, jsonOk } from '../../../lib/http';
import { verifyTurnstileToken } from '../../../lib/turnstile';

export const POST: APIRoute = async ({ request }) => {
  const env = getEnv();

  if (!env.ADMIN_PASSWORD_HASH || !env.SESSION_SECRET) {
    return jsonError(
      'AUTH_NOT_CONFIGURED',
      'ADMIN_PASSWORD_HASH atau SESSION_SECRET belum dikonfigurasi.',
      503
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonError('INVALID_JSON', 'Payload JSON tidak valid.', 400);
  }

  if (env.TURNSTILE_SECRET_KEY) {
    const turnstileToken =
      typeof body['cf-turnstile-response'] === 'string'
        ? body['cf-turnstile-response'].trim()
        : '';
    const verification = await verifyTurnstileToken(
      turnstileToken,
      env.TURNSTILE_SECRET_KEY,
      getClientIp(request)
    );
    if (!verification.success) {
      return jsonError('TURNSTILE_FAILED', 'Verifikasi anti-bot gagal. Silakan coba lagi.', 400);
    }
  }

  const password = typeof body.password === 'string' ? body.password : '';
  const valid = await verifyPassword(password, env.ADMIN_PASSWORD_HASH);
  if (!valid) {
    return jsonError('INVALID_CREDENTIALS', 'Password admin salah.', 401);
  }

  const token = await createSessionToken(env.SESSION_SECRET);
  return jsonOk(
    { authenticated: true },
    200,
    { 'Set-Cookie': buildSessionCookieHeader(token, request.url) }
  );
};
