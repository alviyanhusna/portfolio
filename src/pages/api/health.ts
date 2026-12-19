import type { APIRoute } from 'astro';
import { getDb } from '../../lib/db';
import { getEnv } from '../../lib/env';
import { jsonOk } from '../../lib/http';

export const GET: APIRoute = async () => {
  const env = getEnv();
  const noCacheHeaders = { 'Cache-Control': 'no-store' };

  if (!env.DATABASE_URL) {
    return jsonOk(
      {
        status: 'error',
        db: 'unreachable',
        reason: 'DATABASE_URL is not configured.',
      },
      503,
      noCacheHeaders
    );
  }

  try {
    const sql = getDb(env.DATABASE_URL);
    await sql`SELECT 1`;
    return jsonOk({ status: 'ok', db: 'connected' }, 200, noCacheHeaders);
  } catch {
    return jsonOk(
      {
        status: 'error',
        db: 'unreachable',
        reason: 'Database connection failed.',
      },
      503,
      noCacheHeaders
    );
  }
};
