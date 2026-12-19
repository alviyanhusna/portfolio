import { defineMiddleware } from 'astro:middleware';
import { getEnv } from './lib/env';
import { jsonError } from './lib/http';

const MUTATION_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

const BASE_SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};

function buildCspHeader(hasCfAnalytics: boolean, isToolsRoute: boolean): string {
  const scriptSrc = [
    "'self'",
    "'unsafe-inline'",
    'https://challenges.cloudflare.com',
    ...(hasCfAnalytics ? ['https://static.cloudflareinsights.com'] : []),
    ...(isToolsRoute ? ["'wasm-unsafe-eval'", 'blob:', 'https://cdn.jsdelivr.net'] : []),
  ].join(' ');
  const imgSrc = [
    "'self'",
    'data:',
    'https://res.cloudinary.com',
    ...(isToolsRoute ? ['blob:'] : []),
  ].join(' ');
  const connectSrc = [
    "'self'",
    'https://api.cloudinary.com',
    'https://challenges.cloudflare.com',
    ...(hasCfAnalytics ? ['https://cloudflareinsights.com'] : []),
    ...(isToolsRoute ? ['blob:', 'https://cdn.jsdelivr.net'] : []),
  ].join(' ');

  return [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src ${imgSrc}`,
    ...(isToolsRoute ? ["media-src 'self' blob:", "worker-src 'self' blob:"] : []),
    `connect-src ${connectSrc}`,
    'frame-src https://challenges.cloudflare.com',
    "font-src 'self' data:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}

function getAllowedOrigins(url: URL): Set<string> {
  const allowed = new Set<string>([url.origin]);

  try {
    allowed.add(new URL(getEnv().PUBLIC_SITE_URL).origin);
  } catch {
    // Ignore if PUBLIC_SITE_URL is invalid
  }

  return allowed;
}

function isHttpsRequest(request: Request, url: URL): boolean {
  if (url.protocol === 'https:') return true;
  const fwdProto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
  return fwdProto === 'https';
}

export const onRequest = defineMiddleware(async ({ request, url }, next) => {
  if (url.pathname.startsWith('/api/') && MUTATION_METHODS.has(request.method.toUpperCase())) {
    const allowedOrigins = getAllowedOrigins(url);
    const origin = request.headers.get('origin');
    if (origin) {
      if (!allowedOrigins.has(origin)) {
        return jsonError('CSRF_ORIGIN_MISMATCH', 'Request origin is not allowed.', 403);
      }
    } else {
      const referer = request.headers.get('referer');
      if (referer) {
        let refererOrigin = '';
        try {
          refererOrigin = new URL(referer).origin;
        } catch {
          return jsonError('CSRF_ORIGIN_MISMATCH', 'Request referer is not allowed.', 403);
        }
        if (!allowedOrigins.has(refererOrigin)) {
          return jsonError('CSRF_ORIGIN_MISMATCH', 'Request referer is not allowed.', 403);
        }
      }
    }
  }

  const response = await next();
  const isToolsRoute = url.pathname === '/tools' || url.pathname.startsWith('/tools/');
  const cspHeader = buildCspHeader(Boolean(getEnv().PUBLIC_CF_ANALYTICS_TOKEN), isToolsRoute);
  const securityHeaders: Record<string, string> = {
    ...BASE_SECURITY_HEADERS,
    'Content-Security-Policy': cspHeader,
    ...(isHttpsRequest(request, url)
      ? { 'Strict-Transport-Security': 'max-age=31536000; includeSubDomains' }
      : {}),
  };

  try {
    for (const [key, value] of Object.entries(securityHeaders)) {
      response.headers.set(key, value);
    }
    return response;
  } catch {
    const headers = new Headers(response.headers);
    for (const [key, value] of Object.entries(securityHeaders)) {
      headers.set(key, value);
    }
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  }
});
