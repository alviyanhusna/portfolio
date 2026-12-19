import type { APIRoute } from 'astro';
import { isAdminRequest } from '../../../lib/auth';
import { getDb } from '../../../lib/db';
import { getEnv } from '../../../lib/env';
import { jsonError, jsonOk } from '../../../lib/http';

export const DELETE: APIRoute = async ({ params, request }) => {
  const env = getEnv();
  if (!(await isAdminRequest(request, env.SESSION_SECRET))) {
    return jsonError('UNAUTHORIZED', 'Invalid admin session or not signed in.', 401);
  }

  if (!env.DATABASE_URL) {
    return jsonError('DATABASE_NOT_CONFIGURED', 'DATABASE_URL is not configured.', 503);
  }

  const messageId = Number(params.id);
  if (!Number.isInteger(messageId) || messageId <= 0) {
    return jsonError('INVALID_ID', 'Invalid message ID.', 400);
  }

  try {
    const sql = getDb(env.DATABASE_URL);
    const deleted = await sql`
      DELETE FROM contact_messages
      WHERE id = ${messageId}
      RETURNING id
    `;

    if (deleted.length === 0) {
      return jsonError('NOT_FOUND', 'Message not found.', 404);
    }

    return jsonOk({ deleted: true, id: messageId }, 200);
  } catch {
    return jsonError('DATABASE_ERROR', 'Failed to delete message.', 500);
  }
};
