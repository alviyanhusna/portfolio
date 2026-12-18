# Portofolio Modern Gratis Selamanya (Astro + Vercel + Neon + Cloudinary)

Starter kit portofolio modern dengan biaya **Rp0 selamanya**, tanpa kartu kredit, dan berjalan di Docker (`F:\Docker\node\projects\portfolio`).

## 1. Menjalankan di Docker Lokal

```powershell
docker compose -f F:\Docker\node\docker-compose.yml up -d --build
```

Buka `http://localhost:4321` di browser.

## 2. Layanan Gratis (Pakai Akun GitHub)

1. **Neon PostgreSQL** (`https://neon.tech`):
   - Region **Singapore (`ap-southeast-1`)**.
   - Jalankan [`migrations/0001_init.sql`](migrations/0001_init.sql) di Neon SQL Editor.
2. **Cloudinary** (`https://cloudinary.com`):
   - Catat `Cloud Name`, `API Key`, dan `API Secret`.
3. **Cloudflare Turnstile** (`https://dash.cloudflare.com`):
   - Buat widget **Turnstile** gratis untuk anti-spam form kontak (`Site Key` & `Secret Key`).

## 3. Konfigurasi Environment Lokal (`.env`)

Salin `.env.example` menjadi `.env`, lalu generate `ADMIN_PASSWORD_HASH` dan `SESSION_SECRET`:

```powershell
Copy-Item F:\Docker\node\projects\portfolio\.env.example F:\Docker\node\projects\portfolio\.env
docker exec portfolio-astro npm run hash-password "password-admin-kamu"
```

Tempel hasilnya ke `.env` bersama kredensial Neon, Cloudinary, dan Turnstile, lalu `docker restart portfolio-astro`.

## 4. Deploy ke Vercel (Gratis, Tanpa Kartu Kredit)

1. Login di `https://vercel.com` dengan GitHub → **Add New Project** → pilih repo `portfolio`.
2. Paste seluruh variabel dari `.env` ke **Environment Variables** (ubah `PUBLIC_SITE_URL` ke `https://alvainds.is-a.dev`).
3. Klik **Deploy**. Setiap `git push` ke `main` akan otomatis deploy ulang.

## 5. Domain Gratis `alvainds.is-a.dev`

1. Tambahkan `alvainds.is-a.dev` di **Vercel → Project Settings → Domains**.
2. Fork `https://github.com/is-a-dev/register` dan buat file `domains/alvainds.json` dengan target CNAME/TXT dari Vercel.
3. Ajukan Pull Request dan tunggu di-merge.
