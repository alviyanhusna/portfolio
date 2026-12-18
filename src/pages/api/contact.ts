import type { APIRoute } from 'astro';
import { getDb } from '../../lib/db';
import { getEnv } from '../../lib/env';
import { jsonError, jsonOk } from '../../lib/http';
import { verifyTurnstileToken } from '../../lib/turnstile';

export const POST: APIRoute = async ({ request }) => {
  const env = getEnv();

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonError('INVALID_JSON', 'Payload JSON tidak valid.', 400);
  }

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim() : '';
  const message = typeof body.message === 'string' ? body.message.trim() : '';
  const turnstileToken =
    typeof body['cf-turnstile-response'] === 'string'
      ? body['cf-turnstile-response'].trim()
      : '';

  if (!name || !email || !message) {
    return jsonError('VALIDATION_ERROR', 'Nama, email, dan pesan wajib diisi.', 400);
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return jsonError('VALIDATION_ERROR', 'Format email tidak valid.', 400);
  }

  if (env.TURNSTILE_SECRET_KEY) {
    const ip = request.headers.get('cf-connecting-ip');
    const verification = await verifyTurnstileToken(turnstileToken, env.TURNSTILE_SECRET_KEY, ip);
    if (!verification.success) {
      return jsonError('TURNSTILE_FAILED', 'Verifikasi anti-spam gagal. Silakan coba lagi.', 400);
    }
  }

  if (!env.DATABASE_URL) {
    return jsonError('DATABASE_NOT_CONFIGURED', 'Database belum dikonfigurasi.', 503);
  }

  try {
    const sql = getDb(env.DATABASE_URL);
    const inserted = await sql`
      INSERT INTO contact_messages (name, email, message)
      VALUES (${name}, ${email}, ${message})
      RETURNING id, created_at
    `;

    return jsonOk({ data: inserted[0], message: 'Pesan berhasil dikirim.' }, 201);
  } catch {
    return jsonError('DATABASE_ERROR', 'Gagal menyimpan pesan kontak.', 500);
  }
};
