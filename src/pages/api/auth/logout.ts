import type { APIRoute } from 'astro';
import { buildClearSessionCookieHeader } from '../../../lib/auth';
import { jsonOk } from '../../../lib/http';

export const POST: APIRoute = async ({ request }) => {
  return jsonOk(
    { authenticated: false },
    200,
    { 'Set-Cookie': buildClearSessionCookieHeader(request.url) }
  );
};
