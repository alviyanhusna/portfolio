export const ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
] as const;

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

export function isAllowedMimeType(mimeType: string): boolean {
  return (ALLOWED_MIME_TYPES as readonly string[]).includes(mimeType);
}

export async function generateCloudinarySignature(
  params: Record<string, string | number>,
  apiSecret: string
): Promise<string> {
  const sorted = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join('&');

  const data = new TextEncoder().encode(`${sorted}${apiSecret}`);
  const hashBuffer = await crypto.subtle.digest('SHA-1', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function optimizeCloudinaryUrl(
  url: string | null | undefined,
  width = 800
): string | null {
  if (!url) return null;
  if (
    url.startsWith('https://res.cloudinary.com/') &&
    url.includes('/image/upload/') &&
    !url.includes('/image/upload/f_auto')
  ) {
    return url.replace('/image/upload/', `/image/upload/f_auto,q_auto,w_${width},c_limit/`);
  }
  return url;
}

export async function deleteCloudinaryAsset(
  publicId: string,
  credentials: { cloudName: string; apiKey: string; apiSecret: string },
  resourceType: 'image' | 'raw' = 'image'
): Promise<boolean> {
  if (!publicId || !credentials.cloudName || !credentials.apiKey || !credentials.apiSecret) {
    return false;
  }

  try {
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = await generateCloudinarySignature(
      { public_id: publicId, timestamp },
      credentials.apiSecret
    );

    const body = new URLSearchParams({
      public_id: publicId,
      timestamp: String(timestamp),
      api_key: credentials.apiKey,
      signature,
    });

    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${credentials.cloudName}/${resourceType}/destroy`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
        signal: AbortSignal.timeout(5000),
      }
    );

    return response.ok;
  } catch {
    return false;
  }
}
