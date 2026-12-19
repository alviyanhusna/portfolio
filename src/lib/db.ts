import { neon, type NeonQueryFunction } from '@neondatabase/serverless';

const clientCache = new Map<string, NeonQueryFunction<false, false>>();

export function getDb(databaseUrl: string): NeonQueryFunction<false, false> {
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is not configured.');
  }
  let client = clientCache.get(databaseUrl);
  if (!client) {
    client = neon(databaseUrl);
    clientCache.set(databaseUrl, client);
  }
  return client;
}

export interface ProjectRow {
  id: number;
  slug: string;
  title: string;
  summary: string;
  tech_stack: string[];
  repo_url: string | null;
  live_url: string | null;
  cover_url: string | null;
  cover_public_id: string | null;
  is_published: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface ContactMessageRow {
  id: number;
  name: string;
  email: string;
  message: string;
  created_at: string;
}
