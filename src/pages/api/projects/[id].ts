import type { APIRoute } from 'astro';
import { isAdminRequest } from '../../../lib/auth';
import { deleteCloudinaryAsset } from '../../../lib/cloudinary';
import { getDb } from '../../../lib/db';
import { getEnv } from '../../../lib/env';
import { jsonError, jsonOk } from '../../../lib/http';
import { getFirstZodMessage, projectUpdateSchema } from '../../../lib/schemas';

export const PUT: APIRoute = async ({ params, request }) => {
  const env = getEnv();
  if (!(await isAdminRequest(request, env.SESSION_SECRET))) {
    return jsonError('UNAUTHORIZED', 'Invalid admin session or not signed in.', 401);
  }

  if (!env.DATABASE_URL) {
    return jsonError('DATABASE_NOT_CONFIGURED', 'DATABASE_URL is not configured.', 503);
  }

  const projectId = Number(params.id);
  if (!Number.isInteger(projectId) || projectId <= 0) {
    return jsonError('INVALID_ID', 'Invalid project ID.', 400);
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonError('INVALID_JSON', 'Invalid JSON payload.', 400);
  }

  const parsed = projectUpdateSchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonError('VALIDATION_ERROR', getFirstZodMessage(parsed.error), 400);
  }

  const {
    title,
    summary,
    tech_stack: techStack,
    repo_url: repoUrl,
    live_url: liveUrl,
    cover_url: coverUrl,
    cover_public_id: coverPublicId,
    is_published: isPublished,
    sort_order: sortOrder,
  } = parsed.data;

  try {
    const sql = getDb(env.DATABASE_URL);
    const existing = await sql`
      SELECT cover_url, cover_public_id
      FROM projects
      WHERE id = ${projectId}
      LIMIT 1
    `;
    if (existing.length === 0) {
      return jsonError('NOT_FOUND', 'Project not found.', 404);
    }

    const oldCoverUrl =
      typeof existing[0].cover_url === 'string' ? existing[0].cover_url : null;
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
      return jsonError('NOT_FOUND', 'Project not found.', 404);
    }

    if (oldPublicId && oldPublicId !== coverPublicId) {
      const resourceType = oldCoverUrl?.includes('/raw/upload/') ? 'raw' : 'image';
      await deleteCloudinaryAsset(
        oldPublicId,
        {
          cloudName: env.CLOUDINARY_CLOUD_NAME,
          apiKey: env.CLOUDINARY_API_KEY,
          apiSecret: env.CLOUDINARY_API_SECRET,
        },
        resourceType
      );
    }

    return jsonOk({ data: updated[0] }, 200);
  } catch {
    return jsonError('DATABASE_ERROR', 'Failed to update project.', 500);
  }
};

export const DELETE: APIRoute = async ({ params, request }) => {
  const env = getEnv();
  if (!(await isAdminRequest(request, env.SESSION_SECRET))) {
    return jsonError('UNAUTHORIZED', 'Invalid admin session or not signed in.', 401);
  }

  if (!env.DATABASE_URL) {
    return jsonError('DATABASE_NOT_CONFIGURED', 'DATABASE_URL is not configured.', 503);
  }

  const projectId = Number(params.id);
  if (!Number.isInteger(projectId) || projectId <= 0) {
    return jsonError('INVALID_ID', 'Invalid project ID.', 400);
  }

  try {
    const sql = getDb(env.DATABASE_URL);
    const deleted = await sql`
      DELETE FROM projects
      WHERE id = ${projectId}
      RETURNING id, cover_url, cover_public_id
    `;

    if (deleted.length === 0) {
      return jsonError('NOT_FOUND', 'Project not found.', 404);
    }

    const deletedCoverUrl =
      typeof deleted[0].cover_url === 'string' ? deleted[0].cover_url : null;
    const deletedPublicId =
      typeof deleted[0].cover_public_id === 'string' ? deleted[0].cover_public_id : null;
    if (deletedPublicId) {
      const resourceType = deletedCoverUrl?.includes('/raw/upload/') ? 'raw' : 'image';
      await deleteCloudinaryAsset(
        deletedPublicId,
        {
          cloudName: env.CLOUDINARY_CLOUD_NAME,
          apiKey: env.CLOUDINARY_API_KEY,
          apiSecret: env.CLOUDINARY_API_SECRET,
        },
        resourceType
      );
    }

    return jsonOk({ deleted: true, id: projectId }, 200);
  } catch {
    return jsonError('DATABASE_ERROR', 'Failed to delete project.', 500);
  }
};
