import { env as cfEnv } from 'cloudflare:workers';

export interface AppEnv {
  DATABASE_URL: string;
  CLOUDINARY_CLOUD_NAME: string;
  CLOUDINARY_API_KEY: string;
  CLOUDINARY_API_SECRET: string;
  ADMIN_PASSWORD_HASH: string;
  SESSION_SECRET: string;
  TURNSTILE_SITE_KEY: string;
  TURNSTILE_SECRET_KEY: string;
  PUBLIC_SITE_URL: string;
}

function readVar(key: keyof AppEnv): string {
  const cfRecord = cfEnv as unknown as Record<string, string | undefined>;
  if (cfRecord && typeof cfRecord[key] === 'string' && cfRecord[key] !== '') {
    return cfRecord[key] as string;
  }

  const metaEnv = import.meta.env as Record<string, string | undefined>;
  if (typeof metaEnv[key] === 'string' && metaEnv[key] !== '') {
    return metaEnv[key] as string;
  }

  if (typeof process !== 'undefined' && process.env && typeof process.env[key] === 'string') {
    return process.env[key] as string;
  }

  return '';
}

export function getEnv(): AppEnv {
  return {
    DATABASE_URL: readVar('DATABASE_URL'),
    CLOUDINARY_CLOUD_NAME: readVar('CLOUDINARY_CLOUD_NAME'),
    CLOUDINARY_API_KEY: readVar('CLOUDINARY_API_KEY'),
    CLOUDINARY_API_SECRET: readVar('CLOUDINARY_API_SECRET'),
    ADMIN_PASSWORD_HASH: readVar('ADMIN_PASSWORD_HASH'),
    SESSION_SECRET: readVar('SESSION_SECRET'),
    TURNSTILE_SITE_KEY: readVar('TURNSTILE_SITE_KEY'),
    TURNSTILE_SECRET_KEY: readVar('TURNSTILE_SECRET_KEY'),
    PUBLIC_SITE_URL: readVar('PUBLIC_SITE_URL') || 'https://nama.is-a.dev',
  };
}
