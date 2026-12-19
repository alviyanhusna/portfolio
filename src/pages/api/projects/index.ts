import type { APIRoute } from 'astro';
import { isAdminRequest } from '../../../lib/auth';
import { getDb } from '../../../lib/db';
import { getEnv } from '../../../lib/env';
import {
  getPgErrorCode,
  jsonError,
  jsonOk,
} from '../../../lib/http';
import { getFirstZodMessage, projectCreateSchema } from '../../../lib/schemas';

export const GET: APIRoute = async () => {
  const env = getEnv();
  if (!env.DATABASE_URL) {
    return jsonError('DATABASE_NOT_CONFIGURED', 'DATABASE_URL is not configured.', 503);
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
    return jsonError('DATABASE_ERROR', 'Failed to load projects.', 500);
  }
};

export const POST: APIRoute = async ({ request }) => {
  const env = getEnv();
  if (!(await isAdminRequest(request, env.SESSION_SECRET))) {
    return jsonError('UNAUTHORIZED', 'Invalid admin session or not signed in.', 401);
  }

  if (!env.DATABASE_URL) {
    return jsonError('DATABASE_NOT_CONFIGURED', 'DATABASE_URL is not configured.', 503);
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonError('INVALID_JSON', 'Invalid JSON payload.', 400);
  }

  const parsed = projectCreateSchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonError('VALIDATION_ERROR', getFirstZodMessage(parsed.error), 400);
  }

  const {
    slug,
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
      return jsonError('CONFLICT', 'Project slug is already in use.', 409);
    }
    return jsonError('DATABASE_ERROR', 'Failed to save project.', 500);
  }
};
