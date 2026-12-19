export interface CropRect {
  x: number; // 0..1
  y: number; // 0..1
  w: number; // 0..1
  h: number; // 0..1
}

export type BorderShape = 'square' | 'rounded' | 'circle';

export interface BorderOptions {
  enabled: boolean;
  width: number;
  color: string;
  shape: BorderShape;
}

export function buildRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number
): void {
  const r = Math.max(0, Math.min(radius, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function buildShapePath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  shape: BorderShape
): void {
  if (shape === 'circle') {
    ctx.beginPath();
    ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
    ctx.closePath();
  } else if (shape === 'rounded') {
    buildRoundedRectPath(ctx, x, y, w, h, Math.min(w, h) * 0.14);
  } else {
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.closePath();
  }
}

export async function renderImageToBlob(
  source: HTMLImageElement | HTMLCanvasElement,
  opts: {
    crop: CropRect;
    width: number;
    height: number;
    border: BorderOptions;
    format: 'image/webp' | 'image/png' | 'image/jpeg';
    quality: number;
  }
): Promise<Blob> {
  const srcW = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
  const srcH = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
  const outW = Math.max(2, Math.round(opts.width));
  const outH = Math.max(2, Math.round(opts.height));

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize 2D canvas context.');
  }

  if (opts.format === 'image/jpeg') {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, outW, outH);
  } else {
    ctx.clearRect(0, 0, outW, outH);
  }

  const bw = opts.border.enabled ? Math.max(0, Math.min(opts.border.width, Math.min(outW, outH) / 4)) : 0;
  const innerX = bw;
  const innerY = bw;
  const innerW = Math.max(1, outW - bw * 2);
  const innerH = Math.max(1, outH - bw * 2);

  if (opts.border.enabled && bw > 0) {
    ctx.save();
    buildShapePath(ctx, 0, 0, outW, outH, opts.border.shape);
    ctx.fillStyle = opts.border.color || '#ffffff';
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  buildShapePath(ctx, innerX, innerY, innerW, innerH, opts.border.shape);
  ctx.clip();

  const sx = Math.max(0, Math.min(srcW - 1, opts.crop.x * srcW));
  const sy = Math.max(0, Math.min(srcH - 1, opts.crop.y * srcH));
  const sw = Math.max(1, Math.min(srcW - sx, opts.crop.w * srcW));
  const sh = Math.max(1, Math.min(srcH - sy, opts.crop.h * srcH));

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, sx, sy, sw, sh, innerX, innerY, innerW, innerH);
  ctx.restore();

  const quality = Math.max(0.1, Math.min(1, opts.quality));
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('Failed to export image blob from canvas.'));
        }
      },
      opts.format,
      opts.format === 'image/png' ? undefined : quality
    );
  });
}

export async function createBorderOverlayPng(
  width: number,
  height: number,
  border: BorderOptions
): Promise<Uint8Array | null> {
  if (!border.enabled && border.shape === 'square') {
    return null;
  }

  const outW = Math.max(2, Math.round(width));
  const outH = Math.max(2, Math.round(height));
  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const bw = border.enabled ? Math.max(0, Math.min(border.width, Math.min(outW, outH) / 4)) : 0;

  if (border.shape === 'square') {
    if (bw <= 0) return null;
    ctx.clearRect(0, 0, outW, outH);
    ctx.fillStyle = border.color || '#ffffff';
    ctx.fillRect(0, 0, outW, bw);
    ctx.fillRect(0, outH - bw, outW, bw);
    ctx.fillRect(0, bw, bw, outH - bw * 2);
    ctx.fillRect(outW - bw, bw, bw, outH - bw * 2);
  } else {
    // Draw outer solid border color, then punch out inner rounded/circle hole.
    // For transparent outside corners we keep a transparent backdrop when exporting WebP/WebM,
    // or a black-masked frame inside FFmpeg overlay.
    ctx.clearRect(0, 0, outW, outH);
    ctx.fillStyle = border.color || '#ffffff';
    ctx.fillRect(0, 0, outW, outH);

    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    buildShapePath(ctx, bw, bw, Math.max(1, outW - bw * 2), Math.max(1, outH - bw * 2), border.shape);
    ctx.fill();
    ctx.restore();
  }

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) return null;
  const buffer = await blob.arrayBuffer();
  return new Uint8Array(buffer);
}

export async function createShapeAlphaMaskPng(
  width: number,
  height: number,
  shape: BorderShape
): Promise<Uint8Array | null> {
  if (shape === 'square') return null;

  const outW = Math.max(2, Math.round(width));
  const outH = Math.max(2, Math.round(height));
  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, outW, outH);
  ctx.fillStyle = '#ffffff';
  buildShapePath(ctx, 0, 0, outW, outH, shape);
  ctx.fill();

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) return null;
  const buffer = await blob.arrayBuffer();
  return new Uint8Array(buffer);
}
