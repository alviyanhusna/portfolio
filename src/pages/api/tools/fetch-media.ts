import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import type { APIRoute } from 'astro';
import { getClientIp, jsonError, sanitizeHttpUrl } from '../../../lib/http';
import { checkRateLimit } from '../../../lib/rate-limit';

const MAX_BYTES = 15 * 1024 * 1024; // 15 MB
const MAX_REDIRECTS = 2;
const FETCH_TIMEOUT_MS = 12_000;
const RATE_LIMIT_MAX = 20;
const RATE_LIMIT_WINDOW_MS = 60_000;

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split('.').map((n) => Number.parseInt(n, 10));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true; // Multicast & reserved
  return false;
}

function isPrivateIpv6(rawIp: string): boolean {
  const ip = rawIp.toLowerCase().split('%')[0] || '';
  if (!ip) return true;
  if (ip === '::' || ip === '::1') return true;
  if (ip.startsWith('::ffff:')) {
    const mapped = ip.slice(7);
    if (isIP(mapped) === 4) {
      return isPrivateIpv4(mapped);
    }
    return true;
  }
  if (ip.startsWith('fc') || ip.startsWith('fd')) return true; // ULA fc00::/7
  if (/^fe[89ab]/.test(ip)) return true; // Link-local fe80::/10
  if (ip.startsWith('ff')) return true; // Multicast
  return false;
}

function isPrivateIp(ip: string): boolean {
  const family = isIP(ip);
  if (family === 4) return isPrivateIpv4(ip);
  if (family === 6) return isPrivateIpv6(ip);
  return true;
}

function isBlockedHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/\.$/, '');
  if (!lower) return true;
  if (
    lower === 'localhost' ||
    lower.endsWith('.localhost') ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal') ||
    lower.endsWith('.arpa')
  ) {
    return true;
  }
  return false;
}

async function assertPublicTarget(rawUrl: string): Promise<{ ok: true; url: URL } | { ok: false; status: number; message: string }> {
  const sanitized = sanitizeHttpUrl(rawUrl);
  if (!sanitized.ok || !sanitized.value) {
    return { ok: false, status: 400, message: 'Please provide a valid HTTP or HTTPS media URL.' };
  }

  const parsed = new URL(sanitized.value);
  if (parsed.username || parsed.password) {
    return { ok: false, status: 400, message: 'URLs containing credentials are not allowed.' };
  }

  const bareHost = parsed.hostname.replace(/^\[|\]$/g, '');
  if (isBlockedHostname(bareHost)) {
    return { ok: false, status: 403, message: 'Private or local addresses are not allowed.' };
  }

  if (isIP(bareHost)) {
    if (isPrivateIp(bareHost)) {
      return { ok: false, status: 403, message: 'Private or local IP addresses are not allowed.' };
    }
    return { ok: true, url: parsed };
  }

  try {
    const records = await lookup(bareHost, { all: true, verbatim: true });
    if (!records || records.length === 0) {
      return { ok: false, status: 400, message: 'Could not resolve target hostname.' };
    }
    for (const record of records) {
      if (isPrivateIp(record.address)) {
        return { ok: false, status: 403, message: 'Target host resolves to a restricted address.' };
      }
    }
    return { ok: true, url: parsed };
  } catch {
    return { ok: false, status: 400, message: 'Could not resolve target hostname.' };
  }
}

function isAllowedMediaType(contentType: string): boolean {
  const normalized = contentType.split(';')[0]?.trim().toLowerCase() || '';
  if (!normalized) return false;
  if (normalized === 'image/svg+xml') return false;
  return (
    normalized.startsWith('image/') ||
    normalized.startsWith('video/') ||
    normalized.startsWith('audio/')
  );
}

function sanitizeFilename(url: URL, contentType: string): string {
  const rawBase = url.pathname.split('/').pop() || '';
  const cleaned = rawBase.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);
  if (cleaned && cleaned !== '.' && cleaned !== '..') {
    return cleaned;
  }
  const mime = contentType.split(';')[0]?.trim().toLowerCase() || '';
  const extMap: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'video/mp4': 'mp4',
    'video/webm': 'webm',
    'video/quicktime': 'mov',
    'audio/mpeg': 'mp3',
    'audio/ogg': 'ogg',
    'audio/wav': 'wav',
    'audio/mp4': 'm4a',
  };
  return `media.${extMap[mime] || 'bin'}`;
}

