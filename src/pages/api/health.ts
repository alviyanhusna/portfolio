import type { APIRoute } from 'astro';
import { getDb } from '../../lib/db';
import { getEnv } from '../../lib/env';
import { jsonOk } from '../../lib/http';

export const GET: APIRoute = async () => {
  const env = getEnv();

  if (!env.DATABASE_URL) {
    return jsonOk(
      {
        status: 'error',
        db: 'unreachable',
        reason: 'DATABASE_URL belum dikonfigurasi.',
      },
      503
    );
  }

  try {
    const sql = getDb(env.DATABASE_URL);
    await sql`SELECT 1`;
    return jsonOk({ status: 'ok', db: 'connected' }, 200);
  } catch (err) {
    return jsonOk(
      {
        status: 'error',
        db: 'unreachable',
        reason: err instanceof Error ? err.message : 'Koneksi database gagal.',
      },
      503
    );
  }
};
