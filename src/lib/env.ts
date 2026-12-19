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
  TELEGRAM_BOT_TOKEN: string;
  TELEGRAM_CHAT_ID: string;
  DISCORD_WEBHOOK_URL: string;
  PUBLIC_LINKEDIN_URL: string;
  PUBLIC_CV_URL: string;
  PUBLIC_CONTACT_EMAIL: string;
  RESEND_API_KEY: string;
  RESEND_FROM_EMAIL: string;
  CONTACT_NOTIFY_EMAIL: string;
  PUBLIC_CF_ANALYTICS_TOKEN: string;
}

function readVar(key: keyof AppEnv): string {
  const procEnv = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
  if (procEnv && typeof procEnv[key] === 'string' && procEnv[key] !== '') {
    return procEnv[key] as string;
  }

  const metaEnv = import.meta.env as Record<string, string | undefined>;
  if (typeof metaEnv[key] === 'string' && metaEnv[key] !== '') {
    return metaEnv[key] as string;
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
    PUBLIC_SITE_URL: readVar('PUBLIC_SITE_URL') || 'https://alvainds.is-a.dev',
    TELEGRAM_BOT_TOKEN: readVar('TELEGRAM_BOT_TOKEN'),
    TELEGRAM_CHAT_ID: readVar('TELEGRAM_CHAT_ID'),
    DISCORD_WEBHOOK_URL: readVar('DISCORD_WEBHOOK_URL'),
    PUBLIC_LINKEDIN_URL: readVar('PUBLIC_LINKEDIN_URL'),
    PUBLIC_CV_URL: readVar('PUBLIC_CV_URL'),
    PUBLIC_CONTACT_EMAIL: readVar('PUBLIC_CONTACT_EMAIL'),
    RESEND_API_KEY: readVar('RESEND_API_KEY'),
    RESEND_FROM_EMAIL: readVar('RESEND_FROM_EMAIL'),
    CONTACT_NOTIFY_EMAIL: readVar('CONTACT_NOTIFY_EMAIL'),
    PUBLIC_CF_ANALYTICS_TOKEN: readVar('PUBLIC_CF_ANALYTICS_TOKEN'),
  };
}
