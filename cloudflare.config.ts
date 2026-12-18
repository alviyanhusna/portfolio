import { bindings, defineConfig } from '@cloudflare/config';

export default defineConfig(() => ({
  worker: {
    name: 'portfolio',
    compatibilityDate: '2026-10-26',
    compatibilityFlags: ['nodejs_compat'],
    entrypoint: '@astrojs/cloudflare/entrypoints/server',
    env: {
      SESSION: bindings.kv({ id: 'a67daafd776146b08a5aecaf115a5256' }),
      DATABASE_URL: bindings.secret(),
      CLOUDINARY_CLOUD_NAME: bindings.secret(),
      CLOUDINARY_API_KEY: bindings.secret(),
      CLOUDINARY_API_SECRET: bindings.secret(),
      ADMIN_PASSWORD_HASH: bindings.secret(),
      SESSION_SECRET: bindings.secret(),
      TURNSTILE_SITE_KEY: bindings.secret(),
      TURNSTILE_SECRET_KEY: bindings.secret(),
      PUBLIC_SITE_URL: bindings.text('https://nama.is-a.dev'),
    },
  },
}));
