import { defineMiddleware } from 'astro:middleware';
import { getEnv } from './lib/env';
import { jsonError } from './lib/http';

const MUTATION_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

const SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://res.cloudinary.com; connect-src 'self' https://api.cloudinary.com https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; font-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
};

function getAllowedOrigins(request: Request, url: URL): Set<string> {
  const allowed = new Set<string>([url.origin]);

  const fwdProto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim();
  const fwdHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
  if (fwdProto && fwdHost) {
    allowed.add(`${fwdProto}://${fwdHost}`);
  }

  try {
    allowed.add(new URL(getEnv().PUBLIC_SITE_URL).origin);
  } catch {
    // Abaikan jika PUBLIC_SITE_URL tidak valid
  }

  return allowed;
}

export const onRequest = defineMiddleware(async ({ request, url }, next) => {
  if (url.pathname.startsWith('/api/') && MUTATION_METHODS.has(request.method.toUpperCase())) {
    const origin = request.headers.get('origin');
    if (origin) {
      const allowedOrigins = getAllowedOrigins(request, url);
      if (!allowedOrigins.has(origin)) {
        return jsonError('CSRF_ORIGIN_MISMATCH', 'Origin request tidak diizinkan.', 403);
      }
    }
  }

  const response = await next();

  try {
    for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
      response.headers.set(key, value);
    }
    return response;
  } catch {
    const headers = new Headers(response.headers);
    for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
      headers.set(key, value);
    }
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  }
});
