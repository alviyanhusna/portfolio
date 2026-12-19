import type { APIRoute } from 'astro';
import { isAdminRequest } from '../../lib/auth';
import { generateCloudinarySignature } from '../../lib/cloudinary';
import { getEnv } from '../../lib/env';
import { jsonError, jsonOk } from '../../lib/http';
import { getFirstZodMessage, uploadSignSchema } from '../../lib/schemas';

export const POST: APIRoute = async ({ request }) => {
  const env = getEnv();
  if (!(await isAdminRequest(request, env.SESSION_SECRET))) {
    return jsonError('UNAUTHORIZED', 'Invalid admin session or not signed in.', 401);
  }

  if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
    return jsonError(
      'CLOUDINARY_NOT_CONFIGURED',
      'Cloudinary credentials are not configured.',
      503
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonError('INVALID_JSON', 'Invalid JSON payload.', 400);
  }

  const parsed = uploadSignSchema.safeParse(rawBody);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    const code = firstIssue?.path[0] === 'mimeType'
      ? 'UNSUPPORTED_MEDIA_TYPE'
      : firstIssue?.path[0] === 'fileSize'
        ? 'FILE_TOO_LARGE'
        : 'VALIDATION_ERROR';
    return jsonError(code, getFirstZodMessage(parsed.error), 400);
  }

  const { folder, mimeType } = parsed.data;

  const timestamp = Math.floor(Date.now() / 1000);
  const allowedFormats = mimeType === 'application/pdf' ? undefined : 'jpg,jpeg,png,webp';
  const signatureParams: Record<string, string | number> = allowedFormats
    ? { allowed_formats: allowedFormats, folder, timestamp }
    : { folder, timestamp };
  const signature = await generateCloudinarySignature(
    signatureParams,
    env.CLOUDINARY_API_SECRET
  );

  return jsonOk({
    signature,
    timestamp,
    apiKey: env.CLOUDINARY_API_KEY,
    cloudName: env.CLOUDINARY_CLOUD_NAME,
    folder,
    ...(allowedFormats ? { allowedFormats } : {}),
  });
};
