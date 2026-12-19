import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile, toBlobURL } from '@ffmpeg/util';

const CORE_VERSION = '0.12.6';
const CORE_BASE_URL = `https://cdn.jsdelivr.net/npm/@ffmpeg/core@${CORE_VERSION}/dist/esm`;

let ffmpegInstance: FFmpeg | null = null;
let loadPromise: Promise<FFmpeg> | null = null;
let activeProgressCb: ((ratio: number) => void) | null = null;
let jobChain: Promise<void> = Promise.resolve();

export async function loadFFmpeg(
  onStatus?: (message: string) => void,
  onProgress?: (ratio: number) => void
): Promise<FFmpeg> {
  if (onProgress) {
    activeProgressCb = onProgress;
  }

  if (ffmpegInstance && ffmpegInstance.loaded) {
    return ffmpegInstance;
  }

  if (loadPromise) {
    return loadPromise;
  }

  loadPromise = (async () => {
    const ffmpeg = new FFmpeg();
    ffmpeg.on('progress', ({ progress }) => {
      if (activeProgressCb) {
        const clamped = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
        activeProgressCb(clamped);
      }
    });

    onStatus?.('Downloading FFmpeg WebAssembly engine (first time only)...');
    const coreURL = await toBlobURL(`${CORE_BASE_URL}/ffmpeg-core.js`, 'text/javascript');
    const wasmURL = await toBlobURL(`${CORE_BASE_URL}/ffmpeg-core.wasm`, 'application/wasm');

    onStatus?.('Initializing media engine in browser...');
    await ffmpeg.load({ coreURL, wasmURL });
    ffmpegInstance = ffmpeg;
    return ffmpeg;
  })();

  try {
    return await loadPromise;
  } catch (err) {
    loadPromise = null;
    ffmpegInstance = null;
    throw err;
  }
}

export async function runFFmpegJob<T>(
  task: (ffmpeg: FFmpeg) => Promise<T>,
  onStatus?: (message: string) => void,
  onProgress?: (ratio: number) => void
): Promise<T> {
  let result!: T;
  let failure: unknown;

  const previous = jobChain;
  let release!: () => void;
  jobChain = new Promise<void>((resolve) => {
    release = resolve;
  });

  await previous;
  try {
    const ffmpeg = await loadFFmpeg(onStatus, onProgress);
    result = await task(ffmpeg);
  } catch (err) {
    failure = err;
  } finally {
    activeProgressCb = null;
    release();
  }

  if (failure !== undefined) {
    throw failure;
  }
  return result;
}

export async function safeDeleteFile(ffmpeg: FFmpeg, path: string): Promise<void> {
  try {
    await ffmpeg.deleteFile(path);
  } catch {
    // Ignore missing virtual FS files
  }
}

export { fetchFile };

export function getFileExt(fileName: string, mimeType: string): string {
  const match = fileName.toLowerCase().match(/\.([a-z0-9]{2,5})$/);
  if (match && match[1]) {
    return match[1];
  }
  const mime = mimeType.toLowerCase().split(';')[0]?.trim() || '';
  const map: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'video/mp4': 'mp4',
    'video/webm': 'webm',
    'video/quicktime': 'mov',
    'video/x-matroska': 'mkv',
    'audio/mpeg': 'mp3',
    'audio/ogg': 'ogg',
    'audio/wav': 'wav',
    'audio/mp4': 'm4a',
    'audio/aac': 'aac',
  };
  return map[mime] || 'bin';
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let idx = 0;
  let value = bytes;
  while (value >= 1024 && idx < units.length - 1) {
    value /= 1024;
    idx += 1;
  }
  const digits = idx === 0 ? 0 : value >= 100 ? 0 : value >= 10 ? 1 : 2;
  return `${value.toFixed(digits)} ${units[idx]}`;
}

export function ensureEven(value: number, fallback = 512): number {
  const n = Number.isFinite(value) ? Math.round(value) : fallback;
  const clamped = Math.max(2, Math.min(4096, n));
  return clamped % 2 === 0 ? clamped : clamped - 1;
}

export async function probeMediaHasAudio(ffmpeg: FFmpeg, inputPath: string): Promise<boolean> {
  const logs: string[] = [];
  const handler = ({ message }: { message: string }) => {
    logs.push(message);
  };
  ffmpeg.on('log', handler);
  try {
    await ffmpeg.exec(['-i', inputPath, '-f', 'null', '-']);
  } catch {
    // Expected if input probing exits non-zero
  } finally {
    ffmpeg.off('log', handler);
  }
  return logs.some((line) => /Stream #\d+:\d+.*:\s*Audio:/i.test(line));
}
