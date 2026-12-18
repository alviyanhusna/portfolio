import type { APIRoute } from 'astro';
import { isAdminRequest } from '../../../lib/auth';
import { deleteCloudinaryAsset } from '../../../lib/cloudinary';
import { getDb } from '../../../lib/db';
import { getEnv } from '../../../lib/env';
import { jsonError, jsonOk, sanitizeHttpUrl } from '../../../lib/http';

export const PUT: APIRoute = async ({ params, request }) => {
  const env = getEnv();
  if (!(await isAdminRequest(request, env.SESSION_SECRET))) {
    return jsonError('UNAUTHORIZED', 'Sesi admin tidak valid atau belum login.', 401);
  }

  if (!env.DATABASE_URL) {
    return jsonError('DATABASE_NOT_CONFIGURED', 'DATABASE_URL belum dikonfigurasi.', 503);
  }

  const projectId = Number(params.id);
  if (!Number.isInteger(projectId) || projectId <= 0) {
    return jsonError('INVALID_ID', 'ID proyek tidak valid.', 400);
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonError('INVALID_JSON', 'Payload JSON tidak valid.', 400);
  }

  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const summary = typeof body.summary === 'string' ? body.summary.trim() : '';
  if (!title || !summary) {
    return jsonError('VALIDATION_ERROR', 'Field title dan summary wajib diisi.', 400);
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
    const existing = await sql`
      SELECT cover_public_id
      FROM projects
      WHERE id = ${projectId}
      LIMIT 1
    `;
    if (existing.length === 0) {
      return jsonError('NOT_FOUND', 'Proyek tidak ditemukan.', 404);
    }

    const oldPublicId =
      typeof existing[0].cover_public_id === 'string' ? existing[0].cover_public_id : null;

    const updated = await sql`
      UPDATE projects
      SET
        title = ${title},
        summary = ${summary},
        tech_stack = ${techStack},
        repo_url = ${repoUrl},
        live_url = ${liveUrl},
        cover_url = ${coverUrl},
        cover_public_id = ${coverPublicId},
        is_published = ${isPublished},
        sort_order = ${sortOrder},
        updated_at = NOW()
      WHERE id = ${projectId}
      RETURNING *
    `;

    if (updated.length === 0) {
      return jsonError('NOT_FOUND', 'Proyek tidak ditemukan.', 404);
    }

    if (oldPublicId && oldPublicId !== coverPublicId) {
      await deleteCloudinaryAsset(oldPublicId, {
        cloudName: env.CLOUDINARY_CLOUD_NAME,
        apiKey: env.CLOUDINARY_API_KEY,
        apiSecret: env.CLOUDINARY_API_SECRET,
      });
    }

    return jsonOk({ data: updated[0] }, 200);
  } catch {
    return jsonError('DATABASE_ERROR', 'Gagal memperbarui proyek.', 500);
  }
};

export const DELETE: APIRoute = async ({ params, request }) => {
  const env = getEnv();
  if (!(await isAdminRequest(request, env.SESSION_SECRET))) {
    return jsonError('UNAUTHORIZED', 'Sesi admin tidak valid atau belum login.', 401);
  }

  if (!env.DATABASE_URL) {
    return jsonError('DATABASE_NOT_CONFIGURED', 'DATABASE_URL belum dikonfigurasi.', 503);
  }

  const projectId = Number(params.id);
  if (!Number.isInteger(projectId) || projectId <= 0) {
    return jsonError('INVALID_ID', 'ID proyek tidak valid.', 400);
  }

  try {
    const sql = getDb(env.DATABASE_URL);
    const deleted = await sql`
      DELETE FROM projects
      WHERE id = ${projectId}
      RETURNING id, cover_public_id
    `;

    if (deleted.length === 0) {
      return jsonError('NOT_FOUND', 'Proyek tidak ditemukan.', 404);
    }

    const deletedPublicId =
      typeof deleted[0].cover_public_id === 'string' ? deleted[0].cover_public_id : null;
    if (deletedPublicId) {
      await deleteCloudinaryAsset(deletedPublicId, {
        cloudName: env.CLOUDINARY_CLOUD_NAME,
        apiKey: env.CLOUDINARY_API_KEY,
        apiSecret: env.CLOUDINARY_API_SECRET,
      });
    }

    return jsonOk({ deleted: true, id: projectId }, 200);
  } catch {
    return jsonError('DATABASE_ERROR', 'Gagal menghapus proyek.', 500);
  }
};
