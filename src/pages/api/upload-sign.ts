import type { APIRoute } from 'astro';
import { isAdminRequest } from '../../lib/auth';
import {
  generateCloudinarySignature,
  isAllowedMimeType,
  MAX_UPLOAD_BYTES,
} from '../../lib/cloudinary';
import { getEnv } from '../../lib/env';
import { jsonError, jsonOk } from '../../lib/http';

export const POST: APIRoute = async ({ request }) => {
  const env = getEnv();
  if (!(await isAdminRequest(request, env.SESSION_SECRET))) {
    return jsonError('UNAUTHORIZED', 'Sesi admin tidak valid atau belum login.', 401);
  }

  if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
    return jsonError(
      'CLOUDINARY_NOT_CONFIGURED',
      'Kredensial Cloudinary belum dikonfigurasi.',
      503
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonError('INVALID_JSON', 'Payload JSON tidak valid.', 400);
  }

  const mimeType = typeof body.mimeType === 'string' ? body.mimeType.trim() : '';
  const fileSize = typeof body.fileSize === 'number' ? body.fileSize : 0;
  const folder = typeof body.folder === 'string' && body.folder.trim()
    ? body.folder.trim()
    : 'portfolio';

  if (!isAllowedMimeType(mimeType)) {
    return jsonError(
      'UNSUPPORTED_MEDIA_TYPE',
      'Tipe file tidak diizinkan. Gunakan JPEG, PNG, WebP, atau PDF.',
      400
    );
  }

  if (!Number.isFinite(fileSize) || fileSize <= 0 || fileSize > MAX_UPLOAD_BYTES) {
    return jsonError(
      'FILE_TOO_LARGE',
      'Ukuran file harus antara 1 byte hingga 5 MB.',
      400
    );
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const signature = await generateCloudinarySignature(
    { folder, timestamp },
    env.CLOUDINARY_API_SECRET
  );

  return jsonOk({
    signature,
    timestamp,
    apiKey: env.CLOUDINARY_API_KEY,
    cloudName: env.CLOUDINARY_CLOUD_NAME,
    folder,
  });
};
