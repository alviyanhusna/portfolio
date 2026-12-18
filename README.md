# Portofolio Modern Gratis Selamanya (Astro + Cloudflare Workers + Neon + Cloudinary)

Starter kit portofolio modern dengan biaya **Rp0 selamanya**, tanpa kartu kredit, dan berjalan di Docker (`F:\Docker\node\projects\portfolio`).

## 1. Menjalankan di Docker Lokal

```powershell
docker compose -f F:\Docker\node\docker-compose.yml up -d --build
```

Buka `http://localhost:4321` di browser.

## 2. Daftar Akun Gratis (Pakai Akun GitHub)

1. **Neon PostgreSQL** (`https://neon.tech`):
   - Login dengan GitHub, buat proyek baru di region **Singapore (`ap-southeast-1`)**.
   - Jalankan isi file [`migrations/0001_init.sql`](migrations/0001_init.sql) di Neon SQL Editor.
   - Salin `DATABASE_URL`.
2. **Cloudinary** (`https://cloudinary.com`):
   - Daftar gratis, catat `Cloud Name`, `API Key`, dan `API Secret`.
3. **Cloudflare** (`https://dash.cloudflare.com`):
   - Login dengan GitHub (tidak perlu memasukkan kartu kredit untuk Workers/Pages & Turnstile gratis).
   - Buka menu **Turnstile** → **Add widget** → salin `Site Key` dan `Secret Key`.

## 3. Konfigurasi Environment Lokal (`.dev.vars`)

Salin `.dev.vars.example` menjadi `.dev.vars`, lalu generate `ADMIN_PASSWORD_HASH` dan `SESSION_SECRET`:

```powershell
Copy-Item F:\Docker\node\projects\portfolio\.dev.vars.example F:\Docker\node\projects\portfolio\.dev.vars
docker exec portfolio-astro npm run hash-password "password-admin-kamu"
```

Tempel hasilnya ke `.dev.vars` bersama kredensial Neon, Cloudinary, dan Turnstile.

## 4. Build & Deploy ke Cloudflare Workers

```powershell
docker exec portfolio-astro npm run build
docker exec -it portfolio-astro npx wrangler login
docker exec portfolio-astro npm run deploy
```

Tambahkan seluruh variabel `.dev.vars` sebagai Secrets di Cloudflare Dashboard → **Workers & Pages** → **Settings → Variables and Secrets**.

## 5. Domain Gratis `nama.is-a.dev`

1. Fork repositori `https://github.com/is-a-dev/register`.
2. Buat file `domains/<nama>.json` mengacu pada `domains/nama.json.example`.
3. Ajukan Pull Request dan hubungkan Custom Domain di Cloudflare setelah PR di-merge.
