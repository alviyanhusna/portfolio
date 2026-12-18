import { neon } from '@neondatabase/serverless';

export function getDb(databaseUrl: string) {
  if (!databaseUrl) {
    throw new Error('DATABASE_URL belum dikonfigurasi.');
  }
  return neon(databaseUrl);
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
