import type { APIRoute } from 'astro';
import { getDb } from '../lib/db';
import { getEnv } from '../lib/env';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export const GET: APIRoute = async () => {
  const env = getEnv();
  const baseUrl = env.PUBLIC_SITE_URL.replace(/\/+$/, '');
  const now = new Date().toISOString();

  let projectUrls = '';
  if (env.DATABASE_URL) {
    try {
      const sql = getDb(env.DATABASE_URL);
      const rows = await sql`
        SELECT slug, updated_at
        FROM projects
        WHERE is_published = TRUE
        ORDER BY sort_order ASC, created_at DESC
        LIMIT 100
      `;
      projectUrls = rows
        .map((row) => {
          const slug = typeof row.slug === 'string' ? row.slug : '';
          if (!slug) return '';
          const lastmod = row.updated_at ? new Date(String(row.updated_at)).toISOString() : now;
          return `  <url>
    <loc>${escapeXml(`${baseUrl}/projects/${slug}`)}</loc>
    <lastmod>${escapeXml(lastmod)}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
  </url>`;
        })
        .filter(Boolean)
        .join('\n');
    } catch {
      projectUrls = '';
    }
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${escapeXml(`${baseUrl}/`)}</loc>
    <lastmod>${escapeXml(now)}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>${escapeXml(`${baseUrl}/tools`)}</loc>
    <lastmod>${escapeXml(now)}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.9</priority>
  </url>
  <url>
    <loc>${escapeXml(`${baseUrl}/tools/sticker-maker`)}</loc>
    <lastmod>${escapeXml(now)}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.85</priority>
  </url>
  <url>
    <loc>${escapeXml(`${baseUrl}/tools/media-resizer`)}</loc>
    <lastmod>${escapeXml(now)}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.85</priority>
  </url>
  <url>
    <loc>${escapeXml(`${baseUrl}/radar`)}</loc>
    <lastmod>${escapeXml(now)}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.7</priority>
  </url>
${projectUrls ? `${projectUrls}\n` : ''}</urlset>`;

  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
    },
  });
};
