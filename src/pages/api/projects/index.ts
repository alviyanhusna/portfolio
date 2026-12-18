import type { APIRoute } from 'astro';
import { isAdminRequest } from '../../../lib/auth';
import { getDb } from '../../../lib/db';
import { getEnv } from '../../../lib/env';
import {
  getPgErrorCode,
  isValidSlug,
  jsonError,
  jsonOk,
  sanitizeHttpUrl,
} from '../../../lib/http';

export const GET: APIRoute = async () => {
  const env = getEnv();
  if (!env.DATABASE_URL) {
    return jsonError('DATABASE_NOT_CONFIGURED', 'DATABASE_URL belum dikonfigurasi.', 503);
  }

  try {
    const sql = getDb(env.DATABASE_URL);
    const rows = await sql`
      SELECT id, slug, title, summary, tech_stack, repo_url, live_url, cover_url, cover_public_id, is_published, sort_order, created_at
      FROM projects
      WHERE is_published = TRUE
      ORDER BY sort_order ASC, created_at DESC
      LIMIT 20
    `;

    return jsonOk(
      { data: rows },
      200,
      { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' }
    );
  } catch {
    return jsonError('DATABASE_ERROR', 'Gagal memuat proyek.', 500);
  }
};

export const POST: APIRoute = async ({ request }) => {
  const env = getEnv();
  if (!(await isAdminRequest(request, env.SESSION_SECRET))) {
    return jsonError('UNAUTHORIZED', 'Sesi admin tidak valid atau belum login.', 401);
  }

  if (!env.DATABASE_URL) {
    return jsonError('DATABASE_NOT_CONFIGURED', 'DATABASE_URL belum dikonfigurasi.', 503);
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonError('INVALID_JSON', 'Payload JSON tidak valid.', 400);
  }

  const slug = typeof body.slug === 'string' ? body.slug.trim() : '';
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const summary = typeof body.summary === 'string' ? body.summary.trim() : '';

  if (!slug || !title || !summary) {
    return jsonError('VALIDATION_ERROR', 'Field slug, title, dan summary wajib diisi.', 400);
  }

  if (!isValidSlug(slug)) {
    return jsonError(
      'VALIDATION_ERROR',
      'Format slug hanya boleh huruf kecil, angka, dan tanda hubung (maks 120 karakter).',
      400
    );
  }

  if (title.length > 180 || summary.length > 2000) {
    return jsonError(
      'VALIDATION_ERROR',
      'Judul maksimal 180 karakter dan ringkasan maksimal 2000 karakter.',
      400
    );
  }

  const repoUrlCheck = sanitizeHttpUrl(body.repo_url);
  const liveUrlCheck = sanitizeHttpUrl(body.live_url);
  const coverUrlCheck = sanitizeHttpUrl(body.cover_url);
  if (!repoUrlCheck.ok || !liveUrlCheck.ok || !coverUrlCheck.ok) {
    return jsonError(
      'VALIDATION_ERROR',
      'URL harus menggunakan protokol http:// atau https://.',
      400
    );
  }

  const techStack = Array.isArray(body.tech_stack)
    ? body.tech_stack.filter((item): item is string => typeof item === 'string' && item.trim() !== '')
    : [];
  const repoUrl = repoUrlCheck.value;
  const liveUrl = liveUrlCheck.value;
  const coverUrl = coverUrlCheck.value;
  const coverPublicId =
    typeof body.cover_public_id === 'string' && body.cover_public_id.trim()
      ? body.cover_public_id.trim()
      : null;
  const isPublished = typeof body.is_published === 'boolean' ? body.is_published : true;
  const sortOrder = typeof body.sort_order === 'number' && Number.isFinite(body.sort_order) ? body.sort_order : 0;

  try {
    const sql = getDb(env.DATABASE_URL);
    const inserted = await sql`
      INSERT INTO projects (
        slug, title, summary, tech_stack, repo_url, live_url,
        cover_url, cover_public_id, is_published, sort_order
      )
      VALUES (
        ${slug}, ${title}, ${summary}, ${techStack}, ${repoUrl}, ${liveUrl},
        ${coverUrl}, ${coverPublicId}, ${isPublished}, ${sortOrder}
      )
      RETURNING *
    `;

    return jsonOk({ data: inserted[0] }, 201);
  } catch (err) {
    if (getPgErrorCode(err) === '23505') {
      return jsonError('CONFLICT', 'Slug proyek sudah digunakan.', 409);
    }
    return jsonError('DATABASE_ERROR', 'Gagal menyimpan proyek.', 500);
  }
};