export const POST: APIRoute = async ({ request }) => {
  const ip = getClientIp(request) || 'unknown';
  const rl = checkRateLimit(`fetch-media:${ip}`, RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_MS);
  if (!rl.allowed) {
    return jsonError('RATE_LIMITED', 'Too many requests. Please wait a moment and try again.', 429, {
      'Retry-After': String(rl.retryAfterSec),
    });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError('INVALID_JSON', 'Request body must be valid JSON.', 400);
  }

  const rawUrl =
    body && typeof body === 'object' && 'url' in body ? (body as { url?: unknown }).url : undefined;

  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return jsonError('MISSING_URL', 'Please provide a direct media URL.', 400);
  }

  let currentUrl = rawUrl.trim();
  let upstreamResponse: Response | null = null;
  let finalUrl: URL | null = null;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const check = await assertPublicTarget(currentUrl);
    if (!check.ok) {
      return jsonError('INVALID_TARGET', check.message, check.status);
    }
    finalUrl = check.url;

    try {
      const res = await fetch(check.url.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        headers: {
          Accept: 'image/*,video/*,audio/*',
          'User-Agent': 'alvainds-media-fetcher/1.0',
        },
      });

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get('location');
        if (!location || hop === MAX_REDIRECTS) {
          return jsonError('TOO_MANY_REDIRECTS', 'The target URL redirected too many times.', 400);
        }
        try {
          currentUrl = new URL(location, check.url).toString();
        } catch {
          return jsonError('INVALID_REDIRECT', 'The target URL returned an invalid redirect.', 400);
        }
        continue;
      }

      upstreamResponse = res;
      break;
    } catch (err) {
      const isTimeout = err instanceof Error && err.name === 'TimeoutError';
      return jsonError(
        isTimeout ? 'UPSTREAM_TIMEOUT' : 'FETCH_FAILED',
        isTimeout
          ? 'The remote server took too long to respond.'
          : 'Could not download media from that URL.',
        isTimeout ? 504 : 502
      );
    }
  }

  if (!upstreamResponse || !finalUrl) {
    return jsonError('FETCH_FAILED', 'Could not fetch media from the provided URL.', 502);
  }

  if (!upstreamResponse.ok) {
    return jsonError(
      'UPSTREAM_ERROR',
      `Remote server responded with status ${upstreamResponse.status}.`,
      502
    );
  }

  const contentType = upstreamResponse.headers.get('content-type') || '';
  if (!isAllowedMediaType(contentType)) {
    return jsonError(
      'UNSUPPORTED_TYPE',
      'URL must point directly to an image, video, or audio file (SVG is not supported).',
      415
    );
  }

  const contentLengthHeader = upstreamResponse.headers.get('content-length');
  if (contentLengthHeader) {
    const declaredLength = Number.parseInt(contentLengthHeader, 10);
    if (!Number.isNaN(declaredLength) && declaredLength > MAX_BYTES) {
      return jsonError('FILE_TOO_LARGE', 'Remote file exceeds the 15 MB limit.', 413);
    }
  }

  const reader = upstreamResponse.body?.getReader();
  if (!reader) {
    return jsonError('EMPTY_RESPONSE', 'Remote server returned an empty body.', 502);
  }

  const cleanMime = contentType.split(';')[0]?.trim().toLowerCase() || 'application/octet-stream';
  const filename = sanitizeFilename(finalUrl, cleanMime);

  let streamedBytes = 0;
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { done, value } = await reader.read();
        if (done) {
          controller.close();
          return;
        }
        if (value) {
          streamedBytes += value.byteLength;
          if (streamedBytes > MAX_BYTES) {
            await reader.cancel();
            controller.error(new Error('Remote file exceeds the 15 MB limit.'));
            return;
          }
          controller.enqueue(value);
        }
      } catch (err) {
        controller.error(err);
      }
    },
    async cancel(reason) {
      await reader.cancel(reason).catch(() => {});
    },
  });

  const responseHeaders: Record<string, string> = {
    'Content-Type': cleanMime,
    'X-Media-Filename': filename,
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store',
  };
  if (contentLengthHeader) {
    const declaredLength = Number.parseInt(contentLengthHeader, 10);
    if (!Number.isNaN(declaredLength) && declaredLength >= 0 && declaredLength <= MAX_BYTES) {
      responseHeaders['Content-Length'] = String(declaredLength);
    }
  }

  return new Response(stream, {
    status: 200,
    headers: responseHeaders,
  });
};
